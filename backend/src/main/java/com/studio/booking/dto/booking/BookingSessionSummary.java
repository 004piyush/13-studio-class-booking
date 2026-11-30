package com.studio.booking.dto.booking;

import com.studio.booking.entity.ClassSession;

import java.time.LocalDate;
import java.time.LocalTime;

public record BookingSessionSummary(
        Long id,
        Long classId,
        String classTitle,
        LocalDate sessionDate,
        LocalTime startTime,
        String room,
        String primaryInstructorName
) {
    public static BookingSessionSummary fromEntity(ClassSession session) {
        if (session == null) {
            return null;
        }
        return new BookingSessionSummary(
                session.getId(),
                session.getStudioClass() != null ? session.getStudioClass().getId() : null,
                session.getStudioClass() != null ? session.getStudioClass().getTitle() : null,
                session.getSessionDate(),
                session.getStartTime(),
                session.getRoom(),
                session.getPrimaryInstructor() != null ? session.getPrimaryInstructor().getName() : null
        );
    }
}
