package com.studio.booking.dto.session;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;

public record RecurringSessionRequest(
        @NotNull(message = "Class ID is required")
        Long classId,

        @NotNull(message = "Start date is required")
        LocalDate startDate,

        @NotNull(message = "End date is required")
        LocalDate endDate,

        @NotEmpty(message = "At least one day of the week must be selected")
        List<DayOfWeek> daysOfWeek,

        @NotNull(message = "Start time is required")
        LocalTime startTime,

        @Min(value = 1, message = "Duration must be greater than 0")
        Integer durationMinutes,

        @Min(value = 1, message = "Capacity must be greater than 0")
        Integer capacity,

        @NotBlank(message = "Room is required")
        String room,

        @NotNull(message = "Primary instructor ID is required")
        Long primaryInstructorId,

        Set<Long> coInstructorIds,

        List<LocalDate> skipDates
) {
}
