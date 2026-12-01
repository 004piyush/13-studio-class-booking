package com.studio.booking.dto.member;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

import java.time.LocalDate;

public record RenewMembershipRequest(
        LocalDate newExpiryDate,

        @Min(value = 1, message = "Months to add must be at least 1")
        @Max(value = 120, message = "Months to add cannot exceed 120")
        Integer monthsToAdd
) {
}
