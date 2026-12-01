package com.studio.booking.dto.member;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.studio.booking.entity.Member;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record MemberResponse(
        Long id,
        String name,
        String email,
        String phone,
        LocalDate membershipExpiryDate,
        LocalDate dismissedForExpiryDate,
        MembershipStatus membershipStatus,
        @JsonProperty("isAlertVisible")
        boolean isAlertVisible,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public static final int EXPIRING_WINDOW_DAYS = 7;

    public static MemberResponse fromEntity(Member member) {
        return fromEntity(member, LocalDate.now());
    }

    public static MemberResponse fromEntity(Member member, LocalDate referenceDate) {
        LocalDate expiry = member.getMembershipExpiryDate();
        LocalDate threshold = referenceDate.plusDays(EXPIRING_WINDOW_DAYS);

        MembershipStatus status;
        if (expiry.isBefore(referenceDate)) {
            status = MembershipStatus.EXPIRED;
        } else if (!expiry.isAfter(threshold)) {
            status = MembershipStatus.EXPIRING_SOON;
        } else {
            status = MembershipStatus.ACTIVE;
        }

        // Alert is visible only while within the 7-day window and not dismissed for this specific expiry date
        boolean alertVisible = status == MembershipStatus.EXPIRING_SOON &&
                (member.getDismissedForExpiryDate() == null || !member.getDismissedForExpiryDate().equals(expiry));

        return new MemberResponse(
                member.getId(),
                member.getName(),
                member.getEmail(),
                member.getPhone(),
                expiry,
                member.getDismissedForExpiryDate(),
                status,
                alertVisible,
                member.getCreatedAt(),
                member.getUpdatedAt()
        );
    }
}
