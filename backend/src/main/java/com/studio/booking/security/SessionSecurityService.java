package com.studio.booking.security;

import com.studio.booking.entity.Role;
import com.studio.booking.repository.ClassSessionRepository;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Evaluates session-level authorization rules for INSTRUCTOR vs. STAFF roles.
 * Supports method-level authorization expressions:
 * e.g., @PreAuthorize("@sessionSecurityService.canSettleSession(#sessionId, authentication)")
 */
@Service("sessionSecurityService")
public class SessionSecurityService {

    private final ClassSessionRepository classSessionRepository;

    public SessionSecurityService(ClassSessionRepository classSessionRepository) {
        this.classSessionRepository = classSessionRepository;
    }

    @Transactional(readOnly = true)
    public boolean canSettleSession(Long sessionId, Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            return false;
        }

        if (authentication.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_STAFF"))) {
            return true;
        }

        if (authentication.getPrincipal() instanceof CustomUserDetails userDetails) {
            if (userDetails.getRole() == Role.INSTRUCTOR) {
                return classSessionRepository.isUserInstructorOfSession(sessionId, userDetails.getId());
            }
        }

        return false;
    }
}
