package com.studio.booking.dto.member;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record UpdateMemberRequest(
        @NotBlank(message = "Member name is required")
        @Size(max = 255, message = "Member name cannot exceed 255 characters")
        String name,

        @NotBlank(message = "Email is required")
        @Email(message = "Please provide a valid email address")
        @Size(max = 255, message = "Email cannot exceed 255 characters")
        String email,

        @Size(max = 32, message = "Phone number cannot exceed 32 characters")
        String phone,

        @NotNull(message = "Membership expiry date is required")
        LocalDate membershipExpiryDate
) {
}
