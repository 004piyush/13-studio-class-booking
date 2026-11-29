package com.studio.booking.dto.auth;

import com.studio.booking.entity.Role;
import com.studio.booking.entity.User;

public record UserDto(
        Long id,
        String name,
        String email,
        Role role
) {
    public static UserDto fromEntity(User user) {
        return new UserDto(
                user.getId(),
                user.getName(),
                user.getEmail(),
                user.getRole()
        );
    }
}
