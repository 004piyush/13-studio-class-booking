package com.studio.booking.dto.session;

import com.studio.booking.dto.auth.UserDto;
import com.studio.booking.dto.studio.StudioClassResponse;
import com.studio.booking.entity.ClassSession;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Comparator;
import java.util.List;

public record SessionResponse(
        Long id,
        Long classId,
        String classTitle,
        String discipline,
        StudioClassResponse studioClass,
        LocalDate sessionDate,
        LocalTime startTime,
        LocalTime endTime,
        Integer durationMinutes,
        Integer capacity,
        String room,
        UserDto primaryInstructor,
        List<UserDto> coInstructors,
        long bookedCount,
        long waitlistedCount,
        int availableSpots,
        boolean isFull,
        List<RosterEntryDto> bookedRoster,
        List<RosterEntryDto> waitlistedRoster,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public static SessionResponse of(
            ClassSession session,
            long bookedCount,
            long waitlistedCount,
            List<RosterEntryDto> bookedRoster,
            List<RosterEntryDto> waitlistedRoster
    ) {
        int capacity = session.getCapacity();
        int availableSpots = (int) Math.max(0, capacity - bookedCount);
        boolean full = bookedCount >= capacity;
        LocalTime endTime = session.getStartTime().plusMinutes(session.getDurationMinutes());

        List<UserDto> coInstructorsList = session.getCoInstructors() == null ? List.of() :
                session.getCoInstructors().stream()
                        .map(UserDto::fromEntity)
                        .sorted(Comparator.comparing(UserDto::name, String.CASE_INSENSITIVE_ORDER))
                        .toList();

        return new SessionResponse(
                session.getId(),
                session.getStudioClass().getId(),
                session.getStudioClass().getTitle(),
                session.getStudioClass().getDiscipline(),
                StudioClassResponse.fromEntity(session.getStudioClass()),
                session.getSessionDate(),
                session.getStartTime(),
                endTime,
                session.getDurationMinutes(),
                capacity,
                session.getRoom(),
                UserDto.fromEntity(session.getPrimaryInstructor()),
                coInstructorsList,
                bookedCount,
                waitlistedCount,
                availableSpots,
                full,
                bookedRoster != null ? bookedRoster : List.of(),
                waitlistedRoster != null ? waitlistedRoster : List.of(),
                session.getCreatedAt(),
                session.getUpdatedAt()
        );
    }
}
