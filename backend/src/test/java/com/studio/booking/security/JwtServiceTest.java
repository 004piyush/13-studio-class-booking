package com.studio.booking.security;

import com.studio.booking.entity.Role;
import com.studio.booking.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;

class JwtServiceTest {

    private JwtService jwtService;

    @BeforeEach
    void setUp() {
        jwtService = new JwtService();
        ReflectionTestUtils.setField(
                jwtService,
                "jwtSecret",
                "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970"
        );
        ReflectionTestUtils.setField(jwtService, "expirationMs", 3600000L); // 1 hour
    }

    @Test
    void testGenerateAndExtractClaims() {
        User user = new User("Alice Jenkins", "staff.alice@studio.com", "hash", Role.STAFF);
        user.setId(42L);

        String token = jwtService.generateToken(user);
        assertNotNull(token);
        assertFalse(token.isBlank());

        assertEquals("staff.alice@studio.com", jwtService.extractEmail(token));
        assertEquals(42L, jwtService.extractUserId(token));
        assertEquals("ROLE_STAFF", jwtService.extractRole(token));
        assertFalse(jwtService.isTokenExpired(token));
    }
}
