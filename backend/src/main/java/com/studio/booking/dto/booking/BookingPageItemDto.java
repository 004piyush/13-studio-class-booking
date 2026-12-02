package com.studio.booking.dto.booking;

import com.studio.booking.entity.Booking;
import com.studio.booking.entity.BookingStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

public record BookingPageItemDto(
        Long bookingId,
        Long memberId,
        String memberName,
        String memberEmail,
        Long sessionId,
        String classTitle,
        LocalDate sessionDate,
        LocalTime startTime,
        BookingStatus status,
        Integer waitlistPosition,
        LocalDateTime createdAt
) {
    public static BookingPageItemDto fromEntity(Booking booking) {
        return new BookingPageItemDto(
                booking.getId(),
                booking.getMember().getId(),
                booking.getMember().getName(),
                booking.getMember().getEmail(),
                booking.getClassSession().getId(),
                booking.getClassSession().getStudioClass().getTitle(),
                booking.getClassSession().getSessionDate(),
                booking.getClassSession().getStartTime(),
                booking.getStatus(),
                booking.getWaitlistPosition(),
                booking.getCreatedAt()
        );
    }
}
