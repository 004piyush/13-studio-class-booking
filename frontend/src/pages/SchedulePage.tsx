import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CalendarPlus,
  Filter,
  Pencil,
  Repeat,
  RotateCcw,
  Trash2,
  Users,
} from 'lucide-react';
import { classesApi, sessionsApi, usersApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type {
  DayOfWeek,
  RecurringSessionResult,
  SessionFilterParams,
  SessionResponse,
  StudioClassResponse,
  UserDto,
} from '../types/api';
import {
  addDaysIso,
  formatShortDate,
  formatTime,
  getDisciplineTone,
  getTodayIsoDate,
} from '../utils/formatters';
import { COMPACT_INPUT_CLASS, FORM_INPUT_CLASS } from '../utils/styles';
import { DeleteSessionModal } from '../components/DeleteSessionModal';
import { EditSessionModal } from '../components/EditSessionModal';
import { Modal } from '../components/Modal';
import { SessionRosterModal } from '../components/SessionRosterModal';
import { TableSkeleton } from '../components/TableSkeleton';

const DAYS_OF_WEEK: { value: DayOfWeek; short: string }[] = [
  { value: 'MONDAY', short: 'Mon' },
  { value: 'TUESDAY', short: 'Tue' },
  { value: 'WEDNESDAY', short: 'Wed' },
  { value: 'THURSDAY', short: 'Thu' },
  { value: 'FRIDAY', short: 'Fri' },
  { value: 'SATURDAY', short: 'Sat' },
  { value: 'SUNDAY', short: 'Sun' },
];

const INPUT_CLASS = FORM_INPUT_CLASS;

export function SchedulePage() {
  const { isStaff } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const todayIso = useMemo(() => getTodayIsoDate(), []);
  const tomorrowIso = useMemo(() => addDaysIso(todayIso, 1), [todayIso]);

  const [sessions, setSessions] = useState<SessionResponse[]>([]);
  const [classes, setClasses] = useState<StudioClassResponse[]>([]);
  const [instructors, setInstructors] = useState<UserDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [date, setDate] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [discipline, setDiscipline] = useState('');
  const [instructorId, setInstructorId] = useState(() => searchParams.get('instructorId') ?? '');
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  const [activeSession, setActiveSession] = useState<SessionResponse | null>(null);
  const [editingSession, setEditingSession] = useState<SessionResponse | null>(null);
  const [deletingSession, setDeletingSession] = useState<SessionResponse | null>(null);

  const [singleModalOpen, setSingleModalOpen] = useState(false);
  const [singleClassId, setSingleClassId] = useState('');
  const [singleDate, setSingleDate] = useState(todayIso);
  const [singleTime, setSingleTime] = useState('09:00');
  const [singleDuration, setSingleDuration] = useState('60');
  const [singleCapacity, setSingleCapacity] = useState('15');
  const [singleRoom, setSingleRoom] = useState('Studio A - Lotus Room');
  const [singlePrimaryId, setSinglePrimaryId] = useState('');
  const [singleCoIds, setSingleCoIds] = useState<number[]>([]);
  const [singleSubmitting, setSingleSubmitting] = useState(false);
  const [singleError, setSingleError] = useState<string | null>(null);

  const [recurringModalOpen, setRecurringModalOpen] = useState(false);
  const [recClassId, setRecClassId] = useState('');
  const [recStartDate, setRecStartDate] = useState(todayIso);
  const [recEndDate, setRecEndDate] = useState(() => addDaysIso(todayIso, 21));
  const [recDays, setRecDays] = useState<DayOfWeek[]>(['MONDAY', 'WEDNESDAY', 'FRIDAY']);
  const [recTime, setRecTime] = useState('09:00');
  const [recDuration, setRecDuration] = useState('60');
  const [recCapacity, setRecCapacity] = useState('15');
  const [recRoom, setRecRoom] = useState('Studio A - Lotus Room');
  const [recPrimaryId, setRecPrimaryId] = useState('');
  const [recCoIds, setRecCoIds] = useState<number[]>([]);
  const [recSkipDateInput, setRecSkipDateInput] = useState('');
  const [recSkipDates, setRecSkipDates] = useState<string[]>([]);
  const [recSubmitting, setRecSubmitting] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);
  const [recResult, setRecResult] = useState<RecurringSessionResult | null>(null);

  const disciplines = useMemo(() => {
    const set = new Set<string>();
    classes.forEach((c) => set.add(c.discipline));
    return Array.from(set).sort();
  }, [classes]);

  const groupedSessions = useMemo(() => {
    const groups: { date: string; label: string; items: SessionResponse[] }[] = [];
    for (const session of sessions) {
      let group = groups[groups.length - 1];
      if (!group || group.date !== session.sessionDate) {
        const prefix =
          session.sessionDate === todayIso
            ? 'Today · '
            : session.sessionDate === tomorrowIso
            ? 'Tomorrow · '
            : '';
        group = {
          date: session.sessionDate,
          label: `${prefix}${formatShortDate(session.sessionDate)}`,
          items: [],
        };
        groups.push(group);
      }
      group.items.push(session);
    }
    return groups;
  }, [sessions, todayIso, tomorrowIso]);

  const loadReferenceData = useCallback(async () => {
    try {
      const [classList, instructorList] = await Promise.all([
        classesApi.list(false),
        usersApi.getInstructors(),
      ]);
      setClasses(classList);
      setInstructors(instructorList);
    } catch {
      // Non-fatal
    }
  }, []);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: SessionFilterParams = {};
      if (date) params.date = date;
      if (from) params.from = from;
      if (to) params.to = to;
      if (discipline) params.discipline = discipline;
      if (instructorId) params.instructorId = Number(instructorId);
      if (onlyAvailable) params.onlyAvailable = true;

      const data = await sessionsApi.list(params);
      setSessions(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load studio schedule.'));
    } finally {
      setLoading(false);
    }
  }, [date, from, to, discipline, instructorId, onlyAvailable]);

  useEffect(() => {
    loadReferenceData();
  }, [loadReferenceData]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    const paramInstructor = searchParams.get('instructorId') ?? '';
    setInstructorId(paramInstructor);
  }, [searchParams]);

  const resetFilters = () => {
    setDate('');
    setFrom('');
    setTo('');
    setDiscipline('');
    setInstructorId('');
    setOnlyAvailable(false);
    if (searchParams.has('instructorId')) {
      setSearchParams({}, { replace: true });
    }
  };

  const openSingleModal = () => {
    const firstClass = classes[0];
    setSingleClassId(firstClass ? String(firstClass.id) : '');
    setSingleDuration(firstClass ? String(firstClass.defaultDurationMinutes) : '60');
    setSingleCapacity(firstClass ? String(firstClass.defaultCapacity) : '15');
    setSingleDate(todayIso);
    setSingleTime('09:00');
    setSingleRoom('Studio A - Lotus Room');
    setSinglePrimaryId(instructors[0] ? String(instructors[0].id) : '');
    setSingleCoIds([]);
    setSingleError(null);
    setSingleModalOpen(true);
  };

  const openRecurringModal = () => {
    const firstClass = classes[0];
    setRecClassId(firstClass ? String(firstClass.id) : '');
    setRecDuration(firstClass ? String(firstClass.defaultDurationMinutes) : '60');
    setRecCapacity(firstClass ? String(firstClass.defaultCapacity) : '15');
    setRecStartDate(todayIso);
    setRecEndDate(addDaysIso(todayIso, 21));
    setRecDays(['MONDAY', 'WEDNESDAY', 'FRIDAY']);
    setRecTime('09:00');
    setRecRoom('Studio A - Lotus Room');
    setRecPrimaryId(instructors[0] ? String(instructors[0].id) : '');
    setRecCoIds([]);
    setRecSkipDateInput('');
    setRecSkipDates([]);
    setRecError(null);
    setRecResult(null);
    setRecurringModalOpen(true);
  };

  const handleSingleClassChange = (idStr: string) => {
    setSingleClassId(idStr);
    const found = classes.find((c) => String(c.id) === idStr);
    if (found) {
      setSingleDuration(String(found.defaultDurationMinutes));
      setSingleCapacity(String(found.defaultCapacity));
    }
  };

  const handleRecClassChange = (idStr: string) => {
    setRecClassId(idStr);
    const found = classes.find((c) => String(c.id) === idStr);
    if (found) {
      setRecDuration(String(found.defaultDurationMinutes));
      setRecCapacity(String(found.defaultCapacity));
    }
  };

  const handleCreateSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSingleError(null);
    setSingleSubmitting(true);
    try {
      await sessionsApi.create({
        classId: Number(singleClassId),
        sessionDate: singleDate,
        startTime: singleTime,
        durationMinutes: Number(singleDuration) || undefined,
        capacity: Number(singleCapacity) || undefined,
        room: singleRoom.trim(),
        primaryInstructorId: Number(singlePrimaryId),
        coInstructorIds: singleCoIds.filter((id) => String(id) !== singlePrimaryId),
      });
      setSingleModalOpen(false);
      await loadSessions();
    } catch (err) {
      setSingleError(extractErrorMessage(err, 'Unable to schedule session.'));
    } finally {
      setSingleSubmitting(false);
    }
  };

  const handleCreateRecurring = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecError(null);
    setRecResult(null);
    if (recDays.length === 0) {
      setRecError('Select at least one day of the week.');
      return;
    }
    setRecSubmitting(true);
    try {
      const result = await sessionsApi.createRecurring({
        classId: Number(recClassId),
        startDate: recStartDate,
        endDate: recEndDate,
        daysOfWeek: recDays,
        startTime: recTime,
        durationMinutes: Number(recDuration) || undefined,
        capacity: Number(recCapacity) || undefined,
        room: recRoom.trim(),
        primaryInstructorId: Number(recPrimaryId),
        coInstructorIds: recCoIds.filter((id) => String(id) !== recPrimaryId),
        skipDates: recSkipDates,
      });
      setRecResult(result);
      await loadSessions();
    } catch (err) {
      setRecError(extractErrorMessage(err, 'Unable to generate recurring sessions.'));
    } finally {
      setRecSubmitting(false);
    }
  };

  const toggleDay = (day: DayOfWeek) => {
    setRecDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const addSkipDate = () => {
    if (!recSkipDateInput) return;
    if (!recSkipDates.includes(recSkipDateInput)) {
      setRecSkipDates((prev) => [...prev, recSkipDateInput].sort());
    }
    setRecSkipDateInput('');
  };

  const toggleCoInstructor = (
    id: number,
    setter: React.Dispatch<React.SetStateAction<number[]>>
  ) => {
    setter((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#1C1917] dark:text-[#F5F5F4] tracking-tight">
            Studio Schedule
          </h1>
          <p className="text-sm text-[#57534E] dark:text-[#A8A29E] mt-1">
            {isStaff
              ? 'Filter upcoming sessions, open rosters, or generate single and recurring classes.'
              : 'Browse your assigned sessions across dates and disciplines.'}
          </p>
        </div>

        {isStaff && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={openRecurringModal}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-[#C2593F] dark:text-[#E07A5F] bg-[#FDF3F0] dark:bg-[#2E1A15] hover:bg-[#FAE7E1] dark:hover:bg-[#3A221C] rounded-md transition-colors cursor-pointer"
            >
              <Repeat className="w-4 h-4" />
              Generate recurring
            </button>
            <button
              type="button"
              onClick={openSingleModal}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-white bg-[#C2593F] hover:bg-[#A84830] dark:bg-[#C2593F] dark:hover:bg-[#A84830] rounded-md transition-colors cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4" />
              New session
            </button>
          </div>
        )}
      </div>

      {/* Filter Bar */}
      <section className="bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
            <Filter className="w-3.5 h-3.5 text-[#C2593F] dark:text-[#E07A5F]" />
            <span>Schedule filters</span>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 text-xs text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-[#57534E] dark:text-[#A8A29E] mb-1">
              Exact date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (e.target.value) {
                  setFrom('');
                  setTo('');
                }
              }}
              className={`${COMPACT_INPUT_CLASS} tabular-nums`}
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#57534E] dark:text-[#A8A29E] mb-1">
              From date
            </label>
            <input
              type="date"
              value={from}
              disabled={Boolean(date)}
              onChange={(e) => setFrom(e.target.value)}
              className={`${COMPACT_INPUT_CLASS} tabular-nums disabled:bg-[#FAF9F6] dark:disabled:bg-[#0C0A09] disabled:opacity-60`}
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#57534E] dark:text-[#A8A29E] mb-1">
              To date
            </label>
            <input
              type="date"
              value={to}
              disabled={Boolean(date)}
              onChange={(e) => setTo(e.target.value)}
              className={`${COMPACT_INPUT_CLASS} tabular-nums disabled:bg-[#FAF9F6] dark:disabled:bg-[#0C0A09] disabled:opacity-60`}
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#57534E] dark:text-[#A8A29E] mb-1">
              Discipline
            </label>
            <select
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value)}
              className={COMPACT_INPUT_CLASS}
            >
              <option value="">All disciplines</option>
              {disciplines.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          {isStaff && (
            <div>
              <label className="block text-[11px] font-medium text-[#57534E] dark:text-[#A8A29E] mb-1">
                Instructor
              </label>
              <select
                value={instructorId}
                onChange={(e) => {
                  const next = e.target.value;
                  setInstructorId(next);
                  if (next) {
                    setSearchParams({ instructorId: next }, { replace: true });
                  } else if (searchParams.has('instructorId')) {
                    setSearchParams({}, { replace: true });
                  }
                }}
                className={COMPACT_INPUT_CLASS}
              >
                <option value="">All instructors</option>
                {instructors.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-end pb-1">
            <label className="inline-flex items-center gap-2 text-sm text-[#1C1917] dark:text-[#F5F5F4] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
                className="rounded border-[#E7E5E4] dark:border-[#292524] text-[#C2593F] focus:ring-[#C2593F]"
              />
              <span>Open spots only</span>
            </label>
          </div>
        </div>
      </section>

      {error && (
        <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}

      {/* Sessions Table */}
      <div className="bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg overflow-hidden">
        {loading ? (
          <TableSkeleton columns={6} rows={6} />
        ) : sessions.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4]">
              No sessions match these filters.
            </p>
            <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-1">
              Clear or adjust your filters to view other scheduled classes.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7E5E4] dark:border-[#292524] bg-[#F5F2EB] dark:bg-[#141210] text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                  <th className="py-3 px-4">Time</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Room</th>
                  <th className="py-3 px-4">Instructors</th>
                  <th className="py-3 px-4">Capacity</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E5E4] dark:divide-[#292524] text-sm">
                {groupedSessions.map((group) => (
                  <React.Fragment key={group.date}>
                    <tr className="bg-[#FAF9F6] dark:bg-[#141210]/80 border-b border-[#E7E5E4] dark:border-[#292524]">
                      <td
                        colSpan={6}
                        className="py-2 px-4 text-xs font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span>{group.label}</span>
                          <span className="text-[11px] font-normal text-[#57534E] dark:text-[#A8A29E]">
                            {group.items.length} session{group.items.length === 1 ? '' : 's'}
                          </span>
                        </div>
                      </td>
                    </tr>
                    {group.items.map((s) => {
                      const isFull = s.bookedCount >= s.capacity;
                      return (
                        <tr
                          key={s.id}
                          className="hover:bg-[#F5F2EB]/70 dark:hover:bg-[#24201E]/70"
                        >
                          <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                            <div className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">
                              {formatTime(s.startTime)} – {formatTime(s.endTime)}
                            </div>
                            <div className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                              {s.durationMinutes} min
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">
                              {s.classTitle}
                            </div>
                            <span
                              className={`mt-1 inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border ${getDisciplineTone(
                                s.discipline
                              )}`}
                            >
                              {s.discipline}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#57534E] dark:text-[#A8A29E] whitespace-nowrap">
                            {s.room}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#1C1917] dark:text-[#F5F5F4]">
                            <div>{s.primaryInstructor.name}</div>
                            {s.coInstructors.length > 0 && (
                              <div className="text-[#57534E] dark:text-[#A8A29E]">
                                + {s.coInstructors.map((c) => c.name).join(', ')}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded border ${
                                isFull
                                  ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                              }`}
                            >
                              {s.bookedCount} / {s.capacity}
                            </span>
                            {s.waitlistedCount > 0 && (
                              <span className="ml-1.5 inline-flex items-center px-2 py-0.5 text-xs font-medium rounded border bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800">
                                +{s.waitlistedCount} WL
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setActiveSession(s)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#C2593F] dark:text-[#E07A5F] bg-[#FDF3F0] dark:bg-[#2E1A15] hover:bg-[#FAE7E1] dark:hover:bg-[#3A221C] rounded-md cursor-pointer"
                              >
                                <Users className="w-3.5 h-3.5" />
                                Roster
                              </button>
                              {isStaff && (
                                <>
                                  <button
                                    type="button"
                                    title="Edit session"
                                    onClick={() => setEditingSession(s)}
                                    className="p-1.5 text-[#57534E] dark:text-[#A8A29E] hover:text-[#C2593F] dark:hover:text-[#E07A5F] hover:bg-[#F5F2EB] dark:hover:bg-[#24201E] border border-[#E7E5E4] dark:border-[#292524] rounded-md cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    title="Delete session"
                                    onClick={() => setDeletingSession(s)}
                                    className="p-1.5 text-[#57534E] dark:text-[#A8A29E] hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-[#E7E5E4] dark:border-[#292524] rounded-md cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New Single Session Modal */}
      <Modal
        open={singleModalOpen}
        onClose={() => setSingleModalOpen(false)}
        title="Schedule new session"
        subtitle="Room and instructor overlap checks are enforced automatically."
      >
        <form onSubmit={handleCreateSingle} className="space-y-4">
          {singleError && (
            <div className="p-3 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
              {singleError}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
              Studio class
            </label>
            <select
              required
              value={singleClassId}
              onChange={(e) => handleSingleClassChange(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">Select class...</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.discipline})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
                Date
              </label>
              <input
                type="date"
                required
                value={singleDate}
                onChange={(e) => setSingleDate(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
                Start time
              </label>
              <input
                type="time"
                required
                value={singleTime}
                onChange={(e) => setSingleTime(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
                Duration (min)
              </label>
              <input
                type="number"
                min={1}
                required
                value={singleDuration}
                onChange={(e) => setSingleDuration(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
                Capacity
              </label>
              <input
                type="number"
                min={1}
                required
                value={singleCapacity}
                onChange={(e) => setSingleCapacity(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
                Room
              </label>
              <input
                type="text"
                required
                value={singleRoom}
                onChange={(e) => setSingleRoom(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
              Primary instructor
            </label>
            <select
              required
              value={singlePrimaryId}
              onChange={(e) => setSinglePrimaryId(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">Select instructor...</option>
              {instructors.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </select>
          </div>

          {instructors.length > 1 && (
            <div>
              <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1.5">
                Co-instructors (optional)
              </label>
              <div className="flex flex-wrap gap-2">
                {instructors
                  .filter((i) => String(i.id) !== singlePrimaryId)
                  .map((i) => {
                    const checked = singleCoIds.includes(i.id);
                    return (
                      <button
                        key={i.id}
                        type="button"
                        onClick={() => toggleCoInstructor(i.id, setSingleCoIds)}
                        className={`px-2.5 py-1 text-xs rounded border cursor-pointer ${
                          checked
                            ? 'bg-[#FDF3F0] dark:bg-[#2E1A15] text-[#C2593F] dark:text-[#E07A5F] border-[#C2593F] dark:border-[#D96F54]'
                            : 'bg-white dark:bg-[#141210] text-[#57534E] dark:text-[#A8A29E] border-[#E7E5E4] dark:border-[#292524]'
                        }`}
                      >
                        {i.name}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setSingleModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#57534E] dark:text-[#A8A29E] border border-[#E7E5E4] dark:border-[#292524] rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={singleSubmitting}
              className="px-4 py-2 text-sm font-medium text-white bg-[#C2593F] hover:bg-[#A84830] dark:bg-[#C2593F] dark:hover:bg-[#A84830] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {singleSubmitting ? 'Scheduling...' : 'Create session'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Generate Recurring Sessions Modal */}
      <Modal
        open={recurringModalOpen}
        onClose={() => setRecurringModalOpen(false)}
        title="Generate recurring sessions"
        subtitle="Creates weekly sessions up to 12 weeks and skips holiday closures or conflicts."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreateRecurring} className="space-y-4">
          {recError && (
            <div className="p-3 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
              {recError}
            </div>
          )}

          {recResult && (
            <div className="p-4 rounded-lg bg-[#F5F2EB] dark:bg-[#141210] border border-[#E7E5E4] dark:border-[#292524] space-y-2.5">
              <div className="flex flex-wrap items-center gap-3 text-sm font-semibold">
                <span className="text-[#C2593F] dark:text-[#E07A5F]">
                  Created: {recResult.createdCount} session{recResult.createdCount === 1 ? '' : 's'}
                </span>
                <span className="text-amber-800 dark:text-amber-300">
                  Skipped: {recResult.skippedCount} date{recResult.skippedCount === 1 ? '' : 's'}
                </span>
              </div>
              {recResult.skippedDates.length > 0 && (
                <div className="space-y-1">
                  <div className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                    Skipped date details:
                  </div>
                  <ul className="max-h-32 overflow-y-auto divide-y divide-[#E7E5E4] dark:divide-[#292524] border border-[#E7E5E4] dark:border-[#292524] rounded-md bg-white dark:bg-[#1C1917] text-xs">
                    {recResult.skippedDates.map((entry) => (
                      <li
                        key={`${entry.date}-${entry.reason}`}
                        className="px-3 py-1.5 flex items-center justify-between gap-2"
                      >
                        <span className="font-medium text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                          {entry.date}
                        </span>
                        <span className="text-[#57534E] dark:text-[#A8A29E]">{entry.reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
                Studio class
              </label>
              <select
                required
                value={recClassId}
                onChange={(e) => handleRecClassChange(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">Select class...</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.discipline})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
                Room
              </label>
              <input
                type="text"
                required
                value={recRoom}
                onChange={(e) => setRecRoom(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
                Start date
              </label>
              <input
                type="date"
                required
                value={recStartDate}
                onChange={(e) => setRecStartDate(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
                End date
              </label>
              <input
                type="date"
                required
                value={recEndDate}
                onChange={(e) => setRecEndDate(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
                Start time
              </label>
              <input
                type="time"
                required
                value={recTime}
                onChange={(e) => setRecTime(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1.5">
              Days of week
            </label>
            <div className="flex flex-wrap gap-1.5">
              {DAYS_OF_WEEK.map((d) => {
                const selected = recDays.includes(d.value);
                return (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => toggleDay(d.value)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border cursor-pointer ${
                      selected
                        ? 'bg-[#C2593F] text-white border-[#C2593F] dark:bg-[#C2593F] dark:border-[#C2593F]'
                        : 'bg-white dark:bg-[#141210] text-[#57534E] dark:text-[#A8A29E] border-[#E7E5E4] dark:border-[#292524]'
                    }`}
                  >
                    {d.short}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
                Duration (min)
              </label>
              <input
                type="number"
                min={1}
                required
                value={recDuration}
                onChange={(e) => setRecDuration(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
                Capacity
              </label>
              <input
                type="number"
                min={1}
                required
                value={recCapacity}
                onChange={(e) => setRecCapacity(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
                Primary instructor
              </label>
              <select
                required
                value={recPrimaryId}
                onChange={(e) => setRecPrimaryId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">Select instructor...</option>
                {instructors.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {instructors.length > 1 && (
            <div>
              <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1.5">
                Co-instructors (optional)
              </label>
              <div className="flex flex-wrap gap-2">
                {instructors
                  .filter((i) => String(i.id) !== recPrimaryId)
                  .map((i) => {
                    const checked = recCoIds.includes(i.id);
                    return (
                      <button
                        key={i.id}
                        type="button"
                        onClick={() => toggleCoInstructor(i.id, setRecCoIds)}
                        className={`px-2.5 py-1 text-xs rounded border cursor-pointer ${
                          checked
                            ? 'bg-[#FDF3F0] dark:bg-[#2E1A15] text-[#C2593F] dark:text-[#E07A5F] border-[#C2593F] dark:border-[#D96F54]'
                            : 'bg-white dark:bg-[#141210] text-[#57534E] dark:text-[#A8A29E] border-[#E7E5E4] dark:border-[#292524]'
                        }`}
                      >
                        {i.name}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
              Holiday / closure skip dates (optional)
            </label>
            <div className="flex gap-2">
              <input
                type="date"
                value={recSkipDateInput}
                onChange={(e) => setRecSkipDateInput(e.target.value)}
                className="px-3 py-1.5 text-sm bg-white dark:bg-[#141210] border border-[#E7E5E4] dark:border-[#292524] rounded-md text-[#1C1917] dark:text-[#F5F5F4] tabular-nums"
              />
              <button
                type="button"
                onClick={addSkipDate}
                className="px-3 py-1.5 text-xs font-medium border border-[#E7E5E4] dark:border-[#292524] rounded-md hover:bg-[#F5F2EB] dark:hover:bg-[#24201E] cursor-pointer"
              >
                Add skip date
              </button>
            </div>
            {recSkipDates.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {recSkipDates.map((d) => (
                  <span
                    key={d}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 text-xs bg-[#FAF9F6] dark:bg-[#141210] border border-[#E7E5E4] dark:border-[#292524] rounded tabular-nums"
                  >
                    {d}
                    <button
                      type="button"
                      onClick={() => setRecSkipDates((prev) => prev.filter((x) => x !== d))}
                      className="text-[#57534E] dark:text-[#A8A29E] hover:text-rose-700 dark:hover:text-rose-400 cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setRecurringModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#57534E] dark:text-[#A8A29E] border border-[#E7E5E4] dark:border-[#292524] rounded-md cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={recSubmitting}
              className="px-4 py-2 text-sm font-medium text-white bg-[#C2593F] hover:bg-[#A84830] dark:bg-[#C2593F] dark:hover:bg-[#A84830] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {recSubmitting ? 'Generating...' : 'Generate sessions'}
            </button>
          </div>
        </form>
      </Modal>

      <SessionRosterModal
        session={activeSession}
        onClose={() => setActiveSession(null)}
        onChanged={loadSessions}
        onSessionUpdated={(updated) => setActiveSession(updated)}
      />

      <EditSessionModal
        session={editingSession}
        onClose={() => setEditingSession(null)}
        onUpdated={() => loadSessions()}
      />

      <DeleteSessionModal
        session={deletingSession}
        onClose={() => setDeletingSession(null)}
        onDeleted={() => loadSessions()}
      />
    </div>
  );
}
