package com.studio.booking.dto.booking;

import com.studio.booking.entity.BookingHistory;
import com.studio.booking.entity.BookingStatus;

import java.time.LocalDateTime;

public record BookingHistoryResponse(
        Long id,
        Long bookingId,
        BookingStatus oldStatus,
        BookingStatus newStatus,
        String changedByName,
        String changedByRole,
        String note,
        LocalDateTime createdAt
) {
    public static BookingHistoryResponse fromEntity(BookingHistory history) {
        if (history == null) {
            return null;
        }
        String changedByName = history.getChangedByUser() != null ? history.getChangedByUser().getName() : "System";
        String changedByRole = history.getChangedByUser() != null && history.getChangedByUser().getRole() != null
                ? history.getChangedByUser().getRole().name()
                : "SYSTEM";
        return new BookingHistoryResponse(
                history.getId(),
                history.getBooking().getId(),
                history.getOldStatus(),
                history.getNewStatus(),
                changedByName,
                changedByRole,
                history.getNote(),
                history.getCreatedAt()
        );
    }
}
