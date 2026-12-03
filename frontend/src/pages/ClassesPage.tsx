import React, { useCallback, useEffect, useState } from 'react';
import { Archive, ArchiveRestore, Pencil, Plus } from 'lucide-react';
import { classesApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import type { StudioClassResponse } from '../types/api';
import { getDisciplineTone } from '../utils/formatters';
import { FORM_INPUT_CLASS } from '../utils/styles';
import { Modal } from '../components/Modal';

export function ClassesPage() {
  const [classes, setClasses] = useState<StudioClassResponse[]>([]);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<StudioClassResponse | null>(null);
  const [title, setTitle] = useState('');
  const [discipline, setDiscipline] = useState('Yoga');
  const [description, setDescription] = useState('');
  const [defaultDurationMinutes, setDefaultDurationMinutes] = useState('60');
  const [defaultCapacity, setDefaultCapacity] = useState('15');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const loadClasses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await classesApi.list(includeArchived);
      setClasses(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load class catalog.'));
    } finally {
      setLoading(false);
    }
  }, [includeArchived]);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  const openCreateModal = () => {
    setEditingClass(null);
    setTitle('');
    setDiscipline('Yoga');
    setDescription('');
    setDefaultDurationMinutes('60');
    setDefaultCapacity('15');
    setModalError(null);
    setModalOpen(true);
  };

  const openEditModal = (cls: StudioClassResponse) => {
    setEditingClass(cls);
    setTitle(cls.title);
    setDiscipline(cls.discipline);
    setDescription(cls.description ?? '');
    setDefaultDurationMinutes(String(cls.defaultDurationMinutes));
    setDefaultCapacity(String(cls.defaultCapacity));
    setModalError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        discipline: discipline.trim(),
        description: description.trim() || undefined,
        defaultDurationMinutes: Number(defaultDurationMinutes),
        defaultCapacity: Number(defaultCapacity),
      };
      if (editingClass) {
        await classesApi.update(editingClass.id, payload);
      } else {
        await classesApi.create(payload);
      }
      setModalOpen(false);
      await loadClasses();
    } catch (err) {
      setModalError(extractErrorMessage(err, 'Unable to save class template.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleArchiveToggle = async (cls: StudioClassResponse) => {
    setTogglingId(cls.id);
    setError(null);
    try {
      if (cls.archived) {
        await classesApi.unarchive(cls.id);
      } else {
        await classesApi.archive(cls.id);
      }
      await loadClasses();
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to update archive status.'));
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#1C1917] dark:text-[#F5F5F4] tracking-tight">
            Class Catalog
          </h1>
          <p className="text-sm text-[#57534E] dark:text-[#A8A29E] mt-1">
            Define studio class templates, default capacities, and archive retired formats.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 px-3 py-2 bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-md text-xs font-medium text-[#1C1917] dark:text-[#F5F5F4] cursor-pointer">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              className="rounded border-[#E7E5E4] dark:border-[#292524] text-[#C2593F] focus:ring-[#C2593F]"
            />
            Show archived classes
          </label>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-white bg-[#C2593F] hover:bg-[#A84830] dark:bg-[#C2593F] dark:hover:bg-[#A84830] rounded-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New class
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-44 bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg animate-pulse"
            />
          ))}
        </div>
      ) : classes.length === 0 ? (
        <div className="bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-lg p-10 text-center">
          <p className="text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4]">
            No studio classes found.
          </p>
          <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-1">
            Create a new class template or toggle archived visibility.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {classes.map((cls) => (
            <article
              key={cls.id}
              className={`border rounded-lg p-5 flex flex-col justify-between gap-4 ${
                cls.archived
                  ? 'border-stone-300 dark:border-stone-700 bg-stone-50/70 dark:bg-[#121418]'
                  : 'bg-white dark:bg-[#1C1917] border-[#E7E5E4] dark:border-[#292524]'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded border ${getDisciplineTone(
                      cls.discipline
                    )}`}
                  >
                    {cls.discipline}
                  </span>
                  {cls.archived && (
                    <span className="px-2 py-0.5 text-[11px] font-medium rounded border bg-stone-200/70 text-stone-700 border-stone-300 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700">
                      Archived
                    </span>
                  )}
                </div>

                <h3 className="text-base font-display font-bold text-[#1C1917] dark:text-[#F5F5F4]">
                  {cls.title}
                </h3>
                {cls.description && (
                  <p className="text-xs text-[#57534E] dark:text-[#A8A29E] leading-relaxed line-clamp-3">
                    {cls.description}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-[#E7E5E4] dark:border-[#292524] space-y-3">
                <div className="flex items-center justify-between text-xs text-[#57534E] dark:text-[#A8A29E] tabular-nums">
                  <span>Default duration: {cls.defaultDurationMinutes} min</span>
                  <span>Default capacity: {cls.defaultCapacity}</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(cls)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#141210] hover:bg-[#F5F2EB] dark:hover:bg-[#24201E] border border-[#E7E5E4] dark:border-[#292524] rounded-md cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={togglingId === cls.id}
                    onClick={() => handleArchiveToggle(cls)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-medium rounded-md border cursor-pointer disabled:opacity-50 ${
                      cls.archived
                        ? 'text-[#C2593F] dark:text-[#E07A5F] bg-[#FDF3F0] dark:bg-[#2E1A15] border-[#F0D5CC] dark:border-[#4D2B22] hover:bg-[#FAE7E1] dark:hover:bg-[#3A221C]'
                        : 'text-[#57534E] dark:text-[#A8A29E] bg-white dark:bg-[#141210] border-[#E7E5E4] dark:border-[#292524] hover:text-amber-800 dark:hover:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                    }`}
                  >
                    {cls.archived ? (
                      <>
                        <ArchiveRestore className="w-3.5 h-3.5" />
                        Unarchive
                      </>
                    ) : (
                      <>
                        <Archive className="w-3.5 h-3.5" />
                        Archive
                      </>
                    )}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingClass ? 'Edit studio class' : 'Create studio class'}
        subtitle="Archived classes retain all past sessions and audit history."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {modalError && (
            <div className="p-3 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
              {modalError}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
              Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Vinyasa Flow Yoga"
              className={FORM_INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
              Discipline
            </label>
            <input
              type="text"
              required
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value)}
              placeholder="e.g., Yoga, Pilates, HIIT, Cycling"
              className={FORM_INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief overview for staff and instructors..."
              className={FORM_INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
                Default duration (min)
              </label>
              <input
                type="number"
                min={1}
                required
                value={defaultDurationMinutes}
                onChange={(e) => setDefaultDurationMinutes(e.target.value)}
                className={`${FORM_INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] mb-1">
                Default capacity
              </label>
              <input
                type="number"
                min={1}
                required
                value={defaultCapacity}
                onChange={(e) => setDefaultCapacity(e.target.value)}
                className={`${FORM_INPUT_CLASS} tabular-nums`}
              />
            </div>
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
              {submitting ? 'Saving...' : editingClass ? 'Save changes' : 'Create class'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
