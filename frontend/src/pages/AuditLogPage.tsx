import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, RefreshCw, Search } from 'lucide-react';
import { bookingsApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import type { BookingHistoryResponse, BookingStatus } from '../types/api';
import { formatTimestamp } from '../utils/formatters';
import { BookingStatusBadge } from '../components/StatusBadge';
import { TableSkeleton } from '../components/TableSkeleton';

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
          <h1 className="text-2xl font-display font-bold text-[#1C1917] dark:text-[#F5F5F4] tracking-tight">
            Studio Audit Log
          </h1>
          <p className="text-sm text-[#57534E] dark:text-[#A8A29E] mt-1">
            Immutable, append-only record of every booking creation, promotion, cancellation, and attendance settlement.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAuditLog}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] hover:bg-[#F5F2EB] dark:hover:bg-[#24201E] rounded-md cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg p-4 flex flex-col sm:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-[#57534E] dark:text-[#A8A29E] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by booking ID, staff/instructor name, or note..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#141210] border border-[#E7E5E4] dark:border-[#292524] rounded-md text-[#1C1917] dark:text-[#F5F5F4] focus:outline-none focus:ring-2 focus:ring-[#C2593F]/20 focus:border-[#C2593F]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as BookingStatus | '')}
          className="px-3 py-2 text-sm border border-[#E7E5E4] dark:border-[#292524] rounded-md bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#F5F5F4] focus:outline-none focus:ring-2 focus:ring-[#C2593F]/20 focus:border-[#C2593F]"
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

      <div className="bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg overflow-hidden">
        {loading ? (
          <TableSkeleton columns={5} rows={6} />
        ) : filteredEntries.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#57534E] dark:text-[#A8A29E]">
            No audit log entries match the current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7E5E4] dark:border-[#292524] bg-[#F5F2EB] dark:bg-[#141210] text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Booking</th>
                  <th className="py-3 px-4">Transition</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E5E4] dark:divide-[#292524] text-sm">
                {filteredEntries.map((entry) => (
                  <tr
                    key={entry.id}
                    className="hover:bg-[#F5F2EB]/70 dark:hover:bg-[#24201E]/70"
                  >
                    <td className="py-3.5 px-4 text-xs text-[#57534E] dark:text-[#A8A29E] whitespace-nowrap tabular-nums">
                      {formatTimestamp(entry.createdAt)}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium text-[#1C1917] dark:text-[#F5F5F4] tabular-nums whitespace-nowrap">
                      #{entry.bookingId}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {!entry.oldStatus ? (
                          <>
                            <span className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                              Created
                            </span>
                            <ArrowRight className="w-3.5 h-3.5 text-[#57534E] dark:text-[#A8A29E]" />
                            <BookingStatusBadge status={entry.newStatus} />
                          </>
                        ) : entry.oldStatus === entry.newStatus ? (
                          <>
                            <span className="text-xs font-medium text-[#C2593F] dark:text-[#E07A5F]">
                              Note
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
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="text-xs font-medium text-[#1C1917] dark:text-[#F5F5F4]">
                        {entry.changedByName}
                      </div>
                      <div className="text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                        {entry.changedByRole}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#1C1917] dark:text-[#F5F5F4] max-w-md">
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
