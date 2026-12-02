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
          <h1 className="text-2xl font-display font-bold text-[#141518] dark:text-[#F0F2F5] tracking-tight">
            Instructors Directory
          </h1>
          <p className="text-sm text-[#5E626A] dark:text-[#9CA3AF] mt-1">
            Review studio teaching staff, upcoming primary and co-taught assignments, and jump directly to their schedule.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-[#141518] dark:text-[#F0F2F5] bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] hover:bg-[#FAF9F7] dark:hover:bg-[#1E222A] rounded-md cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>

          {isStaff && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-white bg-[#1B3B6F] hover:bg-[#142D57] dark:bg-[#3B6FD4] dark:hover:bg-[#2E5DB8] rounded-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              New Instructor
            </button>
          )}
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-[#5E626A] dark:text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search instructors by name or email..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#141518] dark:text-[#F0F2F5] focus:outline-none focus:ring-2 focus:ring-[#1B3B6F]/20 focus:border-[#1B3B6F]"
          />
        </div>
        <div className="text-xs text-[#5E626A] dark:text-[#9CA3AF] tabular-nums shrink-0">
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
              className="h-56 bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-lg animate-pulse"
            />
          ))}
        </div>
      ) : filteredInstructors.length === 0 ? (
        <div className="bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-lg p-10 text-center">
          <p className="text-sm font-medium text-[#141518] dark:text-[#F0F2F5]">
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
                className="bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-lg p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-base font-display font-bold text-[#141518] dark:text-[#F0F2F5] truncate">
                        {inst.name}
                      </h2>
                      <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF] truncate">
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
                      <span className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">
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
                  <div className="grid grid-cols-3 gap-2 p-3 rounded-md bg-[#FAF9F7] dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] text-center tabular-nums">
                    <div>
                      <div className="text-base font-display font-bold text-[#141518] dark:text-[#F0F2F5]">
                        {inst.upcomingCount ?? 0}
                      </div>
                      <div className="text-[11px] text-[#5E626A] dark:text-[#9CA3AF]">Upcoming</div>
                    </div>
                    <div className="border-x border-[#E0DDD6] dark:border-[#262B34]">
                      <div className="text-base font-display font-bold text-[#141518] dark:text-[#F0F2F5]">
                        {inst.primaryCount ?? 0}
                      </div>
                      <div className="text-[11px] text-[#5E626A] dark:text-[#9CA3AF]">Primary</div>
                    </div>
                    <div>
                      <div className="text-base font-display font-bold text-[#141518] dark:text-[#F0F2F5]">
                        {inst.coTaughtCount ?? 0}
                      </div>
                      <div className="text-[11px] text-[#5E626A] dark:text-[#9CA3AF]">Co-taught</div>
                    </div>
                  </div>

                  {/* Next Session Preview */}
                  {nextSession && (
                    <div className="text-xs text-[#5E626A] dark:text-[#9CA3AF] space-y-0.5">
                      <div className="font-medium text-[#141518] dark:text-[#F0F2F5]">
                        Next: {nextSession.classTitle}
                      </div>
                      <div className="tabular-nums">
                        {formatShortDate(nextSession.sessionDate)}, {formatTime(nextSession.startTime)}{' '}
                        ({nextSession.room})
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#E0DDD6] dark:border-[#262B34]">
                  <button
                    type="button"
                    onClick={() => navigate(`/schedule?instructorId=${inst.id}`)}
                    className="w-full py-2 px-3 inline-flex items-center justify-center gap-2 text-xs font-medium text-[#1B3B6F] dark:text-[#7BA8F5] bg-[#EAEFF8] dark:bg-[#182438] hover:bg-[#dce5f4] dark:hover:bg-[#1F2F49] rounded-md transition-colors cursor-pointer"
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
              className="block text-sm font-medium text-[#141518] dark:text-[#F0F2F5] mb-1"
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
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#141518] dark:text-[#F0F2F5] focus:outline-none focus:ring-2 focus:ring-[#1B3B6F]/20 focus:border-[#1B3B6F]"
            />
          </div>

          <div>
            <label
              htmlFor="instructor-email"
              className="block text-sm font-medium text-[#141518] dark:text-[#F0F2F5] mb-1"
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
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#141518] dark:text-[#F0F2F5] focus:outline-none focus:ring-2 focus:ring-[#1B3B6F]/20 focus:border-[#1B3B6F]"
            />
          </div>

          <div>
            <label
              htmlFor="instructor-password"
              className="block text-sm font-medium text-[#141518] dark:text-[#F0F2F5] mb-1"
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
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#141518] dark:text-[#F0F2F5] focus:outline-none focus:ring-2 focus:ring-[#1B3B6F]/20 focus:border-[#1B3B6F]"
            />
            <p className="mt-1 text-xs text-[#5E626A] dark:text-[#9CA3AF]">
              Must be at least 6 characters. Stored securely with BCrypt hashing.
            </p>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#5E626A] dark:text-[#9CA3AF] hover:text-[#141518] dark:hover:text-[#F0F2F5] border border-[#E0DDD6] dark:border-[#262B34] rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-[#1B3B6F] hover:bg-[#142D57] dark:bg-[#3B6FD4] dark:hover:bg-[#2E5DB8] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {submitting ? 'Creating...' : 'Create Instructor'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
