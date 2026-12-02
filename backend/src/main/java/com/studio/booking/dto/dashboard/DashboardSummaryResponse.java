package com.studio.booking.dto.dashboard;

import java.util.List;

public record DashboardSummaryResponse(
        HeadlineMetrics headline,
        List<StatusCountItem> byStatus,
        List<ClassPerformanceItem> byClass,
        List<WeeklyAttendanceItem> weeklyAttendance
) {
    public record HeadlineMetrics(
            long activeMembersCount,
            long sessionsThisWeekCount,
            double overallAttendanceRate,
            long activeWaitlistedCount
    ) {
    }

    public record StatusCountItem(
            com.studio.booking.entity.BookingStatus status,
            long count
    ) {
    }

    public record ClassPerformanceItem(
            Long classId,
            String classTitle,
            long totalBookings,
            long attendedCount,
            long noShowCount,
            double attendanceRate
    ) {
    }

    public record WeeklyAttendanceItem(
            String weekLabel,
            java.time.LocalDate weekStart,
            long attendedCount,
            long noShowCount,
            double attendanceRate
    ) {
    }
}
