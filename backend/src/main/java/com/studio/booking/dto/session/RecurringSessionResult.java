package com.studio.booking.dto.session;

import java.time.LocalDate;
import java.util.List;

public record RecurringSessionResult(
        int createdCount,
        int skippedCount,
        List<SessionResponse> createdSessions,
        List<SkippedDateEntry> skippedDates
) {
    public record SkippedDateEntry(
            LocalDate date,
            String reason
    ) {
    }
}
