import React, { useCallback, useEffect, useState } from 'react';
import { Archive, ArchiveRestore, Pencil, Plus } from 'lucide-react';
import { classesApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import type { StudioClassResponse } from '../types/api';
import { getDisciplineTone } from '../utils/formatters';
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
          <h1 className="text-2xl font-display font-bold text-[#141518] dark:text-[#F0F2F5] tracking-tight">
            Class Catalog
          </h1>
          <p className="text-sm text-[#5E626A] dark:text-[#9CA3AF] mt-1">
            Define studio class templates, default capacities, and archive retired formats.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 px-3 py-2 bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-xs font-medium text-[#141518] dark:text-[#F0F2F5] cursor-pointer">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              className="rounded border-[#E0DDD6] dark:border-[#262B34] text-[#1B3B6F] focus:ring-[#1B3B6F]"
            />
            Show archived classes
          </label>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-white bg-[#1B3B6F] hover:bg-[#142D57] dark:bg-[#3B6FD4] dark:hover:bg-[#2E5DB8] rounded-md cursor-pointer"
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
              className="h-44 bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-lg animate-pulse"
            />
          ))}
        </div>
      ) : classes.length === 0 ? (
        <div className="bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-lg p-10 text-center">
          <p className="text-sm font-medium text-[#141518] dark:text-[#F0F2F5]">
            No studio classes found.
          </p>
          <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF] mt-1">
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
                  : 'bg-white dark:bg-[#15181D] border-[#E0DDD6] dark:border-[#262B34]'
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

                <h3 className="text-base font-display font-bold text-[#141518] dark:text-[#F0F2F5]">
                  {cls.title}
                </h3>
                {cls.description && (
                  <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed line-clamp-3">
                    {cls.description}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-[#E0DDD6] dark:border-[#262B34] space-y-3">
                <div className="flex items-center justify-between text-xs text-[#5E626A] dark:text-[#9CA3AF] tabular-nums">
                  <span>Default duration: {cls.defaultDurationMinutes} min</span>
                  <span>Default capacity: {cls.defaultCapacity}</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(cls)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-medium text-[#141518] dark:text-[#F0F2F5] bg-white dark:bg-[#111419] hover:bg-[#FAF9F7] dark:hover:bg-[#1E222A] border border-[#E0DDD6] dark:border-[#262B34] rounded-md cursor-pointer"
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
                        ? 'text-[#1B3B6F] dark:text-[#7BA8F5] bg-[#EAEFF8] dark:bg-[#182438] border-[#C8D6EE] dark:border-[#2A3F63] hover:bg-[#dce5f4] dark:hover:bg-[#1F2F49]'
                        : 'text-[#5E626A] dark:text-[#9CA3AF] bg-white dark:bg-[#111419] border-[#E0DDD6] dark:border-[#262B34] hover:text-amber-800 dark:hover:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40'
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
            <label className="block text-sm font-medium text-[#141518] dark:text-[#F0F2F5] mb-1">
              Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Vinyasa Flow Yoga"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#141518] dark:text-[#F0F2F5]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#141518] dark:text-[#F0F2F5] mb-1">
              Discipline
            </label>
            <input
              type="text"
              required
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value)}
              placeholder="e.g., Yoga, Pilates, HIIT, Cycling"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#141518] dark:text-[#F0F2F5]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#141518] dark:text-[#F0F2F5] mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief overview for staff and instructors..."
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#141518] dark:text-[#F0F2F5]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-[#141518] dark:text-[#F0F2F5] mb-1">
                Default duration (min)
              </label>
              <input
                type="number"
                min={1}
                required
                value={defaultDurationMinutes}
                onChange={(e) => setDefaultDurationMinutes(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#141518] dark:text-[#F0F2F5] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#141518] dark:text-[#F0F2F5] mb-1">
                Default capacity
              </label>
              <input
                type="number"
                min={1}
                required
                value={defaultCapacity}
                onChange={(e) => setDefaultCapacity(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#141518] dark:text-[#F0F2F5] tabular-nums"
              />
            </div>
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
              {submitting ? 'Saving...' : editingClass ? 'Save changes' : 'Create class'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
