import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PropertyNote, User } from '../types';

interface PropertyNotesProps {
  propertyId: string;
  currentUser: User;
  notes: PropertyNote[];
  users: User[];
  accent?: 'emerald' | 'pink';
  onSaveNote: (propertyId: string, note: string, noteId?: string) => void;
  onDeleteNote: (noteId: string) => void;
}

interface NotesContentProps extends PropertyNotesProps {
  compact?: boolean;
}

const accentStyles = {
  emerald: {
    text: 'text-emerald-600 dark:text-emerald-400',
    focus: 'focus:ring-emerald-500 focus:border-emerald-500',
    button: 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20',
    soft: 'bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-800/70',
    ring: 'ring-emerald-500/20'
  },
  pink: {
    text: 'text-pink-600 dark:text-pink-400',
    focus: 'focus:ring-pink-500 focus:border-pink-500',
    button: 'bg-pink-600 hover:bg-pink-700 shadow-pink-600/20',
    soft: 'bg-pink-50 text-pink-700 border-pink-100 dark:bg-pink-900/20 dark:text-pink-300 dark:border-pink-800/70',
    ring: 'ring-pink-500/20'
  }
};

export const PropertyNoteIcon: React.FC<{ hasNotes: boolean; accent?: 'emerald' | 'pink'; className?: string }> = ({ hasNotes, accent = 'emerald', className = '' }) => {
  const activeClasses = accent === 'pink'
    ? 'bg-pink-600 text-white border-pink-500 shadow-pink-600/25 ring-pink-500/20'
    : 'bg-emerald-600 text-white border-emerald-500 shadow-emerald-600/25 ring-emerald-500/20';
  const inactiveClasses = 'bg-white text-slate-500 border-slate-200 hover:text-slate-700 hover:border-slate-300 dark:bg-slate-900 dark:text-slate-400 dark:border-slate-700 dark:hover:text-slate-200';

  return (
    <span
      className={`relative inline-flex items-center justify-center w-9 h-9 rounded-full border shadow-sm transition-all duration-200 ${hasNotes ? `${activeClasses} ring-4` : inactiveClasses} ${className}`}
      title={hasNotes ? 'Property has notes' : 'Add property note'}
      aria-label={hasNotes ? 'Property has notes' : 'Add property note'}
    >
      <svg className="w-4.5 h-4.5" fill={hasNotes ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        {hasNotes ? (
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M7 4h8l4 4v10.5A1.5 1.5 0 0117.5 20h-11A1.5 1.5 0 015 18.5v-13A1.5 1.5 0 016.5 4H7zm8 0v4h4M8 11h8M8 14h8M8 17h5" />
        ) : (
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h8M8 11h5m-6 9h8.5A2.5 2.5 0 0018 17.5v-11A2.5 2.5 0 0015.5 4h-7A2.5 2.5 0 006 6.5v12L7 20z" />
        )}
      </svg>
      {hasNotes && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-amber-300 border-2 border-white dark:border-slate-900 shadow-sm" />}
    </span>
  );
};

export const PropertyFavoriteButton: React.FC<{ accent?: 'emerald' | 'pink'; className?: string }> = ({ accent = 'emerald', className = '' }) => {
  const [isSaved, setIsSaved] = useState(false);
  const savedClasses = accent === 'pink'
    ? 'bg-pink-50 text-pink-600 border-pink-200 dark:bg-pink-900/20 dark:text-pink-300 dark:border-pink-800/70'
    : 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-800/70';

  return (
    <button
      type="button"
      onClick={(event) => { event.stopPropagation(); setIsSaved((current) => !current); }}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border shadow-sm transition-all duration-200 hover:-translate-y-0.5 ${isSaved ? savedClasses : 'bg-white text-slate-500 border-slate-200 hover:text-red-500 hover:border-red-200 dark:bg-slate-900 dark:text-slate-400 dark:border-slate-700 dark:hover:text-red-300'} ${className}`}
      title={isSaved ? 'Saved property' : 'Save property'}
      aria-label={isSaved ? 'Saved property' : 'Save property'}
    >
      <svg className="h-4.5 w-4.5" viewBox="0 0 24 24" fill={isSaved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 000-7.78z" />
      </svg>
    </button>
  );
};

const PropertyNotesContent: React.FC<NotesContentProps> = ({
  propertyId,
  currentUser,
  notes,
  users,
  accent = 'emerald',
  onSaveNote,
  onDeleteNote,
  compact = false
}) => {
  const [draft, setDraft] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const styles = accentStyles[accent];

  const propertyNotes = useMemo(() => notes.filter(note => note.property_id === propertyId), [notes, propertyId]);
  const visibleNotes = useMemo(() => {
    return currentUser.role === 'SuperAdmin'
      ? propertyNotes
      : propertyNotes.filter(note => note.user_id === currentUser.id);
  }, [currentUser.id, currentUser.role, propertyNotes]);
  const myNotes = visibleNotes.filter(note => note.user_id === currentUser.id);
  const otherNotes = visibleNotes.filter(note => note.user_id !== currentUser.id);

  useEffect(() => {
    if (editingNoteId && !notes.some(note => note.id === editingNoteId)) {
      setEditingNoteId(null);
      setEditingDraft('');
    }
  }, [editingNoteId, notes]);

  const getUserName = (userId: string) => users.find(user => user.id === userId)?.name || 'Unknown agent';
  const formatDate = (value: string) => new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

  const handleAdd = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSaveNote(propertyId, trimmed);
    setDraft('');
  };

  const handleEdit = (note: PropertyNote) => {
    setEditingNoteId(note.id);
    setEditingDraft(note.note);
  };

  const handleUpdate = () => {
    const trimmed = editingDraft.trim();
    if (!editingNoteId || !trimmed) return;
    onSaveNote(propertyId, trimmed, editingNoteId);
    setEditingNoteId(null);
    setEditingDraft('');
  };

  const renderNoteCard = (note: PropertyNote) => {
    const isOwner = note.user_id === currentUser.id;
    const isEditing = editingNoteId === note.id;

    return (
      <div key={note.id} className="rounded-2xl border border-slate-100 bg-slate-50/80 p-3 shadow-sm dark:border-slate-800 dark:bg-slate-950/70">
        <div className="mb-2 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-black text-slate-900 dark:text-white">{isOwner ? 'You' : getUserName(note.user_id)}</p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Updated {formatDate(note.updated_at)}</p>
          </div>
          {isOwner && !isEditing && (
            <div className="flex shrink-0 gap-1">
              <button type="button" onClick={() => handleEdit(note)} className="rounded-lg px-2 py-1 text-[10px] font-black text-slate-500 transition hover:bg-white hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white">Edit</button>
              <button type="button" onClick={() => onDeleteNote(note.id)} className="rounded-lg px-2 py-1 text-[10px] font-black text-red-500 transition hover:bg-red-50 dark:hover:bg-red-900/20">Delete</button>
            </div>
          )}
        </div>
        {isEditing ? (
          <div className="space-y-2">
            <textarea
              value={editingDraft}
              onChange={(event) => setEditingDraft(event.target.value)}
              rows={3}
              className={`w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 dark:border-slate-700 dark:bg-slate-900 dark:text-white ${styles.focus}`}
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => { setEditingNoteId(null); setEditingDraft(''); }} className="rounded-lg border border-slate-200 px-3 py-1.5 text-[10px] font-black text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">Cancel</button>
              <button type="button" onClick={handleUpdate} disabled={!editingDraft.trim()} className={`rounded-lg px-3 py-1.5 text-[10px] font-black text-white shadow-lg disabled:cursor-not-allowed disabled:opacity-50 ${styles.button}`}>Save</button>
            </div>
          </div>
        ) : (
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">{note.note}</p>
        )}
      </div>
    );
  };

  return (
    <div className={compact ? 'space-y-4' : 'p-5 space-y-5'}>
      <div className={`rounded-2xl border p-3 ${styles.soft}`}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest">Property Notes</p>
            <p className="mt-0.5 text-xs opacity-80">{currentUser.role === 'SuperAdmin' ? 'All agent notes are visible.' : 'Your private agent notes.'}</p>
          </div>
          <span className="rounded-full bg-white/70 px-2.5 py-1 text-[10px] font-black dark:bg-slate-950/40">{visibleNotes.length} note{visibleNotes.length === 1 ? '' : 's'}</span>
        </div>
      </div>

      <div className="space-y-2">
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Add a quick note for this property..."
          rows={compact ? 3 : 4}
          className={`w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:ring-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white ${styles.focus}`}
        />
        <div className="flex justify-end">
          <button type="button" onClick={handleAdd} disabled={!draft.trim()} className={`rounded-xl px-4 py-2 text-xs font-black text-white shadow-lg disabled:cursor-not-allowed disabled:opacity-50 ${styles.button}`}>
            Add Note
          </button>
        </div>
      </div>

      <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
        {myNotes.map(renderNoteCard)}
        {otherNotes.length > 0 && (
          <div className="space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Other Agent Notes</p>
            {otherNotes.map(renderNoteCard)}
          </div>
        )}
        {visibleNotes.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-200 py-6 text-center text-sm font-medium text-slate-400 dark:border-slate-700">
            No notes yet. Add the first one.
          </div>
        )}
      </div>
    </div>
  );
};

export const PropertyNotesPopover: React.FC<PropertyNotesProps> = (props) => {
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const visibleNotes = props.notes.filter(note => note.property_id === props.propertyId && (props.currentUser.role === 'SuperAdmin' || note.user_id === props.currentUser.id));
  const hasNotes = visibleNotes.length > 0;

  const updatePosition = () => {
    const buttonRect = buttonRef.current?.getBoundingClientRect();
    if (!buttonRect) return;
    const popoverWidth = Math.min(window.innerWidth * 0.92, 400);
    setPosition({
      top: buttonRect.bottom + 10,
      left: Math.min(Math.max(16, buttonRect.left), window.innerWidth - popoverWidth - 16)
    });
  };

  const togglePopover = () => {
    updatePosition();
    setIsOpen((current) => !current);
  };

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node) && !buttonRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen]);

  return (
    <>
      <button ref={buttonRef} type="button" onClick={(event) => { event.stopPropagation(); togglePopover(); }} className="transition-transform hover:-translate-y-0.5" aria-expanded={isOpen}>
        <PropertyNoteIcon hasNotes={hasNotes} accent={props.accent} />
      </button>
      {isOpen && (
        <div
          ref={containerRef}
          onClick={(event) => event.stopPropagation()}
          className={`fixed z-[100] w-[min(92vw,25rem)] overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl ring-8 dark:border-slate-700 dark:bg-slate-900 ${accentStyles[props.accent || 'emerald'].ring}`}
          style={{ top: position.top, left: position.left }}
        >
          <PropertyNotesContent {...props} compact />
        </div>
      )}
    </>
  );
};

export const PropertyNotesPanel: React.FC<PropertyNotesProps> = (props) => (
  <div className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
    <PropertyNotesContent {...props} />
  </div>
);
