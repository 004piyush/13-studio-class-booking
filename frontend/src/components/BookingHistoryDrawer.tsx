import React, { useEffect, useState } from 'react';
import { ArrowRight, History, MessageSquarePlus, X } from 'lucide-react';
import { bookingsApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { BookingHistoryResponse } from '../types/api';
import { formatTimestamp } from '../utils/formatters';
import { BookingStatusBadge } from './StatusBadge';

interface BookingHistoryDrawerProps {
  bookingId: number | null;
  memberName?: string;
  onClose: () => void;
}

export function BookingHistoryDrawer({
  bookingId,
  memberName,
  onClose,
}: BookingHistoryDrawerProps) {
  const { isStaff } = useAuth();
  const toast = useToast();
  const [entries, setEntries] = useState<BookingHistoryResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [noteInput, setNoteInput] = useState('');
  const [noteSubmitting, setNoteSubmitting] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);

  useEffect(() => {
    if (!bookingId) return;
    let active = true;
    setLoading(true);
    setError(null);
    setNoteInput('');
    setNoteError(null);

    bookingsApi
      .getHistory(bookingId)
      .then((data) => {
        if (active) setEntries(data);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Unable to load booking history.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [bookingId]);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingId || !noteInput.trim()) return;
    setNoteError(null);
    setNoteSubmitting(true);
    try {
      const created = await bookingsApi.addNote(bookingId, noteInput.trim());
      setEntries((prev) => [...prev, created]);
      setNoteInput('');
      toast.success('Staff note added to booking timeline.');
    } catch (err) {
      setNoteError(extractErrorMessage(err, 'Failed to add staff note.'));
    } finally {
      setNoteSubmitting(false);
    }
  };

  if (!bookingId) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-[#1C1917]/35 dark:bg-black/60"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white dark:bg-[#1C1917] h-full border-l border-[#E7E5E4] dark:border-[#292524] shadow-2xl flex flex-col">
        <div className="px-5 py-4 border-b border-[#E7E5E4] dark:border-[#292524] flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
              <History className="w-4 h-4 text-[#C2593F] dark:text-[#E07A5F]" />
              <span>Booking Audit History</span>
            </div>
            <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-0.5 tabular-nums">
              Booking #{bookingId}
              {memberName ? ` · ${memberName}` : ''} (append-only trail)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close history drawer"
            className="p-1.5 rounded-md text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] hover:bg-[#FAF9F6] dark:hover:bg-[#24201E] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="text-sm text-[#57534E] dark:text-[#A8A29E] py-8 text-center">
              Loading audit events...
            </div>
          ) : error ? (
            <div className="p-3.5 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
              {error}
            </div>
          ) : entries.length === 0 ? (
            <div className="text-sm text-[#57534E] dark:text-[#A8A29E] py-8 text-center">
              No history entries recorded for this booking.
            </div>
          ) : (
            <ol className="relative border-l border-[#E7E5E4] dark:border-[#292524] ml-2.5 space-y-5">
              {entries.map((entry) => (
                <li key={entry.id} className="pl-5 relative">
                  <span className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#C2593F] dark:bg-[#D96F54] ring-4 ring-white dark:ring-[#1C1917]" />
                  <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                    {!entry.oldStatus ? (
                      <>
                        <span className="text-xs text-[#57534E] dark:text-[#A8A29E] font-medium">
                          Created as
                        </span>
                        <BookingStatusBadge status={entry.newStatus} />
                      </>
                    ) : entry.oldStatus === entry.newStatus ? (
                      <>
                        <span className="text-xs text-[#C2593F] dark:text-[#E07A5F] font-medium">
                          Staff Note
                        </span>
                        <BookingStatusBadge status={entry.newStatus} />
                      </>
                    ) : (
                      <>
                        <BookingStatusBadge status={entry.oldStatus} />
                        <ArrowRight className="w-3.5 h-3.5 text-[#57534E] dark:text-[#A8A29E]" />
                        <BookingStatusBadge status={entry.newStatus} />
                      </>
                    )}
                  </div>
                  {entry.note && (
                    <p className="text-sm text-[#1C1917] dark:text-[#F5F5F4] bg-[#F5F2EB] dark:bg-[#141210] border border-[#E7E5E4] dark:border-[#292524] rounded-md px-3 py-2 mb-1.5">
                      {entry.note}
                    </p>
                  )}
                  <div className="text-xs text-[#57534E] dark:text-[#A8A29E] flex items-center justify-between gap-2">
                    <span>
                      {entry.changedByName} ({entry.changedByRole})
                    </span>
                    <span className="tabular-nums">{formatTimestamp(entry.createdAt)}</span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>

        {isStaff && (
          <form
            onSubmit={handleAddNote}
            className="p-4 border-t border-[#E7E5E4] dark:border-[#292524] bg-[#F5F2EB] dark:bg-[#141210] space-y-2.5"
          >
            <label
              htmlFor="staff-booking-note"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917] dark:text-[#F5F5F4]"
            >
              <MessageSquarePlus className="w-3.5 h-3.5 text-[#C2593F] dark:text-[#E07A5F]" />
              <span>Staff Note</span>
            </label>
            {noteError && (
              <div className="p-2 rounded bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200">
                {noteError}
              </div>
            )}
            <div className="flex gap-2">
              <input
                id="staff-booking-note"
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Append an immutable desk note..."
                className="flex-1 px-3 py-2 text-sm bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-md text-[#1C1917] dark:text-[#F5F5F4] focus:outline-none focus:ring-2 focus:ring-[#C2593F]/20 focus:border-[#C2593F]"
              />
              <button
                type="submit"
                disabled={noteSubmitting || !noteInput.trim()}
                className="px-3.5 py-2 text-xs font-medium text-white bg-[#C2593F] hover:bg-[#A84830] dark:bg-[#C2593F] dark:hover:bg-[#A84830] disabled:opacity-50 rounded-md cursor-pointer shrink-0"
              >
                {noteSubmitting ? 'Saving...' : 'Add Note'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
