import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, RefreshCw, Search, UserPlus } from 'lucide-react';
import { membersApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import type { MemberResponse, MembershipStatus } from '../types/api';
import { addDaysIso, formatFullDate, getTodayIsoDate } from '../utils/formatters';
import { FORM_INPUT_CLASS } from '../utils/styles';
import { Modal } from '../components/Modal';
import { RenewMemberModal } from '../components/RenewMemberModal';
import { MembershipStatusBadge } from '../components/StatusBadge';
import { TableSkeleton } from '../components/TableSkeleton';

export function MembersPage() {
  const [members, setMembers] = useState<MemberResponse[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<MembershipStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<MemberResponse | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [expiryDate, setExpiryDate] = useState(() => addDaysIso(getTodayIsoDate(), 90));
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [renewTarget, setRenewTarget] = useState<MemberResponse | null>(null);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await membersApi.list(search, statusFilter);
      setMembers(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load members directory.'));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadMembers();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadMembers]);

  const openAddModal = () => {
    setEditingMember(null);
    setName('');
    setEmail('');
    setPhone('');
    setExpiryDate(addDaysIso(getTodayIsoDate(), 90));
    setModalError(null);
    setModalOpen(true);
  };

  const openEditModal = (member: MemberResponse) => {
    setEditingMember(member);
    setName(member.name);
    setEmail(member.email);
    setPhone(member.phone ?? '');
    setExpiryDate(member.membershipExpiryDate);
    setModalError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        membershipExpiryDate: expiryDate,
      };
      if (editingMember) {
        await membersApi.update(editingMember.id, payload);
      } else {
        await membersApi.create(payload);
      }
      setModalOpen(false);
      await loadMembers();
    } catch (err) {
      setModalError(extractErrorMessage(err, 'Unable to save member.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#1C1917] dark:text-[#F5F5F4] tracking-tight">
            Members Directory
          </h1>
          <p className="text-sm text-[#57534E] dark:text-[#A8A29E] mt-1">
            Search studio members, monitor expiry windows, and process membership renewals.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-white bg-[#C2593F] hover:bg-[#A84830] dark:bg-[#C2593F] dark:hover:bg-[#A84830] rounded-md cursor-pointer self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          Add member
        </button>
      </div>

      {/* Search & Status Filters */}
      <div className="bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg p-4 flex flex-col sm:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-[#57534E] dark:text-[#A8A29E] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by member name or email..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#141210] border border-[#E7E5E4] dark:border-[#292524] rounded-md text-[#1C1917] dark:text-[#F5F5F4] focus:outline-none focus:ring-2 focus:ring-[#C2593F]/20 focus:border-[#C2593F]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { value: '', label: 'All' },
              { value: 'ACTIVE', label: 'Active' },
              { value: 'EXPIRING_SOON', label: 'Expiring soon' },
              { value: 'EXPIRED', label: 'Expired' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={`px-3 py-2 text-xs font-medium rounded-md border cursor-pointer ${
                statusFilter === opt.value
                  ? 'bg-[#C2593F] text-white border-[#C2593F] dark:bg-[#C2593F] dark:border-[#C2593F]'
                  : 'bg-white dark:bg-[#141210] text-[#57534E] dark:text-[#A8A29E] border-[#E7E5E4] dark:border-[#292524] hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}

      <div className="bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg overflow-hidden">
        {loading ? (
          <TableSkeleton columns={5} rows={6} />
        ) : members.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4]">
              No members match your criteria.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7E5E4] dark:border-[#292524] bg-[#F5F2EB] dark:bg-[#141210] text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">Membership Expiry</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E5E4] dark:divide-[#292524] text-sm">
                {members.map((m) => (
                  <tr
                    key={m.id}
                    className="hover:bg-[#F5F2EB]/70 dark:hover:bg-[#24201E]/70"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">{m.name}</div>
                      <div className="text-xs text-[#57534E] dark:text-[#A8A29E]">{m.email}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#57534E] dark:text-[#A8A29E] tabular-nums">
                      {m.phone || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                      <div>{formatFullDate(m.membershipExpiryDate)}</div>
                      {m.dismissedForExpiryDate === m.membershipExpiryDate && (
                        <div className="text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                          Alert dismissed for {m.dismissedForExpiryDate}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <MembershipStatusBadge status={m.membershipStatus} />
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setRenewTarget(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#C2593F] dark:text-[#E07A5F] bg-[#FDF3F0] dark:bg-[#2E1A15] hover:bg-[#FAE7E1] dark:hover:bg-[#3A221C] rounded-md cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Renew
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] bg-white dark:bg-[#141210] border border-[#E7E5E4] dark:border-[#292524] rounded-md cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Member Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingMember ? 'Edit member' : 'Add new member'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {modalError && (
            <div className="p-3 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
              {modalError}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
              Full name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={FORM_INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={FORM_INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
              Phone (optional)
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={FORM_INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
              Membership expiry date
            </label>
            <input
              type="date"
              required
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className={`${FORM_INPUT_CLASS} tabular-nums`}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#57534E] dark:text-[#A8A29E] border border-[#E7E5E4] dark:border-[#292524] rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-[#C2593F] hover:bg-[#A84830] dark:bg-[#C2593F] dark:hover:bg-[#A84830] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {submitting ? 'Saving...' : editingMember ? 'Save changes' : 'Create member'}
            </button>
          </div>
        </form>
      </Modal>

      <RenewMemberModal
        member={renewTarget}
        onClose={() => setRenewTarget(null)}
        onRenewed={() => loadMembers()}
      />
    </div>
  );
}
