package com.studio.booking.service;

import com.studio.booking.dto.auth.CreateInstructorRequest;
import com.studio.booking.dto.auth.InstructorNextSessionDto;
import com.studio.booking.dto.auth.InstructorSummaryDto;
import com.studio.booking.entity.ClassSession;
import com.studio.booking.entity.Role;
import com.studio.booking.entity.User;
import com.studio.booking.repository.ClassSessionRepository;
import com.studio.booking.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

@Service
@Transactional(readOnly = true)
public class InstructorService {

    private final UserRepository userRepository;
    private final ClassSessionRepository classSessionRepository;
    private final PasswordEncoder passwordEncoder;
    private final StudioClockService studioClockService;

    public InstructorService(
            UserRepository userRepository,
            ClassSessionRepository classSessionRepository,
            PasswordEncoder passwordEncoder,
            StudioClockService studioClockService
    ) {
        this.userRepository = userRepository;
        this.classSessionRepository = classSessionRepository;
        this.passwordEncoder = passwordEncoder;
        this.studioClockService = studioClockService;
    }

    @Transactional
    public InstructorSummaryDto createInstructor(CreateInstructorRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "An account with email '" + normalizedEmail + "' already exists"
            );
        }

        String trimmedName = request.fullName().trim();
        String encodedPassword = passwordEncoder.encode(request.password());

        User saved = userRepository.save(new User(
                trimmedName,
                normalizedEmail,
                encodedPassword,
                Role.INSTRUCTOR
        ));

        return new InstructorSummaryDto(
                saved.getId(),
                saved.getName(),
                saved.getName(),
                saved.getEmail(),
                saved.getRole(),
                0,
                0,
                0,
                List.of(),
                null
        );
    }

    public List<InstructorSummaryDto> getInstructorSummaries() {
        return getInstructorSummaries(studioClockService.now());
    }

    public List<InstructorSummaryDto> getInstructorSummaries(LocalDateTime referenceNow) {
        LocalDate today = referenceNow.toLocalDate();

        List<User> instructors = userRepository.findByRole(Role.INSTRUCTOR).stream()
                .sorted(Comparator.comparing(User::getName, String.CASE_INSENSITIVE_ORDER))
                .toList();

        List<ClassSession> upcomingSessions = classSessionRepository.findSessionsFromDateWithDetails(today).stream()
                .filter(session -> isUpcoming(session, referenceNow))
                .sorted(Comparator.comparing(ClassSession::getSessionDate).thenComparing(ClassSession::getStartTime))
                .toList();

        Map<Long, InstructorAccumulator> accumulators = new HashMap<>();
        for (User instructor : instructors) {
            accumulators.put(instructor.getId(), new InstructorAccumulator());
        }

        for (ClassSession session : upcomingSessions) {
            Long primaryId = session.getPrimaryInstructor().getId();
            InstructorAccumulator primaryAcc = accumulators.get(primaryId);
            if (primaryAcc != null) {
                primaryAcc.recordSession(session, true);
            }

            if (session.getCoInstructors() != null) {
                for (User coInstructor : session.getCoInstructors()) {
                    if (coInstructor.getId().equals(primaryId)) {
                        continue;
                    }
                    InstructorAccumulator coAcc = accumulators.get(coInstructor.getId());
                    if (coAcc != null) {
                        coAcc.recordSession(session, false);
                    }
                }
            }
        }

        return instructors.stream()
                .map(instructor -> {
                    InstructorAccumulator acc = accumulators.get(instructor.getId());
                    return new InstructorSummaryDto(
                            instructor.getId(),
                            instructor.getName(),
                            instructor.getName(),
                            instructor.getEmail(),
                            instructor.getRole(),
                            acc.upcomingCount,
                            acc.primaryCount,
                            acc.coTaughtCount,
                            List.copyOf(acc.disciplines),
                            acc.nextSession
                    );
                })
                .toList();
    }

    private boolean isUpcoming(ClassSession session, LocalDateTime referenceNow) {
        LocalDate today = referenceNow.toLocalDate();
        if (session.getSessionDate().isAfter(today)) {
            return true;
        }
        if (!session.getSessionDate().isEqual(today)) {
            return false;
        }
        int duration = session.getDurationMinutes() != null ? session.getDurationMinutes() : 0;
        LocalDateTime sessionEnd = LocalDateTime.of(session.getSessionDate(), session.getStartTime())
                .plusMinutes(duration);
        return sessionEnd.isAfter(referenceNow);
    }

    private static final class InstructorAccumulator {
        private int upcomingCount;
        private int primaryCount;
        private int coTaughtCount;
        private final Set<String> disciplines = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);
        private InstructorNextSessionDto nextSession;

        private void recordSession(ClassSession session, boolean isPrimary) {
            upcomingCount++;
            if (isPrimary) {
                primaryCount++;
            } else {
                coTaughtCount++;
            }
            if (session.getStudioClass() != null && session.getStudioClass().getDiscipline() != null) {
                disciplines.add(session.getStudioClass().getDiscipline());
            }
            if (nextSession == null) {
                nextSession = InstructorNextSessionDto.fromEntity(
                        session,
                        isPrimary ? "PRIMARY" : "CO_INSTRUCTOR"
                );
            }
        }
    }
}
