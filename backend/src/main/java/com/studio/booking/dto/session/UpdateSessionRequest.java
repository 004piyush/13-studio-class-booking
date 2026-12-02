package com.studio.booking.dto.session;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Set;

public record UpdateSessionRequest(
        @NotNull(message = "Session date is required")
        @JsonAlias("date")
        LocalDate sessionDate,

        @NotNull(message = "Start time is required")
        LocalTime startTime,

        @NotNull(message = "Duration is required")
        @Min(value = 1, message = "Duration must be greater than 0")
        Integer durationMinutes,

        @NotNull(message = "Capacity is required")
        @Min(value = 1, message = "Capacity must be greater than 0")
        Integer capacity,

        @NotBlank(message = "Room is required")
        String room,

        @NotNull(message = "Primary instructor ID is required")
        Long primaryInstructorId,

        Set<Long> coInstructorIds
) {
}
