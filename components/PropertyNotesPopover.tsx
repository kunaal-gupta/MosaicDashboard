import React, { useEffect, useState } from 'react';
import { Check, Loader2, Pencil, Trash2, X } from 'lucide-react';
import { PropertyNote } from './api/usePropertyNotes';

type PropertyNotesPopoverProps = {
  propertyId: string;
  address: string;
  notes: PropertyNote[];
  currentUserId?: string;
  isSuperAdmin?: boolean;
  anchorTop?: number;
  onClose: () => void;
  onAddNote: (propertyId: string, note: string) => Promise<PropertyNote | null>;
  onUpdateNote: (noteId: string, note: string) => Promise<PropertyNote | null>;
  onDeleteNote: (noteId: string) => Promise<void>;
};

const formatDateTime = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Recently updated';
  return date.toLocaleString('en-CA', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

export const PropertyNotesPopover: React.FC<PropertyNotesPopoverProps> = ({
  propertyId,
  address,
  notes,
  currentUserId,
  isSuperAdmin = false,
  anchorTop,
  onClose,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}) => {
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft('');
    setEditingId(null);
    setEditingDraft('');
    setError(null);
  }, [propertyId]);

  const handleAdd = async () => {
    const cleanDraft = draft.trim();
    if (!cleanDraft) return;

    setIsSaving(true);
    setError(null);
    try {
      await onAddNote(propertyId, cleanDraft);
      setDraft('');
    } catch {
      setError('We could not save this note. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdate = async (noteId: string) => {
    const cleanDraft = editingDraft.trim();
    if (!cleanDraft) return;

    setBusyId(noteId);
    setError(null);
    try {
      await onUpdateNote(noteId, cleanDraft);
      setEditingId(null);
      setEditingDraft('');
    } catch {
      setError('We could not update this note. Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 800;
  const lowestComfortableTop = Math.max(16, viewportHeight - 560);
  const popoverTop = typeof anchorTop === 'number'
    ? Math.max(16, Math.min(anchorTop - 24, lowestComfortableTop))
    : 96;

  const handleDelete = async (noteId: string) => {
    setBusyId(noteId);
    setError(null);
    try {
      await onDeleteNote(noteId);
    } catch {
      setError('We could not delete this note. Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] bg-slate-950/25 px-4 backdrop-blur-sm" onClick={onClose}>
      <aside
        className="fixed left-1/2 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 overflow-y-auto rounded-3xl border border-white/70 bg-white/95 shadow-[0_24px_80px_rgba(15,23,42,0.24)] ring-1 ring-slate-900/5 backdrop-blur-xl dark:border-slate-700/80 dark:bg-slate-900/95 dark:ring-white/10"
        style={{ top: popoverTop, maxHeight: `calc(100vh - ${popoverTop + 16}px)` }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-500">Agent notes</p>
            <h3 className="mt-1 text-base font-bold text-slate-950 dark:text-white">{address}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{isSuperAdmin ? 'Showing notes from every agent' : 'Private to your account'}</p>
          </div>
          <button onClick={onClose} className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white" aria-label="Close notes">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <div className="rounded-2xl border border-amber-100 bg-amber-50/70 p-3 dark:border-amber-500/20 dark:bg-amber-500/10">
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Add a quick property insight, client reaction, follow-up, or pricing thought..."
              rows={3}
              className="w-full resize-none bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
            />
            <div className="mt-2 flex items-center justify-between">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">{draft.trim().length} characters</span>
              <button
                onClick={handleAdd}
                disabled={!draft.trim() || isSaving}
                className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-slate-950/15 transition hover:-translate-y-0.5 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100"
              >
                {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                Save note
              </button>
            </div>
          </div>

          {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}

          <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
            {notes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center dark:border-slate-700">
                <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">No notes yet</p>
                <p className="mt-1 text-xs text-slate-400">Saved notes will make this property icon stand out.</p>
              </div>
            ) : (
              notes.map((note) => {
                const isEditing = editingId === note.id;
                const isBusy = busyId === note.id;
                const canManageNote = !currentUserId || note.userId === currentUserId;

                return (
                  <article key={note.id} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-800/80">
                    {isSuperAdmin && (
                      <div className="mb-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500 dark:bg-slate-900/70 dark:text-slate-300">
                        <span className="font-bold text-slate-700 dark:text-white">{note.agentName ?? 'Unknown agent'}</span>
                        <span> · {note.company || 'No company'}</span>
                        <span> · {note.title || 'No title'}</span>
                      </div>
                    )}
                    {isEditing ? (
                      <textarea
                        value={editingDraft}
                        onChange={(event) => setEditingDraft(event.target.value)}
                        rows={3}
                        className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-amber-400 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    ) : (
                      <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700 dark:text-slate-100">{note.note}</p>
                    )}

                    <div className="mt-3 flex items-center justify-between gap-3">
                      <p className="text-[11px] font-medium text-slate-400">Updated {formatDateTime(note.updatedAt)}</p>
                      <div className="flex items-center gap-1">
                        {canManageNote && (isEditing ? (
                          <>
                            <button onClick={() => handleUpdate(note.id)} disabled={isBusy || !editingDraft.trim()} className="rounded-full p-2 text-emerald-600 transition hover:bg-emerald-50 disabled:opacity-50 dark:text-emerald-300 dark:hover:bg-emerald-500/10" aria-label="Save note edit">
                              {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                            </button>
                            <button onClick={() => setEditingId(null)} className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 dark:hover:bg-slate-700" aria-label="Cancel note edit">
                              <X className="h-4 w-4" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button onClick={() => { setEditingId(note.id); setEditingDraft(note.note); }} className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-white" aria-label="Edit note">
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button onClick={() => handleDelete(note.id)} disabled={isBusy} className="rounded-full p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-500/10 dark:hover:text-rose-300" aria-label="Delete note">
                              {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                            </button>
                          </>
                        ))}
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
