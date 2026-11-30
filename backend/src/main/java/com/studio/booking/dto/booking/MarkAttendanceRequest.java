package com.studio.booking.dto.booking;

import com.studio.booking.entity.BookingStatus;
import jakarta.validation.constraints.NotNull;

public record MarkAttendanceRequest(
        @NotNull(message = "Attendance status is required (ATTENDED or NO_SHOW)")
        BookingStatus status,

        String note
) {
}
