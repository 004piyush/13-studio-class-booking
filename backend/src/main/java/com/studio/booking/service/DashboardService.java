package com.studio.booking.service;

import com.studio.booking.dto.dashboard.DashboardSummaryResponse;
import com.studio.booking.dto.dashboard.DashboardSummaryResponse.ClassPerformanceItem;
import com.studio.booking.dto.dashboard.DashboardSummaryResponse.HeadlineMetrics;
import com.studio.booking.dto.dashboard.DashboardSummaryResponse.StatusCountItem;
import com.studio.booking.dto.dashboard.DashboardSummaryResponse.WeeklyAttendanceItem;
import com.studio.booking.entity.BookingStatus;
import com.studio.booking.entity.StudioClass;
import com.studio.booking.repository.BookingRepository;
import com.studio.booking.repository.ClassSessionRepository;
import com.studio.booking.repository.MemberRepository;
import com.studio.booking.repository.StudioClassRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.TemporalAdjusters;
import java.util.*;

@Service
@Transactional(readOnly = true)
public class DashboardService {

    private static final List<BookingStatus> DISPLAY_STATUS_ORDER = List.of(
            BookingStatus.BOOKED,
            BookingStatus.ATTENDED,
            BookingStatus.NO_SHOW,
            BookingStatus.CANCELLED,
            BookingStatus.WAITLISTED
    );

    private static final DateTimeFormatter WEEK_LABEL_FORMATTER = DateTimeFormatter.ofPattern("MMM d", Locale.US);

    private final MemberRepository memberRepository;
    private final ClassSessionRepository classSessionRepository;
    private final BookingRepository bookingRepository;
    private final StudioClassRepository studioClassRepository;
    private final StudioClockService studioClockService;

    public DashboardService(
            MemberRepository memberRepository,
            ClassSessionRepository classSessionRepository,
            BookingRepository bookingRepository,
            StudioClassRepository studioClassRepository,
            StudioClockService studioClockService
    ) {
        this.memberRepository = memberRepository;
        this.classSessionRepository = classSessionRepository;
        this.bookingRepository = bookingRepository;
        this.studioClassRepository = studioClassRepository;
        this.studioClockService = studioClockService;
    }

    public DashboardSummaryResponse getSummary() {
        return getSummary(studioClockService.today());
    }

    public DashboardSummaryResponse getSummary(LocalDate referenceDate) {
        LocalDate currentWeekStart = referenceDate.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate currentWeekEnd = currentWeekStart.plusDays(6);

        long activeMembersCount = memberRepository.countByMembershipExpiryDateGreaterThanEqual(referenceDate);
        long sessionsThisWeekCount = classSessionRepository.countBySessionDateBetweenAndDeletedFalse(
                currentWeekStart,
                currentWeekEnd
        );

        Map<BookingStatus, Long> statusCountMap = new EnumMap<>(BookingStatus.class);
        for (Object[] row : bookingRepository.countBookingsByStatus()) {
            BookingStatus status = (BookingStatus) row[0];
            Long count = ((Number) row[1]).longValue();
            statusCountMap.put(status, count);
        }

        long attendedTotal = statusCountMap.getOrDefault(BookingStatus.ATTENDED, 0L);
        long noShowTotal = statusCountMap.getOrDefault(BookingStatus.NO_SHOW, 0L);
        long activeWaitlistedCount = statusCountMap.getOrDefault(BookingStatus.WAITLISTED, 0L);
        double overallAttendanceRate = computeAttendanceRate(attendedTotal, noShowTotal);

        HeadlineMetrics headline = new HeadlineMetrics(
                activeMembersCount,
                sessionsThisWeekCount,
                overallAttendanceRate,
                activeWaitlistedCount
        );

        List<StatusCountItem> byStatus = DISPLAY_STATUS_ORDER.stream()
                .map(status -> new StatusCountItem(status, statusCountMap.getOrDefault(status, 0L)))
                .toList();

        List<ClassPerformanceItem> byClass = buildByClassBreakdown();
        List<WeeklyAttendanceItem> weeklyAttendance = buildWeeklyAttendance(currentWeekStart);

        return new DashboardSummaryResponse(headline, byStatus, byClass, weeklyAttendance);
    }

