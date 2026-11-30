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
        Integer waitlistPosition,
        LocalDateTime bookedAt
) {
    public RosterEntryDto(Long bookingId, Long memberId, String memberName, String memberEmail, BookingStatus status, LocalDateTime bookedAt) {
        this(bookingId, memberId, memberName, memberEmail, status, null, bookedAt);
    }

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
                booking.getWaitlistPosition(),
                booking.getCreatedAt()
        );
    }
}
