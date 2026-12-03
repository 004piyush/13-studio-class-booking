import React, { useEffect, useState } from 'react';
import { sessionsApi, usersApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import type { SessionResponse, UserDto } from '../types/api';
import { FORM_INPUT_CLASS } from '../utils/styles';
import { Modal } from './Modal';

interface EditSessionModalProps {
  session: SessionResponse | null;
  onClose: () => void;
  onUpdated: (updated: SessionResponse) => void;
}

const INPUT_CLASS = FORM_INPUT_CLASS;

export function EditSessionModal({ session, onClose, onUpdated }: EditSessionModalProps) {
  const toast = useToast();
  const [instructors, setInstructors] = useState<UserDto[]>([]);
  const [sessionDate, setSessionDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('');
  const [capacity, setCapacity] = useState('');
  const [room, setRoom] = useState('');
  const [primaryInstructorId, setPrimaryInstructorId] = useState('');
  const [coInstructorIds, setCoInstructorIds] = useState<number[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    setSessionDate(session.sessionDate);
    setStartTime(session.startTime.slice(0, 5));
    setDurationMinutes(String(session.durationMinutes));
    setCapacity(String(session.capacity));
    setRoom(session.room);
    setPrimaryInstructorId(String(session.primaryInstructor.id));
    setCoInstructorIds(session.coInstructors.map((c) => c.id));
    setError(null);

    usersApi
      .getInstructors()
      .then((list) => setInstructors(list))
      .catch(() => {
        // Fallback to instructors already visible on the session if lookup fails
        setInstructors([session.primaryInstructor, ...session.coInstructors]);
      });
  }, [session]);

  if (!session) return null;

  const handlePrimaryChange = (nextId: string) => {
    setPrimaryInstructorId(nextId);
    setCoInstructorIds((prev) => prev.filter((id) => String(id) !== nextId));
  };

  const toggleCoInstructor = (id: number) => {
    setCoInstructorIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const updated = await sessionsApi.update(session.id, {
        sessionDate,
        startTime,
        durationMinutes: Number(durationMinutes),
        capacity: Number(capacity),
        room: room.trim(),
        primaryInstructorId: Number(primaryInstructorId),
        coInstructorIds: coInstructorIds.filter((id) => String(id) !== primaryInstructorId),
      });
      onUpdated(updated);
      toast.success(`Updated session: ${updated.classTitle}.`);
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update session.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(session)}
      onClose={onClose}
      title={`Edit session — ${session.classTitle}`}
      subtitle="Update schedule slot, capacity, room, or instructor assignments."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
              Date
            </label>
            <input
              type="date"
              required
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
              Start time
            </label>
            <input
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
              Duration (min)
            </label>
            <input
              type="number"
              min={1}
              required
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
              Capacity
            </label>
            <input
              type="number"
              min={Math.max(1, session.bookedCount)}
              required
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
            {session.bookedCount > 0 && (
              <p className="mt-1 text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                Min {session.bookedCount} (active booked)
              </p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
              Room
            </label>
            <input
              type="text"
              required
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
            Primary instructor
          </label>
          <select
            required
            value={primaryInstructorId}
            onChange={(e) => handlePrimaryChange(e.target.value)}
            className={INPUT_CLASS}
          >
            <option value="">Select instructor...</option>
            {instructors.map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.name}
              </option>
            ))}
          </select>
        </div>

        {instructors.length > 1 && (
          <div>
            <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1.5">
              Co-instructors (multi-select)
            </label>
            <div className="flex flex-wrap gap-2">
              {instructors
                .filter((inst) => String(inst.id) !== primaryInstructorId)
                .map((inst) => {
                  const selected = coInstructorIds.includes(inst.id);
                  return (
                    <button
                      key={inst.id}
                      type="button"
                      onClick={() => toggleCoInstructor(inst.id)}
                      className={`px-2.5 py-1 text-xs rounded border cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#FDF3F0] dark:bg-[#2E1A15] text-[#C2593F] dark:text-[#E07A5F] border-[#C2593F] dark:border-[#D96F54]'
                          : 'bg-white dark:bg-[#141210] text-[#57534E] dark:text-[#A8A29E] border-[#E7E5E4] dark:border-[#292524]'
                      }`}
                    >
                      {inst.name}
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#57534E] dark:text-[#A8A29E] border border-[#E7E5E4] dark:border-[#292524] rounded-md cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 text-sm font-medium text-white bg-[#C2593F] hover:bg-[#A84830] dark:bg-[#C2593F] dark:hover:bg-[#A84830] disabled:opacity-60 rounded-md cursor-pointer"
          >
            {submitting ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
