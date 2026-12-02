package com.studio.booking.service;

import com.studio.booking.dto.session.CreateSessionRequest;
import com.studio.booking.dto.session.RecurringSessionRequest;
import com.studio.booking.dto.session.RecurringSessionResult;
import com.studio.booking.dto.session.RosterEntryDto;
import com.studio.booking.dto.session.SessionResponse;
import com.studio.booking.dto.session.UpdateSessionRequest;
import com.studio.booking.entity.*;
import com.studio.booking.repository.BookingHistoryRepository;
import com.studio.booking.repository.BookingRepository;
import com.studio.booking.repository.ClassSessionRepository;
import com.studio.booking.repository.ClassSessionSpecifications;
import com.studio.booking.repository.StudioClassRepository;
import com.studio.booking.repository.UserRepository;
import com.studio.booking.security.CustomUserDetails;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class ClassSessionService {

    private static final int MAX_RECURRING_DAYS = 84;

    private final ClassSessionRepository classSessionRepository;
    private final StudioClassRepository studioClassRepository;
    private final UserRepository userRepository;
    private final BookingRepository bookingRepository;
    private final BookingHistoryRepository bookingHistoryRepository;

    public ClassSessionService(
            ClassSessionRepository classSessionRepository,
            StudioClassRepository studioClassRepository,
            UserRepository userRepository,
            BookingRepository bookingRepository,
            BookingHistoryRepository bookingHistoryRepository
    ) {
        this.classSessionRepository = classSessionRepository;
        this.studioClassRepository = studioClassRepository;
        this.userRepository = userRepository;
        this.bookingRepository = bookingRepository;
        this.bookingHistoryRepository = bookingHistoryRepository;
    }

    public List<SessionResponse> getSessions(
            LocalDate date,
            LocalDate from,
            LocalDate to,
            Long classId,
            Long instructorId,
            String discipline,
            Boolean onlyAvailable,
            CustomUserDetails currentUser
    ) {
        Long effectiveInstructorId = instructorId;
        // Non-Negotiable RBAC: Instructors can only view sessions where they are primary or co-instructor
        if (currentUser != null && currentUser.getRole() == Role.INSTRUCTOR) {
            effectiveInstructorId = currentUser.getId();
        }

        Specification<ClassSession> spec = ClassSessionSpecifications.withFilters(
                date, from, to, classId, effectiveInstructorId, discipline, onlyAvailable
        );

        Sort sort = Sort.by(Sort.Order.asc("sessionDate"), Sort.Order.asc("startTime"));
        List<ClassSession> sessions = classSessionRepository.findAll(spec, sort);

        if (sessions.isEmpty()) {
            return List.of();
        }

        List<Long> sessionIds = sessions.stream().map(ClassSession::getId).toList();
        List<Object[]> countRows = bookingRepository.countBookingsBySessionIdsAndStatuses(
                sessionIds,
                List.of(BookingStatus.BOOKED, BookingStatus.WAITLISTED)
        );

        Map<Long, Map<BookingStatus, Long>> countMap = new HashMap<>();
        for (Object[] row : countRows) {
            Long sId = (Long) row[0];
            BookingStatus status = (BookingStatus) row[1];
            Long count = (Long) row[2];
            countMap.computeIfAbsent(sId, k -> new EnumMap<>(BookingStatus.class)).put(status, count);
        }

        return sessions.stream().map(session -> {
            Map<BookingStatus, Long> sessionCounts = countMap.getOrDefault(session.getId(), Map.of());
            long bookedCount = sessionCounts.getOrDefault(BookingStatus.BOOKED, 0L);
            long waitlistedCount = sessionCounts.getOrDefault(BookingStatus.WAITLISTED, 0L);
            return SessionResponse.of(session, bookedCount, waitlistedCount, null, null);
        }).toList();
    }

    public SessionResponse getSessionById(Long id, CustomUserDetails currentUser) {
        ClassSession session = findActiveSessionOrThrow(id);
        assertSessionAccessible(session, currentUser, "view");

        List<Booking> bookings = bookingRepository.findByClassSessionIdOrderByCreatedAtAsc(id);
        List<RosterEntryDto> bookedRoster = bookings.stream()
                .filter(b -> b.getStatus() == BookingStatus.BOOKED)
                .map(RosterEntryDto::fromEntity)
                .toList();

        List<RosterEntryDto> waitlistedRoster = bookings.stream()
                .filter(b -> b.getStatus() == BookingStatus.WAITLISTED)
                .map(RosterEntryDto::fromEntity)
                .toList();

        return SessionResponse.of(session, bookedRoster.size(), waitlistedRoster.size(), bookedRoster, waitlistedRoster);
    }

    public byte[] exportAttendanceCsv(Long id, CustomUserDetails currentUser) {
        ClassSession session = findActiveSessionOrThrow(id);
        assertSessionAccessible(session, currentUser, "export attendance for");

        List<Booking> bookings = bookingRepository.findBookingsForSessionOrdered(id);
        StringBuilder csv = new StringBuilder();
        csv.append("Booking ID,Class Title,Session Date,Start Time,Member Name,Member Email,Status,Waitlist Position,Updated At\n");

        String classTitle = session.getStudioClass().getTitle();
        String sessionDate = session.getSessionDate() != null ? session.getSessionDate().toString() : "";
        String startTime = session.getStartTime() != null ? session.getStartTime().toString() : "";

        for (Booking booking : bookings) {
            csv.append(escapeCsv(booking.getId() != null ? booking.getId().toString() : "")).append(',')
               .append(escapeCsv(classTitle)).append(',')
               .append(escapeCsv(sessionDate)).append(',')
               .append(escapeCsv(startTime)).append(',')
               .append(escapeCsv(booking.getMember().getName())).append(',')
               .append(escapeCsv(booking.getMember().getEmail())).append(',')
               .append(escapeCsv(booking.getStatus().name())).append(',')
               .append(escapeCsv(booking.getWaitlistPosition() != null ? booking.getWaitlistPosition().toString() : "")).append(',')
               .append(escapeCsv(booking.getUpdatedAt() != null ? booking.getUpdatedAt().toString() : ""))
               .append('\n');
        }

        return csv.toString().getBytes(StandardCharsets.UTF_8);
    }

    @Transactional
    public SessionResponse createSession(CreateSessionRequest request) {
        StudioClass studioClass = studioClassRepository.findById(request.classId())
                .orElseThrow(() -> new EntityNotFoundException("Studio class not found with id: " + request.classId()));

        if (studioClass.isArchived()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Cannot schedule a session for archived class '" + studioClass.getTitle() + "'"
            );
        }

        // Inherit default duration and capacity if omitted
        int duration = request.durationMinutes() != null ? request.durationMinutes() : studioClass.getDefaultDurationMinutes();
        int capacity = request.capacity() != null ? request.capacity() : studioClass.getDefaultCapacity();

        if (duration <= 0 || capacity <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duration and capacity must be greater than 0");
        }

        User primaryInstructor = validateInstructorRole(request.primaryInstructorId(), "Primary instructor");
        Set<User> coInstructors = resolveCoInstructors(request.primaryInstructorId(), request.coInstructorIds());

        checkForTimeConflicts(
                request.sessionDate(),
                request.startTime(),
                duration,
                request.room(),
                primaryInstructor,
                coInstructors,
                null
        );

        ClassSession session = new ClassSession(
                studioClass,
                request.sessionDate(),
                request.startTime(),
                duration,
                capacity,
                request.room().trim(),
                primaryInstructor
        );
        session.setCoInstructors(coInstructors);

        ClassSession saved = classSessionRepository.save(session);
        return SessionResponse.of(saved, 0L, 0L, List.of(), List.of());
    }

    @Transactional
    public RecurringSessionResult createRecurringSessions(RecurringSessionRequest request) {
        if (request.endDate().isBefore(request.startDate())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "End date must be on or after start date"
            );
        }

        // Cap batch generation to 12 weeks (84 days) to keep schedule generation bounded
        long rangeDays = ChronoUnit.DAYS.between(request.startDate(), request.endDate());
        if (rangeDays > MAX_RECURRING_DAYS) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Recurring schedule date range cannot exceed 12 weeks (84 days)"
            );
        }

        if (request.daysOfWeek() == null || request.daysOfWeek().isEmpty() || request.daysOfWeek().stream().anyMatch(Objects::isNull)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "At least one valid day of the week must be selected"
            );
        }

        StudioClass studioClass = studioClassRepository.findById(request.classId())
                .orElseThrow(() -> new EntityNotFoundException("Studio class not found with id: " + request.classId()));

        if (studioClass.isArchived()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Cannot schedule recurring sessions for archived class '" + studioClass.getTitle() + "'"
            );
        }

        int duration = request.durationMinutes() != null ? request.durationMinutes() : studioClass.getDefaultDurationMinutes();
        int capacity = request.capacity() != null ? request.capacity() : studioClass.getDefaultCapacity();
        if (duration <= 0 || capacity <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duration and capacity must be greater than 0");
        }

        LocalTime endTime = validateAndComputeEndTime(request.startTime(), duration);
        User primaryInstructor = validateInstructorRole(request.primaryInstructorId(), "Primary instructor");
        Set<User> coInstructors = resolveCoInstructors(request.primaryInstructorId(), request.coInstructorIds());
        String normalizedRoom = request.room().trim();

        Set<DayOfWeek> targetDays = EnumSet.copyOf(request.daysOfWeek());
        Set<LocalDate> skipDateSet = request.skipDates() == null
                ? Set.of()
                : request.skipDates().stream().filter(Objects::nonNull).collect(Collectors.toSet());

        // Prefetch existing sessions across the full date window in one query to avoid N+1 conflict checks
        Map<LocalDate, List<ClassSession>> existingByDate = classSessionRepository
                .findBySessionDateBetweenAndDeletedFalseOrderBySessionDateAscStartTimeAsc(request.startDate(), request.endDate())
                .stream()
                .collect(Collectors.groupingBy(ClassSession::getSessionDate));

        List<SessionResponse> createdSessions = new ArrayList<>();
        List<RecurringSessionResult.SkippedDateEntry> skippedDates = new ArrayList<>();

        for (LocalDate date = request.startDate(); !date.isAfter(request.endDate()); date = date.plusDays(1)) {
            if (!targetDays.contains(date.getDayOfWeek())) {
                continue;
            }

            if (skipDateSet.contains(date)) {
                skippedDates.add(new RecurringSessionResult.SkippedDateEntry(date, "Excluded holiday/closure date"));
                continue;
            }

            List<ClassSession> existingOnDate = existingByDate.getOrDefault(date, List.of());
            Optional<String> conflictReason = findTimeConflictReason(
                    existingOnDate,
                    date,
                    request.startTime(),
                    endTime,
                    normalizedRoom,
                    primaryInstructor,
                    coInstructors,
                    null
            );

            if (conflictReason.isPresent()) {
                skippedDates.add(new RecurringSessionResult.SkippedDateEntry(date, conflictReason.get()));
                continue;
            }

            ClassSession session = new ClassSession(
                    studioClass,
                    date,
                    request.startTime(),
                    duration,
                    capacity,
                    normalizedRoom,
                    primaryInstructor
            );
            session.setCoInstructors(new HashSet<>(coInstructors));

            ClassSession saved = classSessionRepository.save(session);
            createdSessions.add(SessionResponse.of(saved, 0L, 0L, List.of(), List.of()));
        }

        return new RecurringSessionResult(
                createdSessions.size(),
                skippedDates.size(),
                createdSessions,
                skippedDates
        );
    }

    @Transactional
    public SessionResponse updateSession(Long id, UpdateSessionRequest request) {
        ClassSession session = findActiveSessionOrThrow(id);

        if (request.durationMinutes() <= 0 || request.capacity() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duration and capacity must be greater than 0");
        }

        // Invariant: Reject reducing capacity below current active BOOKED reservations
        long activeBooked = bookingRepository.countByClassSessionIdAndStatus(id, BookingStatus.BOOKED);
        if (request.capacity() < activeBooked) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    String.format("Cannot reduce capacity to %d spots because there are already %d active booked reservations.",
                            request.capacity(), activeBooked)
            );
        }

        User primaryInstructor = validateInstructorRole(request.primaryInstructorId(), "Primary instructor");
        Set<User> coInstructors = resolveCoInstructors(request.primaryInstructorId(), request.coInstructorIds());

        checkForTimeConflicts(
                request.sessionDate(),
                request.startTime(),
                request.durationMinutes(),
                request.room(),
                primaryInstructor,
                coInstructors,
                id
        );

        session.setSessionDate(request.sessionDate());
        session.setStartTime(request.startTime());
        session.setDurationMinutes(request.durationMinutes());
        session.setCapacity(request.capacity());
        session.setRoom(request.room().trim());
        session.setPrimaryInstructor(primaryInstructor);
        // Replace the managed PersistentSet cleanly so co-instructors can be added or removed post-creation
        session.getCoInstructors().clear();
        session.getCoInstructors().addAll(coInstructors);

        ClassSession updated = classSessionRepository.save(session);

        List<Booking> bookings = bookingRepository.findByClassSessionIdOrderByCreatedAtAsc(id);
        List<RosterEntryDto> bookedRoster = bookings.stream()
                .filter(b -> b.getStatus() == BookingStatus.BOOKED)
                .map(RosterEntryDto::fromEntity)
                .toList();

        List<RosterEntryDto> waitlistedRoster = bookings.stream()
                .filter(b -> b.getStatus() == BookingStatus.WAITLISTED)
                .map(RosterEntryDto::fromEntity)
                .toList();

        return SessionResponse.of(updated, bookedRoster.size(), waitlistedRoster.size(), bookedRoster, waitlistedRoster);
    }

    @Transactional
    public void deleteSession(Long id, CustomUserDetails currentUser) {
        ClassSession session = findActiveSessionOrThrow(id);

        // Invariant: Block deletion if any booking already has settled attendance (ATTENDED or NO_SHOW)
        long attendedCount = bookingRepository.countByClassSessionIdAndStatus(id, BookingStatus.ATTENDED);
        long noShowCount = bookingRepository.countByClassSessionIdAndStatus(id, BookingStatus.NO_SHOW);
        if (attendedCount > 0 || noShowCount > 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    String.format("Cannot delete session: %d booking(s) already have settled attendance (ATTENDED or NO_SHOW).",
                            attendedCount + noShowCount)
            );
        }

        User changedByUser = currentUser != null
                ? userRepository.findById(currentUser.getId()).orElse(null)
                : null;

        List<Booking> sessionBookings = bookingRepository.findByClassSessionId(id);
        for (Booking booking : sessionBookings) {
            if (booking.getStatus() == BookingStatus.BOOKED || booking.getStatus() == BookingStatus.WAITLISTED) {
                BookingStatus previousStatus = booking.getStatus();
                booking.setStatus(BookingStatus.CANCELLED);
                booking.setWaitlistPosition(null);
                bookingRepository.save(booking);

                bookingHistoryRepository.save(new BookingHistory(
                        booking,
                        previousStatus,
                        BookingStatus.CANCELLED,
                        changedByUser,
                        "Booking cancelled because session was deleted by staff"
                ));
            }
        }

        // Soft-delete the session so bookings and append-only BookingHistory retain referential integrity
        session.setDeleted(true);
        classSessionRepository.save(session);
    }

    private ClassSession findActiveSessionOrThrow(Long id) {
        ClassSession session = classSessionRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Session not found with id: " + id));
        if (session.isDeleted()) {
            throw new EntityNotFoundException("Session not found with id: " + id);
        }
        return session;
    }

    private void assertSessionAccessible(ClassSession session, CustomUserDetails currentUser, String action) {
        // Non-Negotiable RBAC: Instructors can only access sessions where they are primary or co-instructor
        if (currentUser != null && currentUser.getRole() == Role.INSTRUCTOR) {
            boolean isAssigned = session.getPrimaryInstructor().getId().equals(currentUser.getId()) ||
                    session.getCoInstructors().stream().anyMatch(ci -> ci.getId().equals(currentUser.getId()));
            if (!isAssigned) {
                throw new AccessDeniedException("Instructors can only " + action + " sessions where they are assigned as primary or co-instructor");
            }
        }
    }

    private String escapeCsv(String value) {
        if (value == null) {
            return "";
        }
        boolean needsQuotes = value.contains(",") || value.contains("\"") || value.contains("\n") || value.contains("\r");
        if (!needsQuotes) {
            return value;
        }
        return "\"" + value.replace("\"", "\"\"") + "\"";
    }

    private User validateInstructorRole(Long instructorId, String roleDescription) {
        User user = userRepository.findById(instructorId)
                .orElseThrow(() -> new EntityNotFoundException(roleDescription + " not found with id: " + instructorId));
        if (user.getRole() != Role.INSTRUCTOR) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    String.format("User '%s' is not an instructor (role: %s). Only users with role INSTRUCTOR can teach sessions.",
                            user.getName(), user.getRole())
            );
        }
        return user;
    }

    private Set<User> resolveCoInstructors(Long primaryInstructorId, Set<Long> coInstructorIds) {
        if (coInstructorIds == null || coInstructorIds.isEmpty()) {
            return new HashSet<>();
        }
        if (coInstructorIds.contains(primaryInstructorId)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Primary instructor cannot also be assigned as a co-instructor"
            );
        }
        Set<User> result = new HashSet<>();
        for (Long id : coInstructorIds) {
            result.add(validateInstructorRole(id, "Co-instructor"));
        }
        return result;
    }

    private LocalTime validateAndComputeEndTime(LocalTime startTime, int durationMinutes) {
        if (durationMinutes >= 1440) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Session duration cannot span past midnight");
        }
        LocalTime endTime = startTime.plusMinutes(durationMinutes);
        if (endTime.isBefore(startTime)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Session cannot span past midnight");
        }
        return endTime;
    }

    private void checkForTimeConflicts(
            LocalDate sessionDate,
            LocalTime startTime,
            int durationMinutes,
            String room,
            User primaryInstructor,
            Set<User> coInstructors,
            Long excludeSessionId
    ) {
        LocalTime endTime = validateAndComputeEndTime(startTime, durationMinutes);
        List<ClassSession> existingSessions = classSessionRepository.findBySessionDateAndDeletedFalse(sessionDate);

        Optional<String> conflictReason = findTimeConflictReason(
                existingSessions,
                sessionDate,
                startTime,
                endTime,
                room,
                primaryInstructor,
                coInstructors,
                excludeSessionId
        );

        if (conflictReason.isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, conflictReason.get());
        }
    }

    private Optional<String> findTimeConflictReason(
            List<ClassSession> existingSessions,
            LocalDate sessionDate,
            LocalTime startTime,
            LocalTime endTime,
            String room,
            User primaryInstructor,
            Set<User> coInstructors,
            Long excludeSessionId
    ) {
        Set<Long> targetInstructorIds = new HashSet<>();
        targetInstructorIds.add(primaryInstructor.getId());
        if (coInstructors != null) {
            coInstructors.forEach(ci -> targetInstructorIds.add(ci.getId()));
        }

        for (ClassSession existing : existingSessions) {
            if (excludeSessionId != null && existing.getId().equals(excludeSessionId)) {
                continue;
            }

            LocalTime existingStart = existing.getStartTime();
            LocalTime existingEnd = existingStart.plusMinutes(existing.getDurationMinutes());

            // Check if intervals overlap: [startTime, endTime) and [existingStart, existingEnd)
            // Two intervals overlap if and only if startTime < existingEnd AND existingStart < endTime
            boolean overlaps = startTime.isBefore(existingEnd) && existingStart.isBefore(endTime);
            if (!overlaps) {
                continue;
            }

            if (existing.getRoom().trim().equalsIgnoreCase(room.trim())) {
                return Optional.of(String.format(
                        "Room '%s' has a scheduling conflict with session '%s' (%s - %s) on %s",
                        room.trim(),
                        existing.getStudioClass().getTitle(),
                        existingStart,
                        existingEnd,
                        sessionDate
                ));
            }

            Set<Long> existingInstructorIds = new HashSet<>();
            existingInstructorIds.add(existing.getPrimaryInstructor().getId());
            existing.getCoInstructors().forEach(ci -> existingInstructorIds.add(ci.getId()));

            for (Long instructorId : targetInstructorIds) {
                if (existingInstructorIds.contains(instructorId)) {
                    String instructorName = instructorId.equals(primaryInstructor.getId())
                            ? primaryInstructor.getName()
                            : coInstructors.stream()
                                    .filter(u -> u.getId().equals(instructorId))
                                    .findFirst()
                                    .map(User::getName)
                                    .orElse("Instructor ID " + instructorId);

                    return Optional.of(String.format(
                            "Instructor '%s' has a scheduling conflict with session '%s' (%s - %s) on %s",
                            instructorName,
                            existing.getStudioClass().getTitle(),
                            existingStart,
                            existingEnd,
                            sessionDate
                    ));
                }
            }
        }

        return Optional.empty();
    }
}
