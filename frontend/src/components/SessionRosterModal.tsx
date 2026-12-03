import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  History,
  MapPin,
  Pencil,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { bookingsApi, membersApi, sessionsApi } from '../api/endpoints';
import { extractBlobErrorMessage, extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { BookingResponse, MemberResponse, SessionResponse } from '../types/api';
import { formatShortDate, formatTime, getDisciplineTone } from '../utils/formatters';
import { BookingHistoryDrawer } from './BookingHistoryDrawer';
import { DeleteSessionModal } from './DeleteSessionModal';
import { EditSessionModal } from './EditSessionModal';
import { MemberCombobox } from './MemberCombobox';
import { Modal } from './Modal';
import { BookingStatusBadge } from './StatusBadge';

interface SessionRosterModalProps {
  session: SessionResponse | null;
  onClose: () => void;
  onChanged: () => void;
  onSessionUpdated?: (updated: SessionResponse) => void;
}

export function SessionRosterModal({
  session,
  onClose,
  onChanged,
  onSessionUpdated,
}: SessionRosterModalProps) {
  const { isStaff } = useAuth();
  const toast = useToast();

  const [currentSession, setCurrentSession] = useState<SessionResponse | null>(session);
  const [bookings, setBookings] = useState<BookingResponse[]>([]);
  const [members, setMembers] = useState<MemberResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'amber'; text: string } | null>(null);

  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [bookingNote, setBookingNote] = useState('');
  const [includeExpired, setIncludeExpired] = useState(false);
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  const [cancellingBookingId, setCancellingBookingId] = useState<number | null>(null);
  const [cancelNote, setCancelNote] = useState('');
  const [actionBusyId, setActionBusyId] = useState<number | null>(null);
  const [exportingCsv, setExportingCsv] = useState(false);

  const [editTarget, setEditTarget] = useState<SessionResponse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SessionResponse | null>(null);

  const [historyTarget, setHistoryTarget] = useState<{ id: number; memberName: string } | null>(null);

  useEffect(() => {
    setCurrentSession(session);
  }, [session]);

  const loadRoster = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const [bookingRows, memberRows] = await Promise.all([
        sessionsApi.getBookings(session.id),
        isStaff ? membersApi.list() : Promise.resolve([]),
      ]);
      setBookings(bookingRows);
      setMembers(memberRows);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load session roster.'));
    } finally {
      setLoading(false);
    }
  }, [session, isStaff]);

  useEffect(() => {
    if (session) {
      setFeedback(null);
      setError(null);
      setSelectedMemberId('');
      setBookingNote('');
      setCancellingBookingId(null);
      setCancelNote('');
      loadRoster();
    }
  }, [session, loadRoster]);

  const bookedRows = useMemo(() => bookings.filter((b) => b.status === 'BOOKED'), [bookings]);
  const waitlistedRows = useMemo(
    () =>
      bookings
        .filter((b) => b.status === 'WAITLISTED')
        .sort((a, b) => (a.waitlistPosition ?? 999) - (b.waitlistPosition ?? 999)),
    [bookings]
  );
  const settledOrCancelledRows = useMemo(
    () =>
      bookings.filter(
        (b) => b.status === 'ATTENDED' || b.status === 'NO_SHOW' || b.status === 'CANCELLED'
      ),
    [bookings]
  );

  const activeMemberIdsInSession = useMemo(() => {
    const ids = new Set<number>();
    bookings.forEach((b) => {
      if (b.status === 'BOOKED' || b.status === 'WAITLISTED') {
        ids.add(b.member.id);
      }
    });
    return ids;
  }, [bookings]);

  const eligibleMembers = useMemo(() => {
    return members.filter((m) => {
      if (!includeExpired && m.membershipStatus === 'EXPIRED') return false;
      if (activeMemberIdsInSession.has(m.id)) return false;
      return true;
    });
  }, [members, includeExpired, activeMemberIdsInSession]);

  useEffect(() => {
    if (selectedMemberId && !eligibleMembers.some((m) => String(m.id) === selectedMemberId)) {
      setSelectedMemberId('');
    }
  }, [eligibleMembers, selectedMemberId]);

  const handleBookMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !selectedMemberId) return;
    setError(null);
    setFeedback(null);
    setBookingSubmitting(true);
    try {
      const created = await bookingsApi.create({
        sessionId: session.id,
        memberId: Number(selectedMemberId),
        note: bookingNote.trim() || undefined,
      });

      if (created.status === 'WAITLISTED') {
        setFeedback({
          tone: 'amber',
          text: `${created.member.name} was added to Waitlist #${created.waitlistPosition} (session is at full capacity).`,
        });
      } else {
        setFeedback({
          tone: 'success',
          text: `${created.member.name} is confirmed as Booked.`,
        });
      }
      setSelectedMemberId('');
      setBookingNote('');
      await loadRoster();
      onChanged();
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not complete booking.'));
    } finally {
      setBookingSubmitting(false);
    }
  };

  const handleConfirmCancel = async (bookingId: number) => {
    setError(null);
    setFeedback(null);
    setActionBusyId(bookingId);
    try {
      const prevWaitlistFirst = waitlistedRows[0];
      const cancelled = await bookingsApi.cancel(bookingId, cancelNote.trim() || undefined);
      setCancellingBookingId(null);
      setCancelNote('');

      await loadRoster();
      onChanged();

      if (cancelled.status === 'CANCELLED' && prevWaitlistFirst) {
        setFeedback({
          tone: 'success',
          text: `Cancelled ${cancelled.member.name}. ${prevWaitlistFirst.member.name} has been promoted from Waitlist #1 to Booked.`,
        });
      } else {
        setFeedback({
          tone: 'success',
          text: `Booking for ${cancelled.member.name} was cancelled.`,
        });
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to cancel booking.'));
    } finally {
      setActionBusyId(null);
    }
  };

  const handleAttendance = async (bookingId: number, status: 'ATTENDED' | 'NO_SHOW') => {
    setError(null);
    setFeedback(null);
    setActionBusyId(bookingId);
    try {
      const updated = await bookingsApi.markAttendance(bookingId, status);
      setFeedback({
        tone: 'success',
        text: `${updated.member.name} marked as ${status === 'ATTENDED' ? 'Attended' : 'No-Show'}.`,
      });
      await loadRoster();
      onChanged();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update attendance.'));
    } finally {
      setActionBusyId(null);
    }
  };

  const handleExportCsv = async () => {
    if (!currentSession) return;
    setError(null);
    setFeedback(null);
    setExportingCsv(true);
    try {
      const blob = await sessionsApi.exportAttendanceCsv(currentSession.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `session-${currentSession.id}-attendance.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setFeedback({
        tone: 'success',
        text: `Exported session-${currentSession.id}-attendance.csv.`,
      });
      toast.success(`Exported session-${currentSession.id}-attendance.csv.`);
    } catch (err) {
      const msg = await extractBlobErrorMessage(err, 'Failed to export attendance CSV.');
      setError(msg);
      toast.error(msg);
    } finally {
      setExportingCsv(false);
    }
  };

  if (!currentSession) return null;

  const liveBookedCount = bookings.length > 0 || !loading ? bookedRows.length : currentSession.bookedCount;
  const liveWaitlistCount =
    bookings.length > 0 || !loading ? waitlistedRows.length : currentSession.waitlistedCount;
  const settledCount = bookings.filter(
    (b) => b.status === 'ATTENDED' || b.status === 'NO_SHOW'
  ).length;

  const [sYear, sMonth, sDay] = currentSession.sessionDate.split('-').map(Number);
  const [sHour, sMinute] = currentSession.startTime.split(':').map(Number);
  const sessionStartDt = new Date(sYear, sMonth - 1, sDay, sHour, sMinute);
  const bookingCutoffDt = new Date(sessionStartDt.getTime() + 10 * 60 * 1000);
  const nowDt = new Date();
  const hasStarted = nowDt >= sessionStartDt;
  const isPastGraceWindow = nowDt > bookingCutoffDt;
  const isAttendanceDone = !loading && bookedRows.length === 0 && settledCount > 0;
  const isBookingClosed = isPastGraceWindow || isAttendanceDone;
  const occupiedSpots = liveBookedCount + settledCount;

  return (
    <>
      <Modal
        open={Boolean(currentSession)}
        onClose={onClose}
        title={currentSession.classTitle}
        subtitle={`${formatShortDate(currentSession.sessionDate)} · ${formatTime(currentSession.startTime)}–${formatTime(
          currentSession.endTime
        )} · ${currentSession.room}`}
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-5">
          {/* Session Meta Strip & Actions */}
          <div className="p-3.5 rounded-md bg-[#F5F2EB] dark:bg-[#141210] border border-[#E7E5E4] dark:border-[#292524] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#57534E] dark:text-[#A8A29E]">
                <span
                  className={`px-2 py-0.5 font-medium rounded border ${getDisciplineTone(
                    currentSession.discipline
                  )}`}
                >
                  {currentSession.discipline}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {currentSession.room}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {currentSession.durationMinutes} min
                </span>
                <span>
                  Lead:{' '}
                  <strong className="text-[#1C1917] dark:text-[#F5F5F4] font-medium">
                    {currentSession.primaryInstructor.name}
                  </strong>
                  {currentSession.coInstructors.length > 0 && (
                    <> + {currentSession.coInstructors.map((c) => c.name).join(', ')}</>
                  )}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs font-medium tabular-nums">
                <span
                  className={`px-2.5 py-1 rounded border ${
                    occupiedSpots >= currentSession.capacity
                      ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                  }`}
                >
                  {occupiedSpots} / {currentSession.capacity} {settledCount > 0 ? 'Filled' : 'Booked'}
                </span>
                {settledCount > 0 && (
                  <span className="px-2.5 py-1 rounded border bg-teal-50 text-teal-900 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800">
                    {settledCount} Settled
                  </span>
                )}
                {liveWaitlistCount > 0 && (
                  <span className="px-2.5 py-1 rounded border bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800">
                    {liveWaitlistCount} Waitlisted
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#E7E5E4] dark:border-[#292524]">
              <button
                type="button"
                disabled={exportingCsv}
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#1C1917] hover:bg-[#FAF9F6] dark:hover:bg-[#24201E] border border-[#E7E5E4] dark:border-[#292524] rounded-md cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-[#C2593F] dark:text-[#E07A5F]" />
                {exportingCsv ? 'Exporting CSV...' : 'Export Attendance CSV'}
              </button>

              {isStaff && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditTarget(currentSession)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#C2593F] dark:text-[#E07A5F] bg-[#FDF3F0] dark:bg-[#2E1A15] hover:bg-[#FAE7E1] dark:hover:bg-[#3A221C] rounded-md cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit Session
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(currentSession)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-800 rounded-md cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Session
                  </button>
                </div>
              )}
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
              {error}
            </div>
          )}

          {feedback && (
            <div
              className={`p-3.5 rounded-md border text-sm ${
                feedback.tone === 'amber'
                  ? 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/50 dark:border-amber-800 dark:text-amber-200'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Staff: Book Member Section */}
          {isStaff && (
            isBookingClosed ? (
              <div className="p-3.5 rounded-lg border border-[#E7E5E4] dark:border-[#292524] bg-[#F5F2EB] dark:bg-[#141210] flex items-center justify-between gap-3 text-xs text-[#57534E] dark:text-[#A8A29E]">
                <div>
                  <span className="font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                    Bookings closed
                  </span>{' '}
                  —{' '}
                  {isAttendanceDone
                    ? 'attendance settlement is complete for this session.'
                    : 'the 10-minute grace window after session start has ended.'}
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleBookMember}
                className="p-4 rounded-lg border border-[#E7E5E4] dark:border-[#292524] bg-white dark:bg-[#141210] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                    <UserPlus className="w-4 h-4 text-[#C2593F] dark:text-[#E07A5F]" />
                    <span>Book member into session</span>
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#57534E] dark:text-[#A8A29E] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeExpired}
                      onChange={(e) => setIncludeExpired(e.target.checked)}
                      className="rounded border-[#E7E5E4] dark:border-[#292524] text-[#C2593F] focus:ring-[#C2593F]"
                    />
                    Show expired members
                  </label>
                </div>

                {hasStarted && (
                  <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 rounded px-2.5 py-1.5">
                    Session has started — walk-in bookings remain open for 10 minutes after start time.
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-9">
                    <MemberCombobox
                      members={eligibleMembers}
                      selectedId={selectedMemberId}
                      onSelect={setSelectedMemberId}
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <button
                      type="submit"
                      disabled={bookingSubmitting || !selectedMemberId}
                      className="w-full py-2 px-3 text-sm font-medium text-white bg-[#C2593F] hover:bg-[#A84830] dark:bg-[#C2593F] dark:hover:bg-[#A84830] disabled:opacity-50 rounded-md transition-colors cursor-pointer"
                    >
                      {bookingSubmitting
                        ? 'Booking...'
                        : occupiedSpots >= currentSession.capacity
                        ? 'Add to waitlist'
                        : 'Book spot'}
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={bookingNote}
                  onChange={(e) => setBookingNote(e.target.value)}
                  placeholder="Optional note for audit trail (e.g., Front desk walk-in)"
                  className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-md text-[#1C1917] dark:text-[#F5F5F4] focus:outline-none focus:ring-2 focus:ring-[#C2593F]/20 focus:border-[#C2593F]"
                />
              </form>
            )
          )}

          {/* Roster Lists */}
          {loading ? (
            <div className="py-8 text-center text-sm text-[#57534E] dark:text-[#A8A29E]">
              Loading roster...
            </div>
          ) : (
            <div className="space-y-5">
              {/* Booked Roster */}
              <section>
                <h3 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4] mb-2 flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#C2593F] dark:text-[#E07A5F]" />
                  <span>Booked Roster ({bookedRows.length})</span>
                </h3>
                {bookedRows.length === 0 ? (
                  <p className="text-sm text-[#57534E] dark:text-[#A8A29E] p-4 rounded-md border border-dashed border-[#E7E5E4] dark:border-[#292524] text-center">
                    No active booked members yet.
                  </p>
                ) : (
                  <div className="border border-[#E7E5E4] dark:border-[#292524] rounded-md divide-y divide-[#E7E5E4] dark:divide-[#292524] bg-white dark:bg-[#141210]">
                    {bookedRows.map((booking) => (
                      <div key={booking.id} className="p-3.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4]">
                                {booking.member.name}
                              </span>
                              <BookingStatusBadge status={booking.status} />
                            </div>
                            <div className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                              {booking.member.email} · Expires {booking.member.membershipExpiryDate}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={actionBusyId === booking.id}
                              onClick={() => handleAttendance(booking.id, 'ATTENDED')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 border border-teal-200 dark:border-teal-800 rounded cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Attended
                            </button>
                            <button
                              type="button"
                              disabled={actionBusyId === booking.id}
                              onClick={() => handleAttendance(booking.id, 'NO_SHOW')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800 rounded cursor-pointer disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              No-Show
                            </button>
                            {isStaff && (
                              <button
                                type="button"
                                disabled={actionBusyId === booking.id}
                                onClick={() => {
                                  setCancellingBookingId(
                                    cancellingBookingId === booking.id ? null : booking.id
                                  );
                                  setCancelNote('');
                                }}
                                className="px-2.5 py-1 text-xs font-medium text-[#57534E] dark:text-[#A8A29E] hover:text-rose-800 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-[#E7E5E4] dark:border-[#292524] rounded cursor-pointer"
                              >
                                Cancel
                              </button>
                            )}
                            <button
                              type="button"
                              title="View booking audit history"
                              onClick={() =>
                                setHistoryTarget({ id: booking.id, memberName: booking.member.name })
                              }
                              className="p-1.5 text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] hover:bg-[#FAF9F6] dark:hover:bg-[#24201E] border border-[#E7E5E4] dark:border-[#292524] rounded cursor-pointer"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {cancellingBookingId === booking.id && (
                          <div className="pt-2 flex flex-col sm:flex-row gap-2 border-t border-[#E7E5E4] dark:border-[#292524]">
                            <input
                              type="text"
                              value={cancelNote}
                              onChange={(e) => setCancelNote(e.target.value)}
                              placeholder="Optional cancellation reason..."
                              className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded focus:outline-none focus:border-[#C2593F]"
                            />
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                disabled={actionBusyId === booking.id}
                                onClick={() => handleConfirmCancel(booking.id)}
                                className="px-3 py-1.5 text-xs font-medium text-white bg-rose-700 hover:bg-rose-800 rounded cursor-pointer"
                              >
                                {actionBusyId === booking.id ? 'Cancelling...' : 'Confirm cancel'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setCancellingBookingId(null)}
                                className="px-2.5 py-1.5 text-xs text-[#57534E] dark:text-[#A8A29E] border border-[#E7E5E4] dark:border-[#292524] rounded cursor-pointer"
                              >
                                Keep
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Waitlist Section */}
              <section>
                <h3 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4] mb-2">
                  Waitlist Queue ({waitlistedRows.length})
                </h3>
                {waitlistedRows.length === 0 ? (
                  <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                    No members currently on the waitlist.
                  </p>
                ) : (
                  <div className="border border-[#E7E5E4] dark:border-[#292524] rounded-md divide-y divide-[#E7E5E4] dark:divide-[#292524] bg-white dark:bg-[#141210]">
                    {waitlistedRows.map((booking) => (
                      <div key={booking.id} className="p-3.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4]">
                                {booking.member.name}
                              </span>
                              <BookingStatusBadge
                                status={booking.status}
                                waitlistPosition={booking.waitlistPosition}
                              />
                            </div>
                            <div className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                              {booking.member.email}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {isStaff && (
                              <button
                                type="button"
                                disabled={actionBusyId === booking.id}
                                onClick={() => {
                                  setCancellingBookingId(
                                    cancellingBookingId === booking.id ? null : booking.id
                                  );
                                  setCancelNote('');
                                }}
                                className="px-2.5 py-1 text-xs font-medium text-[#57534E] dark:text-[#A8A29E] hover:text-rose-800 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-[#E7E5E4] dark:border-[#292524] rounded cursor-pointer"
                              >
                                Remove
                              </button>
                            )}
                            <button
                              type="button"
                              title="View booking audit history"
                              onClick={() =>
                                setHistoryTarget({ id: booking.id, memberName: booking.member.name })
                              }
                              className="p-1.5 text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] hover:bg-[#FAF9F6] dark:hover:bg-[#24201E] border border-[#E7E5E4] dark:border-[#292524] rounded cursor-pointer"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {cancellingBookingId === booking.id && (
                          <div className="pt-2 flex flex-col sm:flex-row gap-2 border-t border-[#E7E5E4] dark:border-[#292524]">
                            <input
                              type="text"
                              value={cancelNote}
                              onChange={(e) => setCancelNote(e.target.value)}
                              placeholder="Optional removal note..."
                              className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded focus:outline-none focus:border-[#C2593F]"
                            />
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                disabled={actionBusyId === booking.id}
                                onClick={() => handleConfirmCancel(booking.id)}
                                className="px-3 py-1.5 text-xs font-medium text-white bg-rose-700 hover:bg-rose-800 rounded cursor-pointer"
                              >
                                Confirm remove
                              </button>
                              <button
                                type="button"
                                onClick={() => setCancellingBookingId(null)}
                                className="px-2.5 py-1.5 text-xs text-[#57534E] dark:text-[#A8A29E] border border-[#E7E5E4] dark:border-[#292524] rounded cursor-pointer"
                              >
                                Keep
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Settled & Cancelled Section */}
              {settledOrCancelledRows.length > 0 && (
                <section>
                  <h3 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4] mb-2">
                    Settled &amp; Cancelled ({settledOrCancelledRows.length})
                  </h3>
                  <div className="border border-[#E7E5E4] dark:border-[#292524] rounded-md divide-y divide-[#E7E5E4] dark:divide-[#292524] bg-[#F5F2EB] dark:bg-[#141210]">
                    {settledOrCancelledRows.map((booking) => (
                      <div
                        key={booking.id}
                        className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4]">
                              {booking.member.name}
                            </span>
                            <BookingStatusBadge status={booking.status} />
                          </div>
                          <div className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                            {booking.member.email}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {booking.status === 'NO_SHOW' && (
                            <button
                              type="button"
                              disabled={actionBusyId === booking.id}
                              onClick={() => handleAttendance(booking.id, 'ATTENDED')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 border border-teal-200 dark:border-teal-800 rounded cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Mark Attended
                            </button>
                          )}
                          {booking.status === 'ATTENDED' && (
                            <button
                              type="button"
                              disabled={actionBusyId === booking.id}
                              onClick={() => handleAttendance(booking.id, 'NO_SHOW')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800 rounded cursor-pointer disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              No-Show
                            </button>
                          )}
                          <button
                            type="button"
                            title="View booking audit history"
                            onClick={() =>
                              setHistoryTarget({ id: booking.id, memberName: booking.member.name })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded cursor-pointer"
                          >
                            <History className="w-3.5 h-3.5" />
                            History
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </Modal>

      <BookingHistoryDrawer
        bookingId={historyTarget?.id ?? null}
        memberName={historyTarget?.memberName}
        onClose={() => setHistoryTarget(null)}
      />

      <EditSessionModal
        session={editTarget}
        onClose={() => setEditTarget(null)}
        onUpdated={(updated) => {
          setCurrentSession(updated);
          onSessionUpdated?.(updated);
          onChanged();
          setFeedback({ tone: 'success', text: 'Session details updated.' });
        }}
      />

      <DeleteSessionModal
        session={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={() => {
          setDeleteTarget(null);
          onClose();
          onChanged();
        }}
      />
    </>
  );
}
