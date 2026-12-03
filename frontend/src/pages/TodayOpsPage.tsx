import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
  RefreshCw,
  Users,
} from 'lucide-react';
import { dashboardApi, membersApi, sessionsApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { DashboardSummaryResponse, MemberResponse, SessionResponse } from '../types/api';
import {
  addDaysIso,
  daysUntilDate,
  formatShortDate,
  formatTime,
  getDisciplineTone,
  getTodayIsoDate,
} from '../utils/formatters';
import { DashboardAnalytics } from '../components/DashboardAnalytics';
import { RenewMemberModal } from '../components/RenewMemberModal';
import { SessionRosterModal } from '../components/SessionRosterModal';

export function TodayOpsPage() {
  const { user, isStaff } = useAuth();
  const toast = useToast();
  const todayIso = useMemo(() => getTodayIsoDate(), []);

  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [showAnalytics, setShowAnalytics] = useState(true);
  const [sessions, setSessions] = useState<SessionResponse[]>([]);
  const [expiringAlerts, setExpiringAlerts] = useState<MemberResponse[]>([]);
  const [dashboardSummary, setDashboardSummary] = useState<DashboardSummaryResponse | null>(null);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loadingAlerts, setLoadingAlerts] = useState(false);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dismissingId, setDismissingId] = useState<number | null>(null);

  const [activeSession, setActiveSession] = useState<SessionResponse | null>(null);
  const [renewMember, setRenewMember] = useState<MemberResponse | null>(null);

  const quickDates = useMemo(
    () =>
      [0, 1, 2, 3, 4, 5, 7].map((offset) => {
        const iso = addDaysIso(todayIso, offset);
        const label = offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : formatShortDate(iso);
        return { iso, label };
      }),
    [todayIso]
  );

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    setError(null);
    try {
      const data = await sessionsApi.list({ date: selectedDate });
      setSessions(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load sessions.'));
    } finally {
      setLoadingSessions(false);
    }
  }, [selectedDate]);

  const loadAlerts = useCallback(async () => {
    if (!isStaff) return;
    setLoadingAlerts(true);
    try {
      const alerts = await membersApi.getExpiringAlerts();
      setExpiringAlerts(alerts);
    } catch {
      // Non-fatal if alerts fail independently
    } finally {
      setLoadingAlerts(false);
    }
  }, [isStaff]);

  const loadSummary = useCallback(async () => {
    if (!isStaff) return;
    setLoadingSummary(true);
    try {
      const summary = await dashboardApi.getSummary();
      setDashboardSummary(summary);
    } catch {
      // Non-fatal if analytics fail independently
    } finally {
      setLoadingSummary(false);
    }
  }, [isStaff]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    loadAlerts();
    loadSummary();
  }, [loadAlerts, loadSummary]);

  const handleDismissAlert = async (memberId: number) => {
    setDismissingId(memberId);
    try {
      await membersApi.dismissExpiryAlert(memberId);
      setExpiringAlerts((prev) => prev.filter((m) => m.id !== memberId));
      toast.success('Expiry alert dismissed for this billing cycle.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to dismiss expiry alert.'));
    } finally {
      setDismissingId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Staff Operations & Analytics Overview */}
      {isStaff && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-display font-bold text-[#1C1917] dark:text-[#F5F5F4] tracking-tight">
                Studio Operations &amp; Analytics
              </h1>
              <p className="text-sm text-[#57534E] dark:text-[#A8A29E] mt-1">
                Live membership health, class attendance rates, and 8-week studio trends.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAnalytics((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-md text-[#1C1917] dark:text-[#F5F5F4] hover:bg-[#F5F2EB] dark:hover:bg-[#24201E] cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5 text-[#C2593F] dark:text-[#E07A5F]" />
                <span>{showAnalytics ? 'Collapse analytics' : 'Show analytics'}</span>
                {showAnalytics ? (
                  <ChevronUp className="w-3.5 h-3.5 text-[#57534E] dark:text-[#A8A29E]" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-[#57534E] dark:text-[#A8A29E]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  loadSummary();
                  loadAlerts();
                  loadSessions();
                }}
                title="Refresh dashboard"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-md text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] hover:bg-[#F5F2EB] dark:hover:bg-[#24201E] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </button>
            </div>
          </div>

          {showAnalytics ? (
            <DashboardAnalytics summary={dashboardSummary} loading={loadingSummary} />
          ) : (
            dashboardSummary && (
              <div className="bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#57534E] dark:text-[#A8A29E] tabular-nums">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                  <span>
                    <strong className="text-[#1C1917] dark:text-[#F5F5F4]">
                      {dashboardSummary.headline.activeMembersCount}
                    </strong>{' '}
                    active members
                  </span>
                  <span>
                    <strong className="text-[#1C1917] dark:text-[#F5F5F4]">
                      {dashboardSummary.headline.sessionsThisWeekCount}
                    </strong>{' '}
                    sessions this week
                  </span>
                  <span>
                    <strong className="text-[#1C1917] dark:text-[#F5F5F4]">
                      {dashboardSummary.headline.overallAttendanceRate.toFixed(1)}%
                    </strong>{' '}
                    attendance rate
                  </span>
                  <span>
                    <strong className="text-[#1C1917] dark:text-[#F5F5F4]">
                      {dashboardSummary.headline.activeWaitlistedCount}
                    </strong>{' '}
                    waitlisted
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAnalytics(true)}
                  className="font-medium text-[#C2593F] dark:text-[#E07A5F] hover:underline cursor-pointer"
                >
                  Expand charts
                </button>
              </div>
            )
          )}
        </div>
      )}

      {/* Today's Operations Section */}
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-display font-bold text-[#1C1917] dark:text-[#F5F5F4] tracking-tight">
              {isStaff ? "Today's Operations" : 'My Assigned Sessions'}
            </h2>
            <p className="text-sm text-[#57534E] dark:text-[#A8A29E] mt-1">
              {isStaff
                ? 'Manage live session rosters, waitlist promotions, attendance, and membership alerts.'
                : `Signed in as ${user?.name}. Showing sessions where you are primary or co-instructor.`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Calendar className="w-4 h-4 text-[#57534E] dark:text-[#A8A29E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value || todayIso)}
                className="pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-md text-[#1C1917] dark:text-[#F5F5F4] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#C2593F]/20 focus:border-[#C2593F]"
              />
            </div>
            {!isStaff && (
              <button
                type="button"
                onClick={loadSessions}
                title="Refresh"
                className="p-2 bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-md text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] hover:bg-[#F5F2EB] dark:hover:bg-[#24201E] cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

      {/* Quick Date Switcher Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {quickDates.map((d) => {
          const active = selectedDate === d.iso;
          return (
            <button
              key={d.iso}
              type="button"
              onClick={() => setSelectedDate(d.iso)}
              className={`shrink-0 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer tabular-nums ${
                active
                  ? 'bg-[#C2593F] text-white border-[#C2593F] dark:bg-[#C2593F] dark:border-[#C2593F]'
                  : 'bg-white dark:bg-[#1C1917] text-[#57534E] dark:text-[#A8A29E] border-[#E7E5E4] dark:border-[#292524] hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
              }`}
            >
              {d.label}
            </button>
          );
        })}
      </div>

      {/* Staff Only: Smart 7-Day Membership Expiry Banner */}
      {isStaff && !loadingAlerts && expiringAlerts.length > 0 && (
        <section className="bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/80 rounded-lg p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                  Memberships expiring within 7 days ({expiringAlerts.length})
                </h2>
                <span className="text-xs text-amber-800 dark:text-amber-300/90">
                  Dismissing hides the alert for the current expiry date until renewed.
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {expiringAlerts.map((member) => {
                  const daysLeft = daysUntilDate(member.membershipExpiryDate);
                  return (
                    <div
                      key={member.id}
                      className="bg-white dark:bg-[#1C1917] border border-amber-200 dark:border-amber-800/70 rounded-md px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] truncate">
                          {member.name}
                        </div>
                        <div className="text-xs text-[#57534E] dark:text-[#A8A29E] tabular-nums">
                          Expires {member.membershipExpiryDate} (
                          {daysLeft === 0 ? 'today' : `in ${daysLeft}d`})
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setRenewMember(member)}
                          className="px-2.5 py-1 text-xs font-medium text-white bg-[#C2593F] hover:bg-[#A84830] dark:bg-[#C2593F] dark:hover:bg-[#A84830] rounded cursor-pointer"
                        >
                          Quick renew
                        </button>
                        <button
                          type="button"
                          disabled={dismissingId === member.id}
                          onClick={() => handleDismissAlert(member.id)}
                          className="px-2.5 py-1 text-xs font-medium text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-200 dark:border-amber-800 rounded cursor-pointer disabled:opacity-50"
                        >
                          {dismissingId === member.id ? '...' : 'Dismiss'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {error && (
        <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}

      {/* Sessions Grid */}
      {loadingSessions ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-52 bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg p-5 animate-pulse"
            />
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <div className="bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg p-10 text-center">
          <p className="text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4]">
            No sessions scheduled for {formatShortDate(selectedDate)}.
          </p>
          <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-1">
            Use the date switcher above to inspect another day on the studio calendar.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {sessions.map((session) => {
            const pct =
              session.capacity > 0
                ? Math.min(100, Math.round((session.bookedCount / session.capacity) * 100))
                : 0;
            const isFull = session.bookedCount >= session.capacity;

            return (
              <article
                key={session.id}
                className="bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded border ${getDisciplineTone(
                        session.discipline
                      )}`}
                    >
                      {session.discipline}
                    </span>
                    <span className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E] tabular-nums inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {formatTime(session.startTime)} – {formatTime(session.endTime)}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-display font-bold text-[#1C1917] dark:text-[#F5F5F4] leading-snug">
                      {session.classTitle}
                    </h3>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#57534E] dark:text-[#A8A29E]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {session.room}
                      </span>
                      <span>
                        {session.primaryInstructor.name}
                        {session.coInstructors.length > 0 &&
                          ` + ${session.coInstructors.map((c) => c.name).join(', ')}`}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Live Capacity Bar */}
                <div className="space-y-3 pt-2 border-t border-[#E7E5E4] dark:border-[#292524]">
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5 tabular-nums">
                      <span className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">
                        {session.bookedCount} / {session.capacity} booked
                      </span>
                      {session.waitlistedCount > 0 ? (
                        <span className="font-medium text-amber-800 dark:text-amber-300">
                          {session.waitlistedCount} waitlisted
                        </span>
                      ) : isFull ? (
                        <span className="font-medium text-rose-700 dark:text-rose-400">Full</span>
                      ) : (
                        <span className="text-[#57534E] dark:text-[#A8A29E]">
                          {session.availableSpots} open
                        </span>
                      )}
                    </div>
                    <div className="w-full h-2 bg-[#E7E5E4] dark:bg-[#292524] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isFull
                            ? 'bg-amber-600 dark:bg-amber-500'
                            : 'bg-[#C2593F] dark:bg-[#D96F54]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveSession(session)}
                    className="w-full py-2 px-3 inline-flex items-center justify-center gap-2 text-xs font-medium text-[#C2593F] dark:text-[#E07A5F] bg-[#FDF3F0] dark:bg-[#2E1A15] hover:bg-[#FAE7E1] dark:hover:bg-[#3A221C] rounded-md transition-colors cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    Roster &amp; Attendance
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      </div>

      <SessionRosterModal
        session={activeSession}
        onClose={() => setActiveSession(null)}
        onChanged={() => {
          loadSessions();
          loadSummary();
        }}
        onSessionUpdated={(updated) => setActiveSession(updated)}
      />

      <RenewMemberModal
        member={renewMember}
        onClose={() => setRenewMember(null)}
        onRenewed={() => {
          loadAlerts();
          loadSummary();
        }}
      />
    </div>
  );
}
