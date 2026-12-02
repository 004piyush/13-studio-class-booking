package com.studio.booking.dto.auth;

import com.studio.booking.entity.ClassSession;

import java.time.LocalDate;
import java.time.LocalTime;

public record InstructorNextSessionDto(
        Long id,
        String classTitle,
        String discipline,
        LocalDate sessionDate,
        LocalTime startTime,
        LocalTime endTime,
        Integer durationMinutes,
        String room,
        String assignmentRole
) {
    public static InstructorNextSessionDto fromEntity(ClassSession session, String assignmentRole) {
        return new InstructorNextSessionDto(
                session.getId(),
                session.getStudioClass().getTitle(),
                session.getStudioClass().getDiscipline(),
                session.getSessionDate(),
                session.getStartTime(),
                session.getStartTime().plusMinutes(session.getDurationMinutes()),
                session.getDurationMinutes(),
                session.getRoom(),
                assignmentRole
        );
    }
}
