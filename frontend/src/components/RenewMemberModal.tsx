import React, { useEffect, useState } from 'react';
import { membersApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import type { MemberResponse } from '../types/api';
import { formatFullDate, getTodayIsoDate } from '../utils/formatters';
import { Modal } from './Modal';
import { MembershipStatusBadge } from './StatusBadge';

interface RenewMemberModalProps {
  member: MemberResponse | null;
  onClose: () => void;
  onRenewed: (updated: MemberResponse) => void;
}

export function RenewMemberModal({ member, onClose, onRenewed }: RenewMemberModalProps) {
  const toast = useToast();
  const [mode, setMode] = useState<'months' | 'date'>('months');
  const [monthsToAdd, setMonthsToAdd] = useState<number>(3);
  const [newExpiryDate, setNewExpiryDate] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (member) {
      setMode('months');
      setMonthsToAdd(3);
      setNewExpiryDate(getTodayIsoDate());
      setError(null);
    }
  }, [member]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!member) return;
    setError(null);
    setSubmitting(true);
    try {
      const payload = mode === 'months' ? { monthsToAdd } : { newExpiryDate };
      const updated = await membersApi.renew(member.id, payload);
      toast.success(`Renewed ${updated.name} through ${updated.membershipExpiryDate}.`);
      onRenewed(updated);
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to renew membership.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(member)}
      onClose={onClose}
      title="Renew membership"
      subtitle={member ? `${member.name} (${member.email})` : undefined}
    >
      {member && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="p-3.5 rounded-md bg-[#F5F2EB] dark:bg-[#141210] border border-[#E7E5E4] dark:border-[#292524] flex items-center justify-between gap-3">
            <div>
              <div className="text-xs text-[#57534E] dark:text-[#A8A29E]">Current expiry date</div>
              <div className="text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                {formatFullDate(member.membershipExpiryDate)}
              </div>
            </div>
            <MembershipStatusBadge status={member.membershipStatus} />
          </div>

          {error && (
            <div className="p-3 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
              {error}
            </div>
          )}

          <div className="flex gap-2 border-b border-[#E7E5E4] dark:border-[#292524] pb-3">
            <button
              type="button"
              onClick={() => setMode('months')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                mode === 'months'
                  ? 'bg-[#FDF3F0] dark:bg-[#2E1A15] text-[#C2593F] dark:text-[#E07A5F] border-[#C2593F] dark:border-[#D96F54]'
                  : 'bg-white dark:bg-[#141210] text-[#57534E] dark:text-[#A8A29E] border-[#E7E5E4] dark:border-[#292524] hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
              }`}
            >
              Add months
            </button>
            <button
              type="button"
              onClick={() => setMode('date')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                mode === 'date'
                  ? 'bg-[#FDF3F0] dark:bg-[#2E1A15] text-[#C2593F] dark:text-[#E07A5F] border-[#C2593F] dark:border-[#D96F54]'
                  : 'bg-white dark:bg-[#141210] text-[#57534E] dark:text-[#A8A29E] border-[#E7E5E4] dark:border-[#292524] hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
              }`}
            >
              Set specific date
            </button>
          </div>

          {mode === 'months' ? (
            <div>
              <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-2">
                Renewal duration
              </label>
              <div className="grid grid-cols-4 gap-2 mb-3">
                {[1, 3, 6, 12].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMonthsToAdd(m)}
                    className={`py-2 px-3 text-sm font-medium rounded-md border tabular-nums transition-colors cursor-pointer ${
                      monthsToAdd === m
                        ? 'bg-[#C2593F] text-white border-[#C2593F] dark:bg-[#C2593F] dark:border-[#C2593F]'
                        : 'bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#F5F5F4] border-[#E7E5E4] dark:border-[#292524] hover:bg-[#F5F2EB] dark:hover:bg-[#24201E]'
                    }`}
                  >
                    +{m} mo
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={1}
                max={120}
                value={monthsToAdd}
                onChange={(e) => setMonthsToAdd(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141210] border border-[#E7E5E4] dark:border-[#292524] rounded-md tabular-nums text-[#1C1917] dark:text-[#F5F5F4] focus:outline-none focus:ring-2 focus:ring-[#C2593F]/20 focus:border-[#C2593F]"
              />
              <p className="mt-1.5 text-xs text-[#57534E] dark:text-[#A8A29E]">
                Remaining days are preserved if renewed before expiry.
              </p>
            </div>
          ) : (
            <div>
              <label
                htmlFor="renew-date"
                className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1.5"
              >
                New expiry date
              </label>
              <input
                id="renew-date"
                type="date"
                required
                value={newExpiryDate}
                onChange={(e) => setNewExpiryDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141210] border border-[#E7E5E4] dark:border-[#292524] rounded-md tabular-nums text-[#1C1917] dark:text-[#F5F5F4] focus:outline-none focus:ring-2 focus:ring-[#C2593F]/20 focus:border-[#C2593F]"
              />
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] border border-[#E7E5E4] dark:border-[#292524] rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-[#C2593F] hover:bg-[#A84830] dark:bg-[#C2593F] dark:hover:bg-[#A84830] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {submitting ? 'Renewing...' : 'Confirm renewal'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
