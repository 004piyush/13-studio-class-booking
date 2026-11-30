package com.studio.booking.dto.booking;

import com.studio.booking.entity.Booking;
import com.studio.booking.entity.BookingStatus;

import java.time.LocalDateTime;

public record BookingResponse(
        Long id,
        BookingMemberSummary member,
        BookingSessionSummary session,
        BookingStatus status,
        Integer waitlistPosition,
        LocalDateTime bookedAt,
        LocalDateTime updatedAt
) {
    public static BookingResponse fromEntity(Booking booking) {
        if (booking == null) {
            return null;
        }
        return new BookingResponse(
                booking.getId(),
                BookingMemberSummary.fromEntity(booking.getMember()),
                BookingSessionSummary.fromEntity(booking.getClassSession()),
                booking.getStatus(),
                booking.getWaitlistPosition(),
                booking.getCreatedAt(),
                booking.getUpdatedAt()
        );
    }
}
