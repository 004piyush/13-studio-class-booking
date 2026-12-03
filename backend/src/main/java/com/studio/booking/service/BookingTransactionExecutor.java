package com.studio.booking.service;

import com.studio.booking.dto.booking.BookingResponse;
import com.studio.booking.dto.booking.CancelBookingRequest;
import com.studio.booking.dto.booking.CreateBookingRequest;
import com.studio.booking.dto.booking.MarkAttendanceRequest;
import com.studio.booking.entity.*;
import com.studio.booking.repository.BookingHistoryRepository;
import com.studio.booking.repository.BookingRepository;
import com.studio.booking.repository.ClassSessionRepository;
import com.studio.booking.repository.MemberRepository;
import com.studio.booking.repository.UserRepository;
import com.studio.booking.security.CustomUserDetails;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityNotFoundException;
import jakarta.persistence.LockModeType;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Transaction execution bean for booking lifecycle state changes.
 * Runs each operation with Propagation.REQUIRES_NEW so that optimistic lock contention
 * on ClassSession (@Version) rolls back cleanly without poisoning any outer persistence context,
 * allowing the calling retry wrapper (BookingService) to reload state and re-attempt.
 */
@Service
public class BookingTransactionExecutor {

    private static final int BOOKING_GRACE_MINUTES = 10;

    private final BookingRepository bookingRepository;
    private final BookingHistoryRepository bookingHistoryRepository;
    private final ClassSessionRepository classSessionRepository;
    private final MemberRepository memberRepository;
    private final UserRepository userRepository;
    private final EntityManager entityManager;
    private final StudioClockService studioClockService;

    public BookingTransactionExecutor(
            BookingRepository bookingRepository,
            BookingHistoryRepository bookingHistoryRepository,
            ClassSessionRepository classSessionRepository,
            MemberRepository memberRepository,
            UserRepository userRepository,
            EntityManager entityManager,
            StudioClockService studioClockService
    ) {
        this.bookingRepository = bookingRepository;
        this.bookingHistoryRepository = bookingHistoryRepository;
        this.classSessionRepository = classSessionRepository;
        this.memberRepository = memberRepository;
        this.userRepository = userRepository;
        this.entityManager = entityManager;
        this.studioClockService = studioClockService;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public BookingResponse executeCreateBooking(CreateBookingRequest request, CustomUserDetails currentUser) {
        ClassSession session = classSessionRepository.findById(request.sessionId())
                .orElseThrow(() -> new EntityNotFoundException("Session not found with id: " + request.sessionId()));

        if (session.isDeleted()) {
            throw new EntityNotFoundException("Session not found with id: " + request.sessionId());
        }

        LocalDateTime now = studioClockService.now();
        LocalDateTime sessionStart = LocalDateTime.of(session.getSessionDate(), session.getStartTime());
        LocalDateTime bookingCutoff = sessionStart.plusMinutes(BOOKING_GRACE_MINUTES);
        if (now.isAfter(bookingCutoff)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Bookings are closed (booking window ended 10 minutes after session start at " + bookingCutoff + ")"
            );
        }

        Member member = memberRepository.findById(request.memberId())
                .orElseThrow(() -> new EntityNotFoundException("Member not found with id: " + request.memberId()));

        if (member.getMembershipExpiryDate().isBefore(session.getSessionDate())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Member membership has expired or expires before the session date (" + session.getSessionDate() + ")"
            );
        }

