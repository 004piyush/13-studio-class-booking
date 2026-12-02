import { useEffect, useState } from 'react';
import { ArrowRight, History, X } from 'lucide-react';
import { bookingsApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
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
  const [entries, setEntries] = useState<BookingHistoryResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!bookingId) return;
    let active = true;
    setLoading(true);
    setError(null);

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

  if (!bookingId) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-[#141518]/35 dark:bg-black/60"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white dark:bg-[#15181D] h-full border-l border-[#E0DDD6] dark:border-[#262B34] shadow-2xl flex flex-col">
        <div className="px-5 py-4 border-b border-[#E0DDD6] dark:border-[#262B34] flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#141518] dark:text-[#F0F2F5]">
              <History className="w-4 h-4 text-[#1B3B6F] dark:text-[#7BA8F5]" />
              <span>Booking Audit History</span>
            </div>
            <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF] mt-0.5 tabular-nums">
              Booking #{bookingId}
              {memberName ? ` · ${memberName}` : ''} (append-only trail)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close history drawer"
            className="p-1.5 rounded-md text-[#5E626A] dark:text-[#9CA3AF] hover:text-[#141518] dark:hover:text-[#F0F2F5] hover:bg-[#F5F4F0] dark:hover:bg-[#1E222A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="text-sm text-[#5E626A] dark:text-[#9CA3AF] py-8 text-center">
              Loading audit events...
            </div>
          ) : error ? (
            <div className="p-3.5 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
              {error}
            </div>
          ) : entries.length === 0 ? (
            <div className="text-sm text-[#5E626A] dark:text-[#9CA3AF] py-8 text-center">
              No history entries recorded for this booking.
            </div>
          ) : (
            <ol className="relative border-l border-[#E0DDD6] dark:border-[#262B34] ml-2.5 space-y-5">
              {entries.map((entry) => (
                <li key={entry.id} className="pl-5 relative">
                  <span className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#1B3B6F] dark:bg-[#4F83E3] ring-4 ring-white dark:ring-[#15181D]" />
                  <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                    {entry.oldStatus ? (
                      <>
                        <BookingStatusBadge status={entry.oldStatus} />
                        <ArrowRight className="w-3.5 h-3.5 text-[#5E626A] dark:text-[#9CA3AF]" />
                        <BookingStatusBadge status={entry.newStatus} />
                      </>
                    ) : (
                      <>
                        <span className="text-xs text-[#5E626A] dark:text-[#9CA3AF] font-medium">
                          Created as
                        </span>
                        <BookingStatusBadge status={entry.newStatus} />
                      </>
                    )}
                  </div>
                  {entry.note && (
                    <p className="text-sm text-[#141518] dark:text-[#F0F2F5] bg-[#FAF9F7] dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] rounded-md px-3 py-2 mb-1.5">
                      {entry.note}
                    </p>
                  )}
                  <div className="text-xs text-[#5E626A] dark:text-[#9CA3AF] flex items-center justify-between gap-2">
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
      </div>
    </div>
  );
}
