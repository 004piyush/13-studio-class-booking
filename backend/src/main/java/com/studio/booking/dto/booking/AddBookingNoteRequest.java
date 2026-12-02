package com.studio.booking.dto.booking;

import jakarta.validation.constraints.NotBlank;

public record AddBookingNoteRequest(
        @NotBlank(message = "Note text is required")
        String note
) {
}
