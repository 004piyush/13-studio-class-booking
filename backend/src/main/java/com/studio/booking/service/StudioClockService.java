package com.studio.booking.service;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;

/**
 * Resolves the active studio timezone for date/time comparisons (booking cutoffs,
 * attendance settlement windows, expiry checks, and dashboard buckets).
 * Prefers a valid X-Timezone header from the client browser so wall-clock checks
 * match the operator's local studio time, falling back to app.timezone (default Asia/Kolkata).
 */
@Service
public class StudioClockService {

    public static final String TIMEZONE_HEADER = "X-Timezone";

    private final ZoneId defaultZone;

    public StudioClockService(@Value("${app.timezone:Asia/Kolkata}") String configuredTimezone) {
        this.defaultZone = parseZoneOrSystem(configuredTimezone);
    }

    public ZoneId resolveZone() {
        RequestAttributes attrs = RequestContextHolder.getRequestAttributes();
        if (attrs instanceof ServletRequestAttributes servletAttrs) {
            HttpServletRequest request = servletAttrs.getRequest();
            String headerZone = request.getHeader(TIMEZONE_HEADER);
            if (headerZone != null && !headerZone.isBlank()) {
                try {
                    return ZoneId.of(headerZone.trim());
                } catch (DateTimeException ignored) {
                    // Fall back to default studio timezone on malformed header values
                }
            }
        }
        return defaultZone;
    }

    public LocalDate today() {
        return LocalDate.now(resolveZone());
    }

    public LocalDateTime now() {
        return LocalDateTime.now(resolveZone());
    }

    private ZoneId parseZoneOrSystem(String rawZone) {
        if (rawZone == null || rawZone.isBlank() || "system".equalsIgnoreCase(rawZone.trim())) {
            return ZoneId.systemDefault();
        }
        try {
            return ZoneId.of(rawZone.trim());
        } catch (DateTimeException ex) {
            return ZoneId.systemDefault();
        }
    }
}
