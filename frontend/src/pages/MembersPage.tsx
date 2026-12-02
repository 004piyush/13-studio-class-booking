import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, RefreshCw, Search, UserPlus } from 'lucide-react';
import { membersApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import type { MemberResponse, MembershipStatus } from '../types/api';
import { addDaysIso, formatFullDate, getTodayIsoDate } from '../utils/formatters';
import { Modal } from '../components/Modal';
import { RenewMemberModal } from '../components/RenewMemberModal';
import { MembershipStatusBadge } from '../components/StatusBadge';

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
          <h1 className="text-2xl font-display font-bold text-[#141518] dark:text-[#F0F2F5] tracking-tight">
            Members Directory
          </h1>
          <p className="text-sm text-[#5E626A] dark:text-[#9CA3AF] mt-1">
            Search studio members, monitor expiry windows, and process membership renewals.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-white bg-[#1B3B6F] hover:bg-[#142D57] dark:bg-[#3B6FD4] dark:hover:bg-[#2E5DB8] rounded-md cursor-pointer self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          Add member
        </button>
      </div>

      {/* Search & Status Filters */}
      <div className="bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-lg p-4 flex flex-col sm:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-[#5E626A] dark:text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by member name or email..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#141518] dark:text-[#F0F2F5] focus:outline-none focus:ring-2 focus:ring-[#1B3B6F]/20 focus:border-[#1B3B6F]"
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
                  ? 'bg-[#1B3B6F] text-white border-[#1B3B6F] dark:bg-[#3B6FD4] dark:border-[#3B6FD4]'
                  : 'bg-white dark:bg-[#111419] text-[#5E626A] dark:text-[#9CA3AF] border-[#E0DDD6] dark:border-[#262B34] hover:text-[#141518] dark:hover:text-[#F0F2F5]'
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

      <div className="bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#5E626A] dark:text-[#9CA3AF]">
            Loading members...
          </div>
        ) : members.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#141518] dark:text-[#F0F2F5]">
              No members match your criteria.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E0DDD6] dark:border-[#262B34] bg-[#FAF9F7] dark:bg-[#111419] text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">Membership Expiry</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0DDD6] dark:divide-[#262B34] text-sm">
                {members.map((m) => (
                  <tr
                    key={m.id}
                    className="hover:bg-[#FAF9F7]/70 dark:hover:bg-[#1B1F26]/70"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-[#141518] dark:text-[#F0F2F5]">{m.name}</div>
                      <div className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">{m.email}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#5E626A] dark:text-[#9CA3AF] tabular-nums">
                      {m.phone || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#141518] dark:text-[#F0F2F5] tabular-nums">
                      <div>{formatFullDate(m.membershipExpiryDate)}</div>
                      {m.dismissedForExpiryDate === m.membershipExpiryDate && (
                        <div className="text-[11px] text-[#5E626A] dark:text-[#9CA3AF]">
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
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1B3B6F] dark:text-[#7BA8F5] bg-[#EAEFF8] dark:bg-[#182438] hover:bg-[#dce5f4] dark:hover:bg-[#1F2F49] rounded-md cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Renew
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF] hover:text-[#141518] dark:hover:text-[#F0F2F5] bg-white dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] rounded-md cursor-pointer"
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
            <label className="block text-sm font-medium text-[#141518] dark:text-[#F0F2F5] mb-1">
              Full name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#141518] dark:text-[#F0F2F5]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#141518] dark:text-[#F0F2F5] mb-1">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#141518] dark:text-[#F0F2F5]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#141518] dark:text-[#F0F2F5] mb-1">
              Phone (optional)
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#141518] dark:text-[#F0F2F5]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#141518] dark:text-[#F0F2F5] mb-1">
              Membership expiry date
            </label>
            <input
              type="date"
              required
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#141518] dark:text-[#F0F2F5] tabular-nums"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#5E626A] dark:text-[#9CA3AF] border border-[#E0DDD6] dark:border-[#262B34] rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-[#1B3B6F] hover:bg-[#142D57] dark:bg-[#3B6FD4] dark:hover:bg-[#2E5DB8] disabled:opacity-60 rounded-md cursor-pointer"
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
