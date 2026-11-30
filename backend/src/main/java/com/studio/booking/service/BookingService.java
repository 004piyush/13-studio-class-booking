package com.studio.booking.service;

import com.studio.booking.dto.booking.BookingHistoryResponse;
import com.studio.booking.dto.booking.BookingResponse;
import com.studio.booking.dto.booking.CancelBookingRequest;
import com.studio.booking.dto.booking.CreateBookingRequest;
import com.studio.booking.dto.booking.MarkAttendanceRequest;
import com.studio.booking.entity.Booking;
import com.studio.booking.entity.ClassSession;
import com.studio.booking.entity.Role;
import com.studio.booking.repository.BookingHistoryRepository;
import com.studio.booking.repository.BookingRepository;
import com.studio.booking.repository.ClassSessionRepository;
import com.studio.booking.security.CustomUserDetails;
import jakarta.persistence.EntityNotFoundException;
import jakarta.persistence.OptimisticLockException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

/**
 * High-level booking service providing retry wrappers around BookingTransactionExecutor.
 * Optimistic locking contention on ClassSession (@Version) caught here triggers a clean
 * reload and re-attempt in a fresh transaction (up to MAX_RETRIES attempts).
 */
@Service
public class BookingService {

    private static final Logger log = LoggerFactory.getLogger(BookingService.class);
    private static final int MAX_RETRIES = 5;

    private final BookingTransactionExecutor transactionExecutor;
    private final BookingRepository bookingRepository;
    private final BookingHistoryRepository bookingHistoryRepository;
    private final ClassSessionRepository classSessionRepository;

    public BookingService(
            BookingTransactionExecutor transactionExecutor,
            BookingRepository bookingRepository,
            BookingHistoryRepository bookingHistoryRepository,
            ClassSessionRepository classSessionRepository
    ) {
        this.transactionExecutor = transactionExecutor;
        this.bookingRepository = bookingRepository;
        this.bookingHistoryRepository = bookingHistoryRepository;
        this.classSessionRepository = classSessionRepository;
    }

    public BookingResponse createBooking(CreateBookingRequest request, CustomUserDetails currentUser) {
        int attempt = 0;
        while (true) {
            attempt++;
            try {
                return transactionExecutor.executeCreateBooking(request, currentUser);
            } catch (OptimisticLockingFailureException | OptimisticLockException ex) {
                log.warn("Optimistic lock contention while creating booking for session {} (attempt {}/{}). Retrying...",
                        request.sessionId(), attempt, MAX_RETRIES);
                if (attempt >= MAX_RETRIES) {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "Unable to complete booking due to high concurrent demand. Please retry your request."
                    );
                }
                backoff(attempt);
            }
        }
    }

    public BookingResponse cancelBooking(Long bookingId, CancelBookingRequest request, CustomUserDetails currentUser) {
        int attempt = 0;
        while (true) {
            attempt++;
            try {
                return transactionExecutor.executeCancelBooking(bookingId, request, currentUser);
            } catch (OptimisticLockingFailureException | OptimisticLockException ex) {
                log.warn("Optimistic lock contention while cancelling booking {} (attempt {}/{}). Retrying...",
                        bookingId, attempt, MAX_RETRIES);
                if (attempt >= MAX_RETRIES) {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "Unable to complete cancellation due to concurrent modification. Please retry your request."
                    );
                }
                backoff(attempt);
            }
        }
    }

    public BookingResponse markAttendance(Long bookingId, MarkAttendanceRequest request, CustomUserDetails currentUser) {
        return transactionExecutor.executeMarkAttendance(bookingId, request, currentUser);
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> getBookingsForSession(Long sessionId, CustomUserDetails currentUser) {
        ClassSession session = classSessionRepository.findById(sessionId)
                .orElseThrow(() -> new EntityNotFoundException("Session not found with id: " + sessionId));

        if (currentUser != null && currentUser.getRole() == Role.INSTRUCTOR) {
            boolean isAssigned = session.getPrimaryInstructor().getId().equals(currentUser.getId()) ||
                    (session.getCoInstructors() != null && session.getCoInstructors().stream().anyMatch(ci -> ci.getId().equals(currentUser.getId())));
            if (!isAssigned) {
                throw new AccessDeniedException("Instructors can only view bookings for sessions where they are assigned as primary or co-instructor");
            }
        }

        return bookingRepository.findBookingsForSessionOrdered(sessionId)
                .stream()
                .map(BookingResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<BookingHistoryResponse> getBookingHistory(Long bookingId, CustomUserDetails currentUser) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new EntityNotFoundException("Booking not found with id: " + bookingId));

        ClassSession session = booking.getClassSession();
        if (currentUser != null && currentUser.getRole() == Role.INSTRUCTOR) {
            boolean isAssigned = session.getPrimaryInstructor().getId().equals(currentUser.getId()) ||
                    (session.getCoInstructors() != null && session.getCoInstructors().stream().anyMatch(ci -> ci.getId().equals(currentUser.getId())));
            if (!isAssigned) {
                throw new AccessDeniedException("Instructors can only view booking history for sessions where they are assigned as primary or co-instructor");
            }
        }

        return bookingHistoryRepository.findByBookingIdOrderByCreatedAtAsc(bookingId)
                .stream()
                .map(BookingHistoryResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<BookingHistoryResponse> getAuditLog() {
        return bookingHistoryRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(BookingHistoryResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public BookingResponse getBookingById(Long id, CustomUserDetails currentUser) {
        Booking booking = bookingRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Booking not found with id: " + id));

        ClassSession session = booking.getClassSession();
        if (currentUser != null && currentUser.getRole() == Role.INSTRUCTOR) {
            boolean isAssigned = session.getPrimaryInstructor().getId().equals(currentUser.getId()) ||
                    (session.getCoInstructors() != null && session.getCoInstructors().stream().anyMatch(ci -> ci.getId().equals(currentUser.getId())));
            if (!isAssigned) {
                throw new AccessDeniedException("Instructors can only view bookings for sessions where they are assigned as primary or co-instructor");
            }
        }

        return BookingResponse.fromEntity(booking);
    }

    private void backoff(int attempt) {
        try {
            long jitter = java.util.concurrent.ThreadLocalRandom.current().nextLong(20, 60);
            Thread.sleep(jitter * attempt);
        } catch (InterruptedException ie) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Booking transaction interrupted");
        }
    }
}
