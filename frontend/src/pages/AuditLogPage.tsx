import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, RefreshCw, Search } from 'lucide-react';
import { bookingsApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import type { BookingHistoryResponse, BookingStatus } from '../types/api';
import { formatTimestamp } from '../utils/formatters';
import { BookingStatusBadge } from '../components/StatusBadge';

export function AuditLogPage() {
  const [entries, setEntries] = useState<BookingHistoryResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<BookingStatus | ''>('');

  const loadAuditLog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await bookingsApi.getAuditLog();
      setEntries(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load studio audit log.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAuditLog();
  }, [loadAuditLog]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (statusFilter && entry.newStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        String(entry.bookingId).includes(q) ||
        entry.changedByName.toLowerCase().includes(q) ||
        (entry.note ?? '').toLowerCase().includes(q)
      );
    });
  }, [entries, query, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#141518] dark:text-[#F0F2F5] tracking-tight">
            Studio Audit Log
          </h1>
          <p className="text-sm text-[#5E626A] dark:text-[#9CA3AF] mt-1">
            Immutable, append-only record of every booking creation, promotion, cancellation, and attendance settlement.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAuditLog}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-[#141518] dark:text-[#F0F2F5] bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] hover:bg-[#FAF9F7] dark:hover:bg-[#1E222A] rounded-md cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-lg p-4 flex flex-col sm:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-[#5E626A] dark:text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by booking ID, staff/instructor name, or note..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#141518] dark:text-[#F0F2F5] focus:outline-none focus:ring-2 focus:ring-[#1B3B6F]/20 focus:border-[#1B3B6F]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as BookingStatus | '')}
          className="px-3 py-2 text-sm border border-[#E0DDD6] dark:border-[#262B34] rounded-md bg-white dark:bg-[#111419] text-[#141518] dark:text-[#F0F2F5]"
        >
          <option value="">All target statuses</option>
          <option value="BOOKED">Booked</option>
          <option value="WAITLISTED">Waitlisted</option>
          <option value="ATTENDED">Attended</option>
          <option value="NO_SHOW">No-Show</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}

      <div className="bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#5E626A] dark:text-[#9CA3AF]">
            Loading audit events...
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#5E626A] dark:text-[#9CA3AF]">
            No audit log entries match the current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E0DDD6] dark:border-[#262B34] bg-[#FAF9F7] dark:bg-[#111419] text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Booking</th>
                  <th className="py-3 px-4">Transition</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0DDD6] dark:divide-[#262B34] text-sm">
                {filteredEntries.map((entry) => (
                  <tr
                    key={entry.id}
                    className="hover:bg-[#FAF9F7]/70 dark:hover:bg-[#1B1F26]/70"
                  >
                    <td className="py-3.5 px-4 text-xs text-[#5E626A] dark:text-[#9CA3AF] whitespace-nowrap tabular-nums">
                      {formatTimestamp(entry.createdAt)}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium text-[#141518] dark:text-[#F0F2F5] tabular-nums whitespace-nowrap">
                      #{entry.bookingId}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {!entry.oldStatus ? (
                          <>
                            <span className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                              Created
                            </span>
                            <ArrowRight className="w-3.5 h-3.5 text-[#5E626A] dark:text-[#9CA3AF]" />
                            <BookingStatusBadge status={entry.newStatus} />
                          </>
                        ) : entry.oldStatus === entry.newStatus ? (
                          <>
                            <span className="text-xs font-medium text-[#1B3B6F] dark:text-[#7BA8F5]">
                              Note
                            </span>
                            <BookingStatusBadge status={entry.newStatus} />
                          </>
                        ) : (
                          <>
                            <BookingStatusBadge status={entry.oldStatus} />
                            <ArrowRight className="w-3.5 h-3.5 text-[#5E626A] dark:text-[#9CA3AF]" />
                            <BookingStatusBadge status={entry.newStatus} />
                          </>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="text-xs font-medium text-[#141518] dark:text-[#F0F2F5]">
                        {entry.changedByName}
                      </div>
                      <div className="text-[11px] text-[#5E626A] dark:text-[#9CA3AF]">
                        {entry.changedByRole}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#141518] dark:text-[#F0F2F5] max-w-md">
                      {entry.note || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
