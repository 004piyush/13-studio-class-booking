import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  History,
  MapPin,
  Pencil,
  Search,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { bookingsApi, membersApi, sessionsApi } from '../api/endpoints';
import { extractBlobErrorMessage, extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { BookingResponse, MemberResponse, SessionResponse } from '../types/api';
import { formatShortDate, formatTime, getDisciplineTone } from '../utils/formatters';
import { BookingHistoryDrawer } from './BookingHistoryDrawer';
import { DeleteSessionModal } from './DeleteSessionModal';
import { EditSessionModal } from './EditSessionModal';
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

  const [currentSession, setCurrentSession] = useState<SessionResponse | null>(session);
  const [bookings, setBookings] = useState<BookingResponse[]>([]);
  const [members, setMembers] = useState<MemberResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'amber'; text: string } | null>(null);

  const [memberSearch, setMemberSearch] = useState('');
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
      setMemberSearch('');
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

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return members.filter((m) => {
      if (!includeExpired && m.membershipStatus === 'EXPIRED') return false;
      if (activeMemberIdsInSession.has(m.id)) return false;
      if (!q) return true;
      return m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q);
    });
  }, [members, memberSearch, includeExpired, activeMemberIdsInSession]);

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
    } catch (err) {
      setError(await extractBlobErrorMessage(err, 'Failed to export attendance CSV.'));
    } finally {
      setExportingCsv(false);
    }
  };

  if (!currentSession) return null;

  const liveBookedCount = bookings.length > 0 || !loading ? bookedRows.length : currentSession.bookedCount;
  const liveWaitlistCount =
    bookings.length > 0 || !loading ? waitlistedRows.length : currentSession.waitlistedCount;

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
          <div className="p-3.5 rounded-md bg-[#FAF9F7] dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#5E626A] dark:text-[#9CA3AF]">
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
                  <strong className="text-[#141518] dark:text-[#F0F2F5] font-medium">
                    {currentSession.primaryInstructor.name}
                  </strong>
                  {currentSession.coInstructors.length > 0 && (
                    <> + {currentSession.coInstructors.map((c) => c.name).join(', ')}</>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-2 text-xs font-medium tabular-nums">
                <span
                  className={`px-2.5 py-1 rounded border ${
                    liveBookedCount >= currentSession.capacity
                      ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                  }`}
                >
                  {liveBookedCount} / {currentSession.capacity} Booked
                </span>
                {liveWaitlistCount > 0 && (
                  <span className="px-2.5 py-1 rounded border bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800">
                    {liveWaitlistCount} Waitlisted
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#E0DDD6] dark:border-[#262B34]">
              <button
                type="button"
                disabled={exportingCsv}
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#141518] dark:text-[#F0F2F5] bg-white dark:bg-[#15181D] hover:bg-[#F5F4F0] dark:hover:bg-[#1E222A] border border-[#E0DDD6] dark:border-[#262B34] rounded-md cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-[#1B3B6F] dark:text-[#7BA8F5]" />
                {exportingCsv ? 'Exporting CSV...' : 'Export Attendance CSV'}
              </button>

              {isStaff && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditTarget(currentSession)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#1B3B6F] dark:text-[#7BA8F5] bg-[#EAEFF8] dark:bg-[#182438] hover:bg-[#dce5f4] dark:hover:bg-[#1F2F49] rounded-md cursor-pointer"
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
            <form
              onSubmit={handleBookMember}
              className="p-4 rounded-lg border border-[#E0DDD6] dark:border-[#262B34] bg-white dark:bg-[#111419] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#141518] dark:text-[#F0F2F5]">
                  <UserPlus className="w-4 h-4 text-[#1B3B6F] dark:text-[#7BA8F5]" />
                  <span>Book member into session</span>
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs text-[#5E626A] dark:text-[#9CA3AF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeExpired}
                    onChange={(e) => setIncludeExpired(e.target.checked)}
                    className="rounded border-[#E0DDD6] dark:border-[#262B34] text-[#1B3B6F] focus:ring-[#1B3B6F]"
                  />
                  Show expired members
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-4 relative">
                  <Search className="w-3.5 h-3.5 text-[#5E626A] dark:text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Filter members..."
                    className="w-full pl-8 pr-3 py-2 text-sm bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#141518] dark:text-[#F0F2F5] focus:outline-none focus:ring-2 focus:ring-[#1B3B6F]/20 focus:border-[#1B3B6F]"
                  />
                </div>

                <div className="sm:col-span-5">
                  <select
                    required
                    value={selectedMemberId}
                    onChange={(e) => setSelectedMemberId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E0DDD6] dark:border-[#262B34] rounded-md bg-white dark:bg-[#15181D] text-[#141518] dark:text-[#F0F2F5] focus:outline-none focus:ring-2 focus:ring-[#1B3B6F]/20 focus:border-[#1B3B6F]"
                  >
                    <option value="">
                      {filteredMembers.length === 0
                        ? 'No matching eligible members'
                        : 'Select a member...'}
                    </option>
                    {filteredMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} (
                        {m.membershipStatus === 'EXPIRED'
                          ? 'EXPIRED'
                          : `exp ${m.membershipExpiryDate}`}
                        )
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    disabled={bookingSubmitting || !selectedMemberId}
                    className="w-full py-2 px-3 text-sm font-medium text-white bg-[#1B3B6F] hover:bg-[#142D57] dark:bg-[#3B6FD4] dark:hover:bg-[#2E5DB8] disabled:opacity-50 rounded-md transition-colors cursor-pointer"
                  >
                    {bookingSubmitting
                      ? 'Booking...'
                      : liveBookedCount >= currentSession.capacity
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
                className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#141518] dark:text-[#F0F2F5] focus:outline-none focus:ring-2 focus:ring-[#1B3B6F]/20 focus:border-[#1B3B6F]"
              />
            </form>
          )}

          {/* Roster Lists */}
          {loading ? (
            <div className="py-8 text-center text-sm text-[#5E626A] dark:text-[#9CA3AF]">
              Loading roster...
            </div>
          ) : (
            <div className="space-y-5">
              {/* Booked Roster */}
              <section>
                <h3 className="text-sm font-semibold text-[#141518] dark:text-[#F0F2F5] mb-2 flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#1B3B6F] dark:text-[#7BA8F5]" />
                  <span>Booked Roster ({bookedRows.length})</span>
                </h3>
                {bookedRows.length === 0 ? (
                  <p className="text-sm text-[#5E626A] dark:text-[#9CA3AF] p-4 rounded-md border border-dashed border-[#E0DDD6] dark:border-[#262B34] text-center">
                    No active booked members yet.
                  </p>
                ) : (
                  <div className="border border-[#E0DDD6] dark:border-[#262B34] rounded-md divide-y divide-[#E0DDD6] dark:divide-[#262B34] bg-white dark:bg-[#111419]">
                    {bookedRows.map((booking) => (
                      <div key={booking.id} className="p-3.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-[#141518] dark:text-[#F0F2F5]">
                                {booking.member.name}
                              </span>
                              <BookingStatusBadge status={booking.status} />
                            </div>
                            <div className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">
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
                                className="px-2.5 py-1 text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF] hover:text-rose-800 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-[#E0DDD6] dark:border-[#262B34] rounded cursor-pointer"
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
                              className="p-1.5 text-[#5E626A] dark:text-[#9CA3AF] hover:text-[#141518] dark:hover:text-[#F0F2F5] hover:bg-[#F5F4F0] dark:hover:bg-[#1E222A] border border-[#E0DDD6] dark:border-[#262B34] rounded cursor-pointer"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {cancellingBookingId === booking.id && (
                          <div className="pt-2 flex flex-col sm:flex-row gap-2 border-t border-[#E0DDD6] dark:border-[#262B34]">
                            <input
                              type="text"
                              value={cancelNote}
                              onChange={(e) => setCancelNote(e.target.value)}
                              placeholder="Optional cancellation reason..."
                              className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded focus:outline-none focus:border-[#1B3B6F]"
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
                                className="px-2.5 py-1.5 text-xs text-[#5E626A] dark:text-[#9CA3AF] border border-[#E0DDD6] dark:border-[#262B34] rounded cursor-pointer"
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
                <h3 className="text-sm font-semibold text-[#141518] dark:text-[#F0F2F5] mb-2">
                  Waitlist Queue ({waitlistedRows.length})
                </h3>
                {waitlistedRows.length === 0 ? (
                  <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                    No members currently on the waitlist.
                  </p>
                ) : (
                  <div className="border border-[#E0DDD6] dark:border-[#262B34] rounded-md divide-y divide-[#E0DDD6] dark:divide-[#262B34] bg-white dark:bg-[#111419]">
                    {waitlistedRows.map((booking) => (
                      <div key={booking.id} className="p-3.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-[#141518] dark:text-[#F0F2F5]">
                                {booking.member.name}
                              </span>
                              <BookingStatusBadge
                                status={booking.status}
                                waitlistPosition={booking.waitlistPosition}
                              />
                            </div>
                            <div className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">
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
                                className="px-2.5 py-1 text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF] hover:text-rose-800 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-[#E0DDD6] dark:border-[#262B34] rounded cursor-pointer"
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
                              className="p-1.5 text-[#5E626A] dark:text-[#9CA3AF] hover:text-[#141518] dark:hover:text-[#F0F2F5] hover:bg-[#F5F4F0] dark:hover:bg-[#1E222A] border border-[#E0DDD6] dark:border-[#262B34] rounded cursor-pointer"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {cancellingBookingId === booking.id && (
                          <div className="pt-2 flex flex-col sm:flex-row gap-2 border-t border-[#E0DDD6] dark:border-[#262B34]">
                            <input
                              type="text"
                              value={cancelNote}
                              onChange={(e) => setCancelNote(e.target.value)}
                              placeholder="Optional removal note..."
                              className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded focus:outline-none focus:border-[#1B3B6F]"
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
                                className="px-2.5 py-1.5 text-xs text-[#5E626A] dark:text-[#9CA3AF] border border-[#E0DDD6] dark:border-[#262B34] rounded cursor-pointer"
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
                  <h3 className="text-sm font-semibold text-[#141518] dark:text-[#F0F2F5] mb-2">
                    Settled &amp; Cancelled ({settledOrCancelledRows.length})
                  </h3>
                  <div className="border border-[#E0DDD6] dark:border-[#262B34] rounded-md divide-y divide-[#E0DDD6] dark:divide-[#262B34] bg-[#FAF9F7] dark:bg-[#111419]">
                    {settledOrCancelledRows.map((booking) => (
                      <div
                        key={booking.id}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-[#141518] dark:text-[#F0F2F5]">
                              {booking.member.name}
                            </span>
                            <BookingStatusBadge status={booking.status} />
                          </div>
                          <div className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                            {booking.member.email}
                          </div>
                        </div>
                        <button
                          type="button"
                          title="View booking audit history"
                          onClick={() =>
                            setHistoryTarget({ id: booking.id, memberName: booking.member.name })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-[#5E626A] dark:text-[#9CA3AF] hover:text-[#141518] dark:hover:text-[#F0F2F5] bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded cursor-pointer"
                        >
                          <History className="w-3.5 h-3.5" />
                          History
                        </button>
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
