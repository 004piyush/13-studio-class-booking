package com.studio.booking.dto.booking;

import jakarta.validation.constraints.NotNull;

public record CreateBookingRequest(
        @NotNull(message = "Session ID is required")
        Long sessionId,

        @NotNull(message = "Member ID is required")
        Long memberId,

        String note
) {
}
