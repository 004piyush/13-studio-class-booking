import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, Plus, RefreshCw, Search } from 'lucide-react';
import { sessionsApi, usersApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { InstructorSummaryDto, SessionResponse } from '../types/api';
import {
  formatShortDate,
  formatTime,
  getDisciplineTone,
  getTodayIsoDate,
} from '../utils/formatters';
import { Modal } from '../components/Modal';

function isSessionUpcoming(
  sessionDate: string,
  startTime: string,
  durationMinutes = 0
): boolean {
  if (!sessionDate || !startTime) return false;
  const dateParts = sessionDate.split('-').map(Number);
  const timeParts = startTime.split(':').map(Number);
  if (dateParts.length < 3 || timeParts.length < 2) return false;

  const [y, m, d] = dateParts;
  const [hh, mm] = timeParts;
  if ([y, m, d, hh, mm].some((n) => Number.isNaN(n))) return false;

  const end = new Date(y, m - 1, d, hh, mm + (durationMinutes || 0));
  return end > new Date();
}

function buildFallbackSummaries(
  instructors: InstructorSummaryDto[],
  sessions: SessionResponse[]
): InstructorSummaryDto[] {
  const upcoming = sessions
    .filter((s) => isSessionUpcoming(s.sessionDate, s.startTime, s.durationMinutes))
    .sort((a, b) => {
      const dateCmp = a.sessionDate.localeCompare(b.sessionDate);
      return dateCmp !== 0 ? dateCmp : a.startTime.localeCompare(b.startTime);
    });

  return instructors.map((inst) => {
    let primaryCount = 0;
    let coTaughtCount = 0;
    const disciplineSet = new Set<string>();
    let nextSession: InstructorSummaryDto['nextSession'] = null;

    for (const s of upcoming) {
      const isPrimary = s.primaryInstructor.id === inst.id;
      const isCo = s.coInstructors.some((c) => c.id === inst.id);
      if (!isPrimary && !isCo) continue;

      if (isPrimary) primaryCount += 1;
      if (isCo) coTaughtCount += 1;
      disciplineSet.add(s.discipline);

      if (!nextSession) {
        nextSession = {
          id: s.id,
          classTitle: s.classTitle,
          discipline: s.discipline,
          sessionDate: s.sessionDate,
          startTime: s.startTime,
          endTime: s.endTime,
          durationMinutes: s.durationMinutes,
          room: s.room,
          assignmentRole: isPrimary ? 'PRIMARY' : 'CO_INSTRUCTOR',
        };
      }
    }

    return {
      ...inst,
      fullName: inst.fullName || inst.name,
      upcomingCount: primaryCount + coTaughtCount,
      primaryCount,
      coTaughtCount,
      disciplines: Array.from(disciplineSet).sort(),
      nextSession,
    };
  });
}

export function InstructorsPage() {
  const navigate = useNavigate();
  const { isStaff } = useAuth();
  const todayIso = useMemo(() => getTodayIsoDate(), []);

  const [instructors, setInstructors] = useState<InstructorSummaryDto[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // Create Instructor Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await usersApi.getInstructors();
      const needsClientFallback = list.some((inst) => typeof inst.upcomingCount !== 'number');
      if (needsClientFallback) {
        const upcomingSessions = await sessionsApi.list({ from: todayIso });
        setInstructors(buildFallbackSummaries(list, upcomingSessions));
      } else {
        setInstructors(list);
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load instructors directory.'));
    } finally {
      setLoading(false);
    }
  }, [todayIso]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setFullName('');
    setEmail('');
    setPassword('');
    setModalError(null);
    setModalOpen(true);
  };

  const handleCreateInstructor = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSubmitting(true);
    try {
      const created = await usersApi.createInstructor({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      });
      setModalOpen(false);
      setBannerSuccess(
        `Instructor account created for ${created.fullName} (${created.email}).`
      );
      await loadData();
    } catch (err) {
      setModalError(extractErrorMessage(err, 'Unable to create instructor account.'));
    } finally {
      setSubmitting(false);
    }
  };

  const filteredInstructors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return instructors.filter((inst) => {
      if (!q) return true;
      return (
        inst.name.toLowerCase().includes(q) ||
        inst.email.toLowerCase().includes(q)
      );
    });
  }, [instructors, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#1C1917] dark:text-[#F5F5F4] tracking-tight">
            Instructors Directory
          </h1>
          <p className="text-sm text-[#57534E] dark:text-[#A8A29E] mt-1">
            Review studio teaching staff, upcoming primary and co-taught assignments, and jump directly to their schedule.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] hover:bg-[#F5F2EB] dark:hover:bg-[#24201E] rounded-md cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>

          {isStaff && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-white bg-[#C2593F] hover:bg-[#A84830] dark:bg-[#C2593F] dark:hover:bg-[#A84830] rounded-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              New Instructor
            </button>
          )}
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-[#57534E] dark:text-[#A8A29E] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search instructors by name or email..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#141210] border border-[#E7E5E4] dark:border-[#292524] rounded-md text-[#1C1917] dark:text-[#F5F5F4] focus:outline-none focus:ring-2 focus:ring-[#C2593F]/20 focus:border-[#C2593F]"
          />
        </div>
        <div className="text-xs text-[#57534E] dark:text-[#A8A29E] tabular-nums shrink-0">
          {filteredInstructors.length}{' '}
          {filteredInstructors.length === 1 ? 'instructor' : 'instructors'}
        </div>
      </div>

      {bannerSuccess && (
        <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-3">
          <span>{bannerSuccess}</span>
          <button
            type="button"
            onClick={() => setBannerSuccess(null)}
            className="text-xs font-medium underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-56 bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg animate-pulse"
            />
          ))}
        </div>
      ) : filteredInstructors.length === 0 ? (
        <div className="bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg p-10 text-center">
          <p className="text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4]">
            No instructors match your search.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredInstructors.map((inst) => {
            const nextSession =
              inst.nextSession &&
              isSessionUpcoming(
                inst.nextSession.sessionDate,
                inst.nextSession.startTime,
                inst.nextSession.durationMinutes
              )
                ? inst.nextSession
                : null;

            return (
              <article
                key={inst.id}
                className="bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-base font-display font-bold text-[#1C1917] dark:text-[#F5F5F4] truncate">
                        {inst.name}
                      </h2>
                      <p className="text-xs text-[#57534E] dark:text-[#A8A29E] truncate">
                        {inst.email}
                      </p>
                    </div>
                    <span className="shrink-0 px-2 py-0.5 text-[11px] font-medium rounded border bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
                      Instructor
                    </span>
                  </div>

                  {/* Disciplines / Specialties */}
                  <div className="flex flex-wrap gap-1.5">
                    {(inst.disciplines ?? []).length === 0 ? (
                      <span className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                        No upcoming sessions assigned
                      </span>
                    ) : (
                      (inst.disciplines ?? []).map((d) => (
                        <span
                          key={d}
                          className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border ${getDisciplineTone(
                            d
                          )}`}
                        >
                          {d}
                        </span>
                      ))
                    )}
                  </div>

                  {/* Upcoming Assignment Counts */}
                  <div className="grid grid-cols-3 gap-2 p-3 rounded-md bg-[#F5F2EB] dark:bg-[#141210] border border-[#E7E5E4] dark:border-[#292524] text-center tabular-nums">
                    <div>
                      <div className="text-base font-display font-bold text-[#1C1917] dark:text-[#F5F5F4]">
                        {inst.upcomingCount ?? 0}
                      </div>
                      <div className="text-[11px] text-[#57534E] dark:text-[#A8A29E]">Upcoming</div>
                    </div>
                    <div className="border-x border-[#E7E5E4] dark:border-[#292524]">
                      <div className="text-base font-display font-bold text-[#1C1917] dark:text-[#F5F5F4]">
                        {inst.primaryCount ?? 0}
                      </div>
                      <div className="text-[11px] text-[#57534E] dark:text-[#A8A29E]">Primary</div>
                    </div>
                    <div>
                      <div className="text-base font-display font-bold text-[#1C1917] dark:text-[#F5F5F4]">
                        {inst.coTaughtCount ?? 0}
                      </div>
                      <div className="text-[11px] text-[#57534E] dark:text-[#A8A29E]">Co-taught</div>
                    </div>
                  </div>

                  {/* Next Session Preview */}
                  {nextSession && (
                    <div className="text-xs text-[#57534E] dark:text-[#A8A29E] space-y-0.5">
                      <div className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">
                        Next: {nextSession.classTitle}
                      </div>
                      <div className="tabular-nums">
                        {formatShortDate(nextSession.sessionDate)}, {formatTime(nextSession.startTime)}{' '}
                        ({nextSession.room})
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#E7E5E4] dark:border-[#292524]">
                  <button
                    type="button"
                    onClick={() => navigate(`/schedule?instructorId=${inst.id}`)}
                    className="w-full py-2 px-3 inline-flex items-center justify-center gap-2 text-xs font-medium text-[#C2593F] dark:text-[#E07A5F] bg-[#FDF3F0] dark:bg-[#2E1A15] hover:bg-[#FAE7E1] dark:hover:bg-[#3A221C] rounded-md transition-colors cursor-pointer"
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                    View Schedule
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create Instructor Modal (STAFF only) */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New instructor account"
        subtitle="Creates an instructor login that can be assigned to classes and settle attendance."
      >
        <form onSubmit={handleCreateInstructor} className="space-y-4">
          {modalError && (
            <div className="p-3 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
              {modalError}
            </div>
          )}

          <div>
            <label
              htmlFor="instructor-full-name"
              className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1"
            >
              Full Name
            </label>
            <input
              id="instructor-full-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g., Maya Lin"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141210] border border-[#E7E5E4] dark:border-[#292524] rounded-md text-[#1C1917] dark:text-[#F5F5F4] focus:outline-none focus:ring-2 focus:ring-[#C2593F]/20 focus:border-[#C2593F]"
            />
          </div>

          <div>
            <label
              htmlFor="instructor-email"
              className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1"
            >
              Work Email
            </label>
            <input
              id="instructor-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="maya.instructor@studio.com"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141210] border border-[#E7E5E4] dark:border-[#292524] rounded-md text-[#1C1917] dark:text-[#F5F5F4] focus:outline-none focus:ring-2 focus:ring-[#C2593F]/20 focus:border-[#C2593F]"
            />
          </div>

          <div>
            <label
              htmlFor="instructor-password"
              className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1"
            >
              Temporary Password
            </label>
            <input
              id="instructor-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141210] border border-[#E7E5E4] dark:border-[#292524] rounded-md text-[#1C1917] dark:text-[#F5F5F4] focus:outline-none focus:ring-2 focus:ring-[#C2593F]/20 focus:border-[#C2593F]"
            />
            <p className="mt-1 text-xs text-[#57534E] dark:text-[#A8A29E]">
              Must be at least 6 characters. Stored securely with BCrypt hashing.
            </p>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] border border-[#E7E5E4] dark:border-[#292524] rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-[#C2593F] hover:bg-[#A84830] dark:bg-[#C2593F] dark:hover:bg-[#A84830] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {submitting ? 'Creating...' : 'Create Instructor'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
