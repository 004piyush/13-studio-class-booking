import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { sessionsApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import type { SessionResponse } from '../types/api';
import { formatShortDate, formatTime } from '../utils/formatters';
import { Modal } from './Modal';

interface DeleteSessionModalProps {
  session: SessionResponse | null;
  onClose: () => void;
  onDeleted: () => void;
}

export function DeleteSessionModal({ session, onClose, onDeleted }: DeleteSessionModalProps) {
  const toast = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session) setError(null);
  }, [session]);

  if (!session) return null;

  const handleConfirmDelete = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await sessionsApi.delete(session.id);
      toast.success(`Deleted session: ${session.classTitle}.`);
      onDeleted();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete session.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(session)}
      onClose={onClose}
      title="Delete scheduled session"
      subtitle={`${session.classTitle} · ${formatShortDate(session.sessionDate)} · ${formatTime(session.startTime)}`}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 p-3.5 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-950 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">This action removes the session from the schedule.</p>
            <p>
              Any active booked or waitlisted reservations will be automatically cancelled with append-only
              audit history entries. Sessions with settled attendance (Attended / No-Show) cannot be deleted.
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 text-sm font-medium text-[#57534E] dark:text-[#A8A29E] border border-[#E7E5E4] dark:border-[#292524] rounded-md cursor-pointer"
          >
            Keep session
          </button>
          <button
            type="button"
            onClick={handleConfirmDelete}
            disabled={submitting}
            className="px-4 py-2 text-sm font-medium text-white bg-rose-700 hover:bg-rose-800 disabled:opacity-60 rounded-md cursor-pointer"
          >
            {submitting ? 'Deleting...' : 'Delete session'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
