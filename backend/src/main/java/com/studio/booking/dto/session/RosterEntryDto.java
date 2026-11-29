package com.studio.booking.dto.session;

import com.studio.booking.entity.Booking;
import com.studio.booking.entity.BookingStatus;

import java.time.LocalDateTime;

public record RosterEntryDto(
        Long bookingId,
        Long memberId,
        String memberName,
        String memberEmail,
        BookingStatus status,
        LocalDateTime bookedAt
) {
    public static RosterEntryDto fromEntity(Booking booking) {
        if (booking == null) {
            return null;
        }
        return new RosterEntryDto(
                booking.getId(),
                booking.getMember().getId(),
                booking.getMember().getName(),
                booking.getMember().getEmail(),
                booking.getStatus(),
                booking.getCreatedAt()
        );
    }
}
