package com.studio.booking.dto.auth;

import com.studio.booking.entity.Role;

import java.util.List;

public record InstructorSummaryDto(
        Long id,
        String name,
        String fullName,
        String email,
        Role role,
        int upcomingCount,
        int primaryCount,
        int coTaughtCount,
        List<String> disciplines,
        InstructorNextSessionDto nextSession
) {
}
