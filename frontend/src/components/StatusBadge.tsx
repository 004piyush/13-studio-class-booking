import type { BookingStatus, MembershipStatus } from '../types/api';

const BOOKING_STYLES: Record<BookingStatus, { label: string; classes: string }> = {
  BOOKED: {
    label: 'Booked',
    classes:
      'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  WAITLISTED: {
    label: 'Waitlisted',
    classes:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
  ATTENDED: {
    label: 'Attended',
    classes:
      'bg-teal-50 text-teal-900 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800',
  },
  NO_SHOW: {
    label: 'No-Show',
    classes:
      'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  },
  CANCELLED: {
    label: 'Cancelled',
    classes:
      'bg-stone-100 text-stone-600 border-stone-200 dark:bg-stone-800/80 dark:text-stone-300 dark:border-stone-700',
  },
};

export function BookingStatusBadge({
  status,
  waitlistPosition,
}: {
  status: BookingStatus;
  waitlistPosition?: number | null;
}) {
  const style = BOOKING_STYLES[status];
  const text =
    status === 'WAITLISTED' && waitlistPosition != null
      ? `Waitlisted #${waitlistPosition}`
      : style.label;

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-md border tabular-nums ${style.classes}`}
    >
      {text}
    </span>
  );
}

const MEMBERSHIP_STYLES: Record<MembershipStatus, { label: string; classes: string }> = {
  ACTIVE: {
    label: 'Active',
    classes:
      'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  EXPIRING_SOON: {
    label: 'Expiring soon',
    classes:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
  EXPIRED: {
    label: 'Expired',
    classes:
      'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  },
};

export function MembershipStatusBadge({ status }: { status: MembershipStatus }) {
  const style = MEMBERSHIP_STYLES[status];
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-md border ${style.classes}`}
    >
      {style.label}
    </span>
  );
}
