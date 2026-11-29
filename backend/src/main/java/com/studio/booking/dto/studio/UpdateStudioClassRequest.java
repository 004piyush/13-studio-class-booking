package com.studio.booking.dto.studio;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record UpdateStudioClassRequest(
        @NotBlank(message = "Title is required")
        String title,

        String description,

        @NotBlank(message = "Discipline is required")
        String discipline,

        @NotNull(message = "Default duration is required")
        @Min(value = 1, message = "Default duration must be greater than 0")
        Integer defaultDurationMinutes,

        @NotNull(message = "Default capacity is required")
        @Min(value = 1, message = "Default capacity must be greater than 0")
        Integer defaultCapacity
) {
}
