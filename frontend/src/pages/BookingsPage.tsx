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
import { BookingHistoryDrawer } from '../components/BookingHistoryDrawer';
import { BookingStatusBadge } from '../components/StatusBadge';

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
      <ArrowUp className="w-3.5 h-3.5 text-[#1B3B6F] dark:text-[#7BA8F5]" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-[#1B3B6F] dark:text-[#7BA8F5]" />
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
          <h1 className="text-2xl font-display font-bold text-[#141518] dark:text-[#F0F2F5] tracking-tight">
            All Bookings
          </h1>
          <p className="text-sm text-[#5E626A] dark:text-[#9CA3AF] mt-1">
            Search, filter, and audit reservations across every class and member.
          </p>
        </div>

        <button
          type="button"
          onClick={loadBookings}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-[#141518] dark:text-[#F0F2F5] bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] hover:bg-[#FAF9F7] dark:hover:bg-[#1E222A] rounded-md cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Search & Filters */}
      <section className="bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[#5E626A] dark:text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search member name, email, or class title..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#141518] dark:text-[#F0F2F5] focus:outline-none focus:ring-2 focus:ring-[#1B3B6F]/20 focus:border-[#1B3B6F]"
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
              className="w-full px-3 py-2 text-sm border border-[#E0DDD6] dark:border-[#262B34] rounded-md bg-white dark:bg-[#111419] text-[#141518] dark:text-[#F0F2F5] focus:outline-none focus:border-[#1B3B6F]"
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
              className="w-full px-3 py-2 text-sm border border-[#E0DDD6] dark:border-[#262B34] rounded-md bg-white dark:bg-[#111419] text-[#141518] dark:text-[#F0F2F5] focus:outline-none focus:border-[#1B3B6F]"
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
              className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF] hover:text-[#141518] dark:hover:text-[#F0F2F5] border border-[#E0DDD6] dark:border-[#262B34] rounded-md cursor-pointer"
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
      <div className="bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#5E626A] dark:text-[#9CA3AF]">
            Loading bookings...
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#141518] dark:text-[#F0F2F5]">
              No bookings match the current filters.
            </p>
            <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF] mt-1">
              Try adjusting your search query, status, or class filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E0DDD6] dark:border-[#262B34] bg-[#FAF9F7] dark:bg-[#111419] text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => handleSort('sessionDate')}
                      className="inline-flex items-center gap-1 font-medium hover:text-[#141518] dark:hover:text-[#F0F2F5] cursor-pointer"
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
                      className="inline-flex items-center gap-1 font-medium hover:text-[#141518] dark:hover:text-[#F0F2F5] cursor-pointer"
                    >
                      <span>Member</span>
                      {renderSortIcon('memberName')}
                    </button>
                  </th>
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => handleSort('status')}
                      className="inline-flex items-center gap-1 font-medium hover:text-[#141518] dark:hover:text-[#F0F2F5] cursor-pointer"
                    >
                      <span>Status</span>
                      {renderSortIcon('status')}
                    </button>
                  </th>
                  <th className="py-3 px-4">Booked At</th>
                  <th className="py-3 px-4 text-right">History</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0DDD6] dark:divide-[#262B34] text-sm">
                {rows.map((item) => (
                  <tr
                    key={item.bookingId}
                    className="hover:bg-[#FAF9F7]/70 dark:hover:bg-[#1B1F26]/70"
                  >
                    <td className="py-3.5 px-4 text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF] tabular-nums whitespace-nowrap">
                      #{item.bookingId}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                      <div className="font-medium text-[#141518] dark:text-[#F0F2F5]">
                        {formatShortDate(item.sessionDate)}
                      </div>
                      <div className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                        {formatTime(item.startTime)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#141518] dark:text-[#F0F2F5]">
                      {item.classTitle}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-[#141518] dark:text-[#F0F2F5]">
                        {item.memberName}
                      </div>
                      <div className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                        {item.memberEmail}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <BookingStatusBadge
                        status={item.status}
                        waitlistPosition={item.waitlistPosition}
                      />
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#5E626A] dark:text-[#9CA3AF] whitespace-nowrap tabular-nums">
                      {formatTimestamp(item.createdAt)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          setHistoryTarget({ id: item.bookingId, memberName: item.memberName })
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#1B3B6F] dark:text-[#7BA8F5] bg-[#EAEFF8] dark:bg-[#182438] hover:bg-[#dce5f4] dark:hover:bg-[#1F2F49] rounded-md cursor-pointer"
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
        <div className="px-4 py-3 border-t border-[#E0DDD6] dark:border-[#262B34] bg-[#FAF9F7] dark:bg-[#111419] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5E626A] dark:text-[#9CA3AF]">
          <div className="tabular-nums">
            Showing <strong className="text-[#141518] dark:text-[#F0F2F5]">{startIndex}</strong>–
            <strong className="text-[#141518] dark:text-[#F0F2F5]">{endIndex}</strong> of{' '}
            <strong className="text-[#141518] dark:text-[#F0F2F5]">{totalElements}</strong>{' '}
            booking{totalElements === 1 ? '' : 's'}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading || !pageData || pageData.first}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#141518] dark:text-[#F0F2F5] bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-md hover:bg-[#F5F4F0] dark:hover:bg-[#1E222A] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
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
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#141518] dark:text-[#F0F2F5] bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-md hover:bg-[#F5F4F0] dark:hover:bg-[#1E222A] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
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
