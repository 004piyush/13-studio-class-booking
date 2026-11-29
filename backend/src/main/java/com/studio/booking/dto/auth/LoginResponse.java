package com.studio.booking.dto.auth;

public record LoginResponse(
        String token,
        UserDto user
) {}