        boolean alreadyBooked = bookingRepository.existsByClassSessionIdAndMemberIdAndStatusIn(
                session.getId(),
                member.getId(),
                List.of(BookingStatus.BOOKED, BookingStatus.WAITLISTED)
        );
        if (alreadyBooked) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Member already has an active booking or waitlist entry for this session"
            );
        }

        long bookedCount = bookingRepository.countByClassSessionIdAndStatus(session.getId(), BookingStatus.BOOKED);
        long attendedCount = bookingRepository.countByClassSessionIdAndStatus(session.getId(), BookingStatus.ATTENDED);
        long noShowCount = bookingRepository.countByClassSessionIdAndStatus(session.getId(), BookingStatus.NO_SHOW);
        long settledCount = attendedCount + noShowCount;

        if (bookedCount == 0 && settledCount > 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Bookings are closed because attendance for this session has already been completed"
            );
        }

        long occupiedSpots = bookedCount + settledCount;
        BookingStatus newStatus;
        Integer waitlistPosition = null;

        if (occupiedSpots < session.getCapacity()) {
            newStatus = BookingStatus.BOOKED;
        } else {
            newStatus = BookingStatus.WAITLISTED;
            Integer maxPos = bookingRepository.findMaxWaitlistPositionByClassSessionId(session.getId());
            waitlistPosition = (maxPos != null ? maxPos : 0) + 1;
        }

        // Increment version on ClassSession to detect concurrent bookings or cancellations
        session.setUpdatedAt(LocalDateTime.now());
        entityManager.lock(session, LockModeType.OPTIMISTIC_FORCE_INCREMENT);

        Booking booking = new Booking(member, session, newStatus, waitlistPosition);
        booking = bookingRepository.save(booking);

        User changedByUser = currentUser != null ? userRepository.findById(currentUser.getId()).orElse(null) : null;
        String note = request.note() != null && !request.note().isBlank()
                ? request.note()
                : (newStatus == BookingStatus.BOOKED ? "Booking created by staff" : "Session full; added to waitlist at position " + waitlistPosition);

        BookingHistory history = new BookingHistory(booking, null, newStatus, changedByUser, note);
        bookingHistoryRepository.save(history);

        return BookingResponse.fromEntity(booking);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public BookingResponse executeCancelBooking(Long bookingId, CancelBookingRequest request, CustomUserDetails currentUser) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new EntityNotFoundException("Booking not found with id: " + bookingId));

        if (booking.getStatus() == BookingStatus.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Booking is already cancelled");
        }
        if (booking.getStatus() == BookingStatus.ATTENDED || booking.getStatus() == BookingStatus.NO_SHOW) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Cannot cancel booking with status: " + booking.getStatus() + " (already settled)"
            );
        }

        ClassSession session = booking.getClassSession();

        // Increment version on ClassSession to detect concurrent cancellations / bookings
        session.setUpdatedAt(LocalDateTime.now());
        entityManager.lock(session, LockModeType.OPTIMISTIC_FORCE_INCREMENT);

        BookingStatus oldStatus = booking.getStatus();
        booking.setStatus(BookingStatus.CANCELLED);
        booking.setWaitlistPosition(null);
        booking = bookingRepository.save(booking);

        User changedByUser = currentUser != null ? userRepository.findById(currentUser.getId()).orElse(null) : null;
        String cancelNote = request != null && request.note() != null && !request.note().isBlank()
                ? request.note()
                : "Booking cancelled by staff";

        BookingHistory cancelHistory = new BookingHistory(booking, oldStatus, BookingStatus.CANCELLED, changedByUser, cancelNote);
        bookingHistoryRepository.save(cancelHistory);

        // Automatic FIFO Waitlist Promotion: If the cancelled booking was BOOKED, promote earliest waitlisted
        if (oldStatus == BookingStatus.BOOKED) {
            List<Booking> waitlist = bookingRepository.findByClassSessionIdAndStatusOrderByWaitlistPositionAscCreatedAtAsc(
                    session.getId(),
                    BookingStatus.WAITLISTED
            );

            if (!waitlist.isEmpty()) {
                Booking promoted = waitlist.get(0);
                promoted.setStatus(BookingStatus.BOOKED);
                promoted.setWaitlistPosition(null);
                bookingRepository.save(promoted);

                String promoNote = "Automatic waitlist promotion following cancellation of booking #" + booking.getId();
                BookingHistory promoHistory = new BookingHistory(
                        promoted,
                        BookingStatus.WAITLISTED,
                        BookingStatus.BOOKED,
                        changedByUser,
                        promoNote
                );
                bookingHistoryRepository.save(promoHistory);

                // Re-index remaining waitlisted bookings: 1, 2, ...
                for (int i = 1; i < waitlist.size(); i++) {
                    Booking remaining = waitlist.get(i);
                    remaining.setWaitlistPosition(i);
                    bookingRepository.save(remaining);
                }
            }
        } else if (oldStatus == BookingStatus.WAITLISTED) {
            // If a waitlisted booking was cancelled, re-index the remaining waitlisted entries
            List<Booking> remainingWaitlist = bookingRepository.findByClassSessionIdAndStatusOrderByWaitlistPositionAscCreatedAtAsc(
                    session.getId(),
                    BookingStatus.WAITLISTED
            );
            for (int i = 0; i < remainingWaitlist.size(); i++) {
                Booking remaining = remainingWaitlist.get(i);
                remaining.setWaitlistPosition(i + 1);
                bookingRepository.save(remaining);
            }
        }

        return BookingResponse.fromEntity(booking);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public BookingResponse executeMarkAttendance(Long bookingId, MarkAttendanceRequest request, CustomUserDetails currentUser) {
        if (request.status() != BookingStatus.ATTENDED && request.status() != BookingStatus.NO_SHOW) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid attendance status: " + request.status() + ". Allowed statuses are ATTENDED or NO_SHOW."
            );
        }

        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new EntityNotFoundException("Booking not found with id: " + bookingId));

        if (booking.getStatus() != BookingStatus.BOOKED
                && booking.getStatus() != BookingStatus.ATTENDED
                && booking.getStatus() != BookingStatus.NO_SHOW) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Cannot mark attendance for booking with status " + booking.getStatus()
                            + ". Booking must be in BOOKED, ATTENDED, or NO_SHOW status."
            );
        }

        if (booking.getStatus() == request.status()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Booking is already marked as " + request.status()
            );
        }

        ClassSession session = booking.getClassSession();
        LocalDateTime now = studioClockService.now();
        LocalDateTime sessionStart = LocalDateTime.of(session.getSessionDate(), session.getStartTime());
        if (now.isBefore(sessionStart)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Cannot mark attendance before the session's scheduled start time (" + sessionStart + ")"
            );
        }

        // Ownership check: INSTRUCTOR can only settle sessions they teach
        if (currentUser != null && currentUser.getRole() == Role.INSTRUCTOR) {
            boolean isAssigned = session.getPrimaryInstructor().getId().equals(currentUser.getId()) ||
                    (session.getCoInstructors() != null && session.getCoInstructors().stream().anyMatch(ci -> ci.getId().equals(currentUser.getId())));
            if (!isAssigned) {
                throw new AccessDeniedException("Instructors can only mark attendance for sessions where they are assigned as primary or co-instructor");
            }
        }

        BookingStatus oldStatus = booking.getStatus();
        booking.setStatus(request.status());
        booking = bookingRepository.save(booking);

        User changedByUser = currentUser != null ? userRepository.findById(currentUser.getId()).orElse(null) : null;
        String note = request.note() != null && !request.note().isBlank()
                ? request.note()
                : ("Marked as " + request.status());

        BookingHistory history = new BookingHistory(booking, oldStatus, request.status(), changedByUser, note);
        bookingHistoryRepository.save(history);

        return BookingResponse.fromEntity(booking);
    }
}