    private List<ClassPerformanceItem> buildByClassBreakdown() {
        Map<Long, ClassAccumulator> classAccumulators = new LinkedHashMap<>();
        for (StudioClass studioClass : studioClassRepository.findAll()) {
            classAccumulators.put(
                    studioClass.getId(),
                    new ClassAccumulator(studioClass.getId(), studioClass.getTitle(), studioClass.isArchived())
            );
        }

        for (Object[] row : bookingRepository.countBookingsGroupedByClassAndStatus()) {
            Long classId = ((Number) row[0]).longValue();
            String classTitle = (String) row[1];
            BookingStatus status = (BookingStatus) row[2];
            long count = ((Number) row[3]).longValue();

            ClassAccumulator acc = classAccumulators.computeIfAbsent(
                    classId,
                    id -> new ClassAccumulator(id, classTitle, false)
            );
            acc.record(status, count);
        }

        return classAccumulators.values().stream()
                .filter(acc -> !acc.archived || acc.totalBookings > 0)
                .map(acc -> new ClassPerformanceItem(
                        acc.classId,
                        acc.classTitle,
                        acc.totalBookings,
                        acc.attendedCount,
                        acc.noShowCount,
                        computeAttendanceRate(acc.attendedCount, acc.noShowCount)
                ))
                .sorted(Comparator.comparingLong(ClassPerformanceItem::totalBookings).reversed()
                        .thenComparing(ClassPerformanceItem::classTitle, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    private List<WeeklyAttendanceItem> buildWeeklyAttendance(LocalDate currentWeekStart) {
        LocalDate oldestWeekStart = currentWeekStart.minusWeeks(7);
        LocalDate currentWeekEnd = currentWeekStart.plusDays(6);

        Map<LocalDate, long[]> weekBuckets = new LinkedHashMap<>();
        for (int offset = 7; offset >= 0; offset--) {
            LocalDate weekStart = currentWeekStart.minusWeeks(offset);
            weekBuckets.put(weekStart, new long[]{0L, 0L});
        }

        List<Object[]> rows = bookingRepository.countSettledBookingsBySessionDateBetween(
                oldestWeekStart,
                currentWeekEnd,
                List.of(BookingStatus.ATTENDED, BookingStatus.NO_SHOW)
        );

        for (Object[] row : rows) {
            LocalDate sessionDate = (LocalDate) row[0];
            BookingStatus status = (BookingStatus) row[1];
            long count = ((Number) row[2]).longValue();

            LocalDate bucketWeekStart = sessionDate.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            long[] counts = weekBuckets.get(bucketWeekStart);
            if (counts != null) {
                if (status == BookingStatus.ATTENDED) {
                    counts[0] += count;
                } else if (status == BookingStatus.NO_SHOW) {
                    counts[1] += count;
                }
            }
        }

        List<WeeklyAttendanceItem> items = new ArrayList<>(8);
        for (Map.Entry<LocalDate, long[]> entry : weekBuckets.entrySet()) {
            LocalDate weekStart = entry.getKey();
            long attended = entry.getValue()[0];
            long noShow = entry.getValue()[1];
            items.add(new WeeklyAttendanceItem(
                    weekStart.format(WEEK_LABEL_FORMATTER),
                    weekStart,
                    attended,
                    noShow,
                    computeAttendanceRate(attended, noShow)
            ));
        }
        return items;
    }

    private double computeAttendanceRate(long attended, long noShow) {
        long settled = attended + noShow;
        if (settled == 0) {
            return 0.0;
        }
        return Math.round((attended * 1000.0) / settled) / 10.0;
    }

    private static final class ClassAccumulator {
        private final Long classId;
        private final String classTitle;
        private final boolean archived;
        private long totalBookings;
        private long attendedCount;
        private long noShowCount;

        private ClassAccumulator(Long classId, String classTitle, boolean archived) {
            this.classId = classId;
            this.classTitle = classTitle;
            this.archived = archived;
        }

        private void record(BookingStatus status, long count) {
            this.totalBookings += count;
            if (status == BookingStatus.ATTENDED) {
                this.attendedCount += count;
            } else if (status == BookingStatus.NO_SHOW) {
                this.noShowCount += count;
            }
        }
    }
}
