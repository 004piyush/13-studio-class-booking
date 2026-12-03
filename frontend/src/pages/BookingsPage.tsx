import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  History,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
import { bookingsApi, classesApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import type {
  BookingPageItemDto,
  BookingStatus,
  SpringPage,
  StudioClassResponse,
} from '../types/api';
import { formatShortDate, formatTime, formatTimestamp } from '../utils/formatters';
import { FORM_INPUT_CLASS } from '../utils/styles';
import { BookingHistoryDrawer } from '../components/BookingHistoryDrawer';
import { BookingStatusBadge } from '../components/StatusBadge';
import { TableSkeleton } from '../components/TableSkeleton';

type SortField = 'createdAt' | 'sessionDate' | 'memberName' | 'status';
type SortDirection = 'asc' | 'desc';

const PAGE_SIZE = 15;

export function BookingsPage() {
  const [pageData, setPageData] = useState<SpringPage<BookingPageItemDto> | null>(null);
  const [classes, setClasses] = useState<StudioClassResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<BookingStatus | ''>('');
  const [classIdFilter, setClassIdFilter] = useState('');
  const [page, setPage] = useState(0);
  const [sortField, setSortField] = useState<SortField>('createdAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const [historyTarget, setHistoryTarget] = useState<{ id: number; memberName: string } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(0);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    classesApi
      .list(true)
      .then((list) => setClasses(list))
      .catch(() => {
        // Non-fatal
      });
  }, []);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await bookingsApi.list({
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        classId: classIdFilter ? Number(classIdFilter) : undefined,
        page,
        size: PAGE_SIZE,
        sort: `${sortField},${sortDirection}`,
      });
      setPageData(result);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load bookings.'));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, classIdFilter, page, sortField, sortDirection]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleSort = (field: SortField) => {
    setPage(0);
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'createdAt' ? 'desc' : 'asc');
    }
  };

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('');
    setClassIdFilter('');
    setSortField('createdAt');
    setSortDirection('desc');
    setPage(0);
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 opacity-50" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-[#C2593F] dark:text-[#E07A5F]" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-[#C2593F] dark:text-[#E07A5F]" />
    );
  };

  const rows = pageData?.content ?? [];
  const totalElements = pageData?.totalElements ?? 0;
  const totalPages = Math.max(1, pageData?.totalPages ?? 1);
  const startIndex = totalElements === 0 ? 0 : page * PAGE_SIZE + 1;
  const endIndex = Math.min(totalElements, (page + 1) * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#1C1917] dark:text-[#F5F5F4] tracking-tight">
            All Bookings
          </h1>
          <p className="text-sm text-[#57534E] dark:text-[#A8A29E] mt-1">
            Search, filter, and audit reservations across every class and member.
          </p>
        </div>

        <button
          type="button"
          onClick={loadBookings}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] hover:bg-[#F5F2EB] dark:hover:bg-[#24201E] rounded-md cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Search & Filters */}
      <section className="bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[#57534E] dark:text-[#A8A29E] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search member name, email, or class title..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#141210] border border-[#E7E5E4] dark:border-[#292524] rounded-md text-[#1C1917] dark:text-[#F5F5F4] focus:outline-none focus:ring-2 focus:ring-[#C2593F]/20 focus:border-[#C2593F]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as BookingStatus | '');
                setPage(0);
              }}
              className={FORM_INPUT_CLASS}
            >
              <option value="">All statuses</option>
              <option value="BOOKED">Booked</option>
              <option value="WAITLISTED">Waitlisted</option>
              <option value="ATTENDED">Attended</option>
              <option value="NO_SHOW">No-Show</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by class"
              value={classIdFilter}
              onChange={(e) => {
                setClassIdFilter(e.target.value);
                setPage(0);
              }}
              className={FORM_INPUT_CLASS}
            >
              <option value="">All classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                  {c.archived ? ' (Archived)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-1 flex items-center justify-end">
            <button
              type="button"
              onClick={resetFilters}
              title="Reset filters"
              className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] border border-[#E7E5E4] dark:border-[#292524] rounded-md cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="md:hidden">Reset</span>
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}

      {/* Bookings Table */}
      <div className="bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg overflow-hidden">
        {loading ? (
          <TableSkeleton columns={7} rows={8} />
        ) : rows.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4]">
              No bookings match the current filters.
            </p>
            <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-1">
              Try adjusting your search query, status, or class filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7E5E4] dark:border-[#292524] bg-[#F5F2EB] dark:bg-[#141210] text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => handleSort('sessionDate')}
                      className="inline-flex items-center gap-1 font-medium hover:text-[#1C1917] dark:hover:text-[#F5F5F4] cursor-pointer"
                    >
                      <span>Date</span>
                      {renderSortIcon('sessionDate')}
                    </button>
                  </th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => handleSort('memberName')}
                      className="inline-flex items-center gap-1 font-medium hover:text-[#1C1917] dark:hover:text-[#F5F5F4] cursor-pointer"
                    >
                      <span>Member</span>
                      {renderSortIcon('memberName')}
                    </button>
                  </th>
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => handleSort('status')}
                      className="inline-flex items-center gap-1 font-medium hover:text-[#1C1917] dark:hover:text-[#F5F5F4] cursor-pointer"
                    >
                      <span>Status</span>
                      {renderSortIcon('status')}
                    </button>
                  </th>
                  <th className="py-3 px-4">Booked At</th>
                  <th className="py-3 px-4 text-right">History</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E5E4] dark:divide-[#292524] text-sm">
                {rows.map((item) => (
                  <tr
                    key={item.bookingId}
                    className="hover:bg-[#F5F2EB]/70 dark:hover:bg-[#24201E]/70"
                  >
                    <td className="py-3.5 px-4 text-xs font-medium text-[#57534E] dark:text-[#A8A29E] tabular-nums whitespace-nowrap">
                      #{item.bookingId}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                      <div className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">
                        {formatShortDate(item.sessionDate)}
                      </div>
                      <div className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                        {formatTime(item.startTime)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#1C1917] dark:text-[#F5F5F4]">
                      {item.classTitle}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">
                        {item.memberName}
                      </div>
                      <div className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                        {item.memberEmail}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <BookingStatusBadge
                        status={item.status}
                        waitlistPosition={item.waitlistPosition}
                      />
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#57534E] dark:text-[#A8A29E] whitespace-nowrap tabular-nums">
                      {formatTimestamp(item.createdAt)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          setHistoryTarget({ id: item.bookingId, memberName: item.memberName })
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#C2593F] dark:text-[#E07A5F] bg-[#FDF3F0] dark:bg-[#2E1A15] hover:bg-[#FAE7E1] dark:hover:bg-[#3A221C] rounded-md cursor-pointer"
                      >
                        <History className="w-3.5 h-3.5" />
                        Timeline
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-[#E7E5E4] dark:border-[#292524] bg-[#F5F2EB] dark:bg-[#141210] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#57534E] dark:text-[#A8A29E]">
          <div className="tabular-nums">
            Showing <strong className="text-[#1C1917] dark:text-[#F5F5F4]">{startIndex}</strong>–
            <strong className="text-[#1C1917] dark:text-[#F5F5F4]">{endIndex}</strong> of{' '}
            <strong className="text-[#1C1917] dark:text-[#F5F5F4]">{totalElements}</strong>{' '}
            booking{totalElements === 1 ? '' : 's'}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading || !pageData || pageData.first}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-md hover:bg-[#FAF9F6] dark:hover:bg-[#24201E] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Previous
            </button>
            <span className="px-2 tabular-nums">
              Page {page + 1} of {totalPages}
            </span>
            <button
              type="button"
              disabled={loading || !pageData || pageData.last}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-md hover:bg-[#FAF9F6] dark:hover:bg-[#24201E] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <BookingHistoryDrawer
        bookingId={historyTarget?.id ?? null}
        memberName={historyTarget?.memberName}
        onClose={() => setHistoryTarget(null)}
      />
    </div>
  );
}
