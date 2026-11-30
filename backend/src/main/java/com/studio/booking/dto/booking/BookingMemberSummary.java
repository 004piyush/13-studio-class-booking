package com.studio.booking.dto.booking;

import com.studio.booking.entity.Member;

import java.time.LocalDate;

public record BookingMemberSummary(
        Long id,
        String name,
        String email,
        LocalDate membershipExpiryDate
) {
    public static BookingMemberSummary fromEntity(Member member) {
        if (member == null) {
            return null;
        }
        return new BookingMemberSummary(
                member.getId(),
                member.getName(),
                member.getEmail(),
                member.getMembershipExpiryDate()
        );
    }
}
