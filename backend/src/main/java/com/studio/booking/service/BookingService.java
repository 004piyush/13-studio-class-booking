package com.studio.booking.service;

import com.studio.booking.dto.booking.AddBookingNoteRequest;
import com.studio.booking.dto.booking.BookingHistoryResponse;
import com.studio.booking.dto.booking.BookingPageItemDto;
import com.studio.booking.dto.booking.BookingResponse;
import com.studio.booking.dto.booking.CancelBookingRequest;
import com.studio.booking.dto.booking.CreateBookingRequest;
import com.studio.booking.dto.booking.MarkAttendanceRequest;
import com.studio.booking.entity.Booking;
import com.studio.booking.entity.BookingHistory;
import com.studio.booking.entity.BookingStatus;
import com.studio.booking.entity.ClassSession;
import com.studio.booking.entity.Role;
import com.studio.booking.entity.User;
import com.studio.booking.repository.BookingHistoryRepository;
import com.studio.booking.repository.BookingRepository;
import com.studio.booking.repository.BookingSpecifications;
import com.studio.booking.repository.ClassSessionRepository;
import com.studio.booking.repository.UserRepository;
import com.studio.booking.security.CustomUserDetails;
import jakarta.persistence.EntityNotFoundException;
import jakarta.persistence.OptimisticLockException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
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
    private final UserRepository userRepository;

    public BookingService(
            BookingTransactionExecutor transactionExecutor,
            BookingRepository bookingRepository,
            BookingHistoryRepository bookingHistoryRepository,
            ClassSessionRepository classSessionRepository,
            UserRepository userRepository
    ) {
        this.transactionExecutor = transactionExecutor;
        this.bookingRepository = bookingRepository;
        this.bookingHistoryRepository = bookingHistoryRepository;
        this.classSessionRepository = classSessionRepository;
        this.userRepository = userRepository;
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
        if (session.isDeleted()) {
            throw new EntityNotFoundException("Session not found with id: " + sessionId);
        }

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
    public Page<BookingPageItemDto> searchBookings(
            String search,
            BookingStatus status,
            Long classId,
            int page,
            int size,
            String sortParam
    ) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 100);
        Sort sort = parseBookingSort(sortParam);
        Pageable pageable = PageRequest.of(safePage, safeSize, sort);
        Specification<Booking> spec = BookingSpecifications.withFilters(search, status, classId);
        return bookingRepository.findAll(spec, pageable).map(BookingPageItemDto::fromEntity);
    }

    @Transactional
    public BookingHistoryResponse addBookingNote(Long bookingId, AddBookingNoteRequest request, CustomUserDetails currentUser) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new EntityNotFoundException("Booking not found with id: " + bookingId));

        User changedByUser = currentUser != null
                ? userRepository.findById(currentUser.getId()).orElse(null)
                : null;

        // Append-only staff note: preserves current status while logging attribution and timestamp
        BookingHistory history = new BookingHistory(
                booking,
                booking.getStatus(),
                booking.getStatus(),
                changedByUser,
                request.note().trim()
        );
        BookingHistory saved = bookingHistoryRepository.save(history);
        return BookingHistoryResponse.fromEntity(saved);
    }

    @Transactional(readOnly = true)
    public List<BookingHistoryResponse> getAuditLog() {
        return bookingHistoryRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(BookingHistoryResponse::fromEntity)
                .toList();
    }

    private Sort parseBookingSort(String sortParam) {
        if (sortParam == null || sortParam.isBlank()) {
            return Sort.by(Sort.Order.desc("createdAt"));
        }
        String[] parts = sortParam.split(",");
        String field = parts[0].trim();
        Sort.Direction direction = (parts.length > 1 && "asc".equalsIgnoreCase(parts[1].trim()))
                ? Sort.Direction.ASC
                : Sort.Direction.DESC;

        return switch (field) {
            case "sessionDate", "date" -> Sort.by(direction, "classSession.sessionDate")
                    .and(Sort.by(direction, "classSession.startTime"));
            case "memberName", "member" -> Sort.by(direction, "member.name");
            case "status" -> Sort.by(direction, "status");
            case "classTitle" -> Sort.by(direction, "classSession.studioClass.title");
            case "createdAt" -> Sort.by(direction, "createdAt");
            default -> Sort.by(Sort.Order.desc("createdAt"));
        };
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
