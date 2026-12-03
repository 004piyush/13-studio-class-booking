import { CalendarDays, CheckCircle2, Clock, TrendingUp, Users } from 'lucide-react';
import type { BookingStatus, DashboardSummaryResponse } from '../types/api';

interface DashboardAnalyticsProps {
  summary: DashboardSummaryResponse | null;
  loading: boolean;
}

const STATUS_META: Record<BookingStatus, { label: string; barClass: string }> = {
  BOOKED: {
    label: 'Booked',
    barClass: 'bg-[#C2593F] dark:bg-[#D96F54]',
  },
  ATTENDED: {
    label: 'Attended',
    barClass: 'bg-teal-600 dark:bg-teal-500',
  },
  NO_SHOW: {
    label: 'No-Show',
    barClass: 'bg-rose-600 dark:bg-rose-500',
  },
  CANCELLED: {
    label: 'Cancelled',
    barClass: 'bg-stone-400 dark:bg-stone-500',
  },
  WAITLISTED: {
    label: 'Waitlisted',
    barClass: 'bg-amber-500 dark:bg-amber-400',
  },
};

export function DashboardAnalytics({ summary, loading }: DashboardAnalyticsProps) {
  if (loading && !summary) {
    return (
      <section className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-24 bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg p-4 animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-56 bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg p-5 animate-pulse" />
          <div className="h-56 bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg p-5 animate-pulse" />
        </div>
      </section>
    );
  }

  if (!summary) return null;

  const { headline, byStatus, byClass, weeklyAttendance } = summary;
  const totalStatusCount = byStatus.reduce((acc, item) => acc + item.count, 0);
  const maxClassBookings = Math.max(1, ...byClass.map((item) => item.totalBookings));

  const kpiCards = [
    {
      label: 'Active Members',
      value: String(headline.activeMembersCount),
      subtitle: 'Valid memberships',
      icon: Users,
      accent: 'text-[#C2593F] dark:text-[#E07A5F]',
    },
    {
      label: 'Sessions This Week',
      value: String(headline.sessionsThisWeekCount),
      subtitle: 'Scheduled Mon–Sun',
      icon: CalendarDays,
      accent: 'text-[#C2593F] dark:text-[#E07A5F]',
    },
    {
      label: 'Attendance Rate',
      value: `${headline.overallAttendanceRate.toFixed(1)}%`,
      subtitle: 'Attended vs. settled',
      icon: CheckCircle2,
      accent: 'text-teal-700 dark:text-teal-400',
    },
    {
      label: 'Active Waitlist',
      value: String(headline.activeWaitlistedCount),
      subtitle: 'Members queued',
      icon: Clock,
      accent: 'text-amber-700 dark:text-amber-400',
    },
  ];

  return (
    <section className="space-y-4">
      {/* 1. Headline KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg p-4 flex items-start justify-between gap-3"
            >
              <div>
                <p className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                  {card.label}
                </p>
                <p className="mt-1.5 text-2xl font-display font-bold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                  {card.value}
                </p>
                <p className="mt-0.5 text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                  {card.subtitle}
                </p>
              </div>
              <div className="p-2 rounded-md bg-[#F5F2EB] dark:bg-[#141210] border border-[#E7E5E4] dark:border-[#292524]">
                <Icon className={`w-4 h-4 ${card.accent}`} />
              </div>
            </div>
          );
        })}
      </div>

      {/* 2. Bookings by Status & Performance by Class */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Bookings by Status */}
        <div className="bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                Bookings by Status
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                Distribution across all {totalStatusCount} recorded bookings
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {byStatus.map((item) => {
              const meta = STATUS_META[item.status];
              const pct = totalStatusCount > 0 ? Math.round((item.count / totalStatusCount) * 100) : 0;
              return (
                <div key={item.status} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">
                      {meta.label}
                    </span>
                    <span className="text-[#57534E] dark:text-[#A8A29E] tabular-nums">
                      <strong className="text-[#1C1917] dark:text-[#F5F5F4]">{item.count}</strong> ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#E7E5E4] dark:bg-[#292524] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${meta.barClass}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Performance by Class */}
        <div className="bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
              Performance by Class
            </h2>
            <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
              Booking volume and settled attendance rate per studio class
            </p>
          </div>

          {byClass.length === 0 ? (
            <p className="text-xs text-[#57534E] dark:text-[#A8A29E] py-6 text-center">
              No studio class booking data yet.
            </p>
          ) : (
            <div className="space-y-3">
              {byClass.map((item) => {
                const volumePct = Math.round((item.totalBookings / maxClassBookings) * 100);
                const settled = item.attendedCount + item.noShowCount;
                return (
                  <div key={item.classId} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#1C1917] dark:text-[#F5F5F4] truncate">
                        {item.classTitle}
                      </span>
                      <span className="shrink-0 text-[#57534E] dark:text-[#A8A29E] tabular-nums">
                        <strong className="text-[#1C1917] dark:text-[#F5F5F4]">
                          {item.totalBookings}
                        </strong>{' '}
                        bookings ·{' '}
                        {settled > 0 ? `${item.attendanceRate.toFixed(1)}% attended` : 'No settled yet'}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#E7E5E4] dark:bg-[#292524] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#C2593F] dark:bg-[#D96F54] transition-all"
                        style={{ width: `${volumePct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 3. 8-Week Attendance Trend Bar Chart */}
      <div className="bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#C2593F] dark:text-[#E07A5F]" />
            <div>
              <h2 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                8-Week Attendance Trend
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                Weekly attendance rate across the last 8 weeks (oldest to current week)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-[#57534E] dark:text-[#A8A29E]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#C2593F] dark:bg-[#D96F54]" />
              Attendance %
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#E7E5E4] dark:bg-[#292524] border border-[#E7E5E4] dark:border-[#292524]" />
              No settled sessions
            </span>
          </div>
        </div>

        <div className="grid grid-cols-8 gap-2 sm:gap-3 pt-2 items-end">
          {weeklyAttendance.map((week) => {
            const settled = week.attendedCount + week.noShowCount;
            const barHeightPct = settled > 0 ? Math.max(8, Math.round(week.attendanceRate)) : 0;
            return (
              <div
                key={week.weekStart}
                title={`Week of ${week.weekStart}: ${week.attendedCount} attended, ${week.noShowCount} no-show (${week.attendanceRate.toFixed(1)}%)`}
                className="flex flex-col items-center gap-1.5 min-w-0"
              >
                <span className="text-[11px] font-medium text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                  {settled > 0 ? `${Math.round(week.attendanceRate)}%` : '—'}
                </span>
                <div className="w-full max-w-[44px] h-28 bg-[#F5F2EB] dark:bg-[#141210] border border-[#E7E5E4] dark:border-[#292524] rounded-md flex items-end p-1 overflow-hidden">
                  {settled > 0 ? (
                    <div
                      className="w-full bg-[#C2593F] dark:bg-[#D96F54] rounded-sm transition-all"
                      style={{ height: `${barHeightPct}%` }}
                    />
                  ) : (
                    <div className="w-full h-1 bg-[#E7E5E4] dark:bg-[#292524] rounded-sm" />
                  )}
                </div>
                <div className="text-center">
                  <div className="text-[11px] font-medium text-[#57534E] dark:text-[#A8A29E] truncate tabular-nums">
                    {week.weekLabel}
                  </div>
                  <div className="text-[10px] text-[#57534E]/80 dark:text-[#A8A29E]/80 tabular-nums">
                    {settled > 0 ? `${week.attendedCount}/${settled}` : '0/0'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
