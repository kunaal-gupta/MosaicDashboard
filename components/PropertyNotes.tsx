import React, { useMemo, useState } from 'react';
import { PropertyNote, User } from '../types';

interface PropertyNotesPanelProps {
  propertyId: string;
  currentUser: User;
  notes: PropertyNote[];
  users: User[];
  accent?: 'emerald' | 'pink';
  onSaveNote: (propertyId: string, note: string, noteId?: string) => void;
  onDeleteNote: (noteId: string) => void;
}

export const PropertyNoteIcon: React.FC<{ hasNotes: boolean; accent?: 'emerald' | 'pink'; className?: string }> = ({ hasNotes, accent = 'emerald', className = '' }) => {
  const activeClasses = accent === 'pink'
    ? 'bg-pink-100 text-pink-700 border-pink-200 dark:bg-pink-900/30 dark:text-pink-300 dark:border-pink-800'
    : 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800';
  const inactiveClasses = 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-slate-800 dark:text-slate-500 dark:border-slate-700';

  return (
    <span
      className={`inline-flex items-center justify-center w-8 h-8 rounded-full border transition-all ${hasNotes ? activeClasses : inactiveClasses} ${className}`}
      title={hasNotes ? 'Property has notes' : 'No property notes'}
      aria-label={hasNotes ? 'Property has notes' : 'No property notes'}
    >
      <svg className="w-4 h-4" fill={hasNotes ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h6m-6 4h8M5 4h14a2 2 0 012 2v11a2 2 0 01-2 2H8l-5 3V6a2 2 0 012-2z" />
      </svg>
    </span>
  );
};

export const PropertyNotesPanel: React.FC<PropertyNotesPanelProps> = ({
  propertyId,
  currentUser,
  notes,
  users,
  accent = 'emerald',
  onSaveNote,
  onDeleteNote
}) => {
  const visibleNotes = useMemo(() => {
    const propertyNotes = notes.filter(note => note.property_id === propertyId);
    return currentUser.role === 'SuperAdmin'
      ? propertyNotes
      : propertyNotes.filter(note => note.user_id === currentUser.id);
  }, [currentUser.id, currentUser.role, notes, propertyId]);

  const myNote = notes.find(note => note.property_id === propertyId && note.user_id === currentUser.id);
  const [draft, setDraft] = useState(myNote?.note || '');
  const [isEditing, setIsEditing] = useState(!myNote);
  const accentClasses = accent === 'pink'
    ? 'focus:ring-pink-500 focus:border-pink-500 text-pink-600 dark:text-pink-400'
    : 'focus:ring-emerald-500 focus:border-emerald-500 text-emerald-600 dark:text-emerald-400';
  const buttonClasses = accent === 'pink'
    ? 'bg-pink-600 hover:bg-pink-700 shadow-pink-600/20'
    : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20';

  const getUserName = (userId: string) => users.find(user => user.id === userId)?.name || 'Unknown agent';
  const formatDate = (value: string) => new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

  const handleSave = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSaveNote(propertyId, trimmed, myNote?.id);
    setDraft(trimmed);
    setIsEditing(false);
  };

  const handleDelete = () => {
    if (!myNote) return;
    onDeleteNote(myNote.id);
    setDraft('');
    setIsEditing(true);
  };

  return (
    <div className="mt-6 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
        <div>
          <h4 className="text-xs font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">Property Notes</h4>
          <p className="text-xs text-slate-400 mt-1">
            {currentUser.role === 'SuperAdmin' ? 'Showing notes from all agents.' : 'Only your notes are visible to you.'}
          </p>
        </div>
        <PropertyNoteIcon hasNotes={visibleNotes.length > 0} accent={accent} />
      </div>

      <div className="p-5 space-y-5">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold ${accentClasses}`}>Your note</span>
            {myNote && !isEditing && (
              <button type="button" onClick={() => setIsEditing(true)} className="text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white">
                Edit
              </button>
            )}
          </div>

          {isEditing ? (
            <div className="space-y-3">
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Add a private note for this property..."
                rows={4}
                className={`w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 ${accentClasses}`}
              />
              <div className="flex flex-wrap gap-2 justify-end">
                {myNote && (
                  <button type="button" onClick={() => { setDraft(myNote.note); setIsEditing(false); }} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
                    Cancel
                  </button>
                )}
                {myNote && (
                  <button type="button" onClick={handleDelete} className="px-3 py-2 rounded-lg text-xs font-bold border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:hover:bg-red-900/20">
                    Delete
                  </button>
                )}
                <button type="button" onClick={handleSave} disabled={!draft.trim()} className={`px-4 py-2 rounded-lg text-xs font-bold text-white shadow-lg disabled:opacity-50 disabled:cursor-not-allowed ${buttonClasses}`}>
                  {myNote ? 'Update Note' : 'Add Note'}
                </button>
              </div>
            </div>
          ) : myNote ? (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 p-4">
              <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap">{myNote.note}</p>
              <p className="text-[10px] text-slate-400 mt-3 font-bold uppercase tracking-wider">Updated {formatDate(myNote.updated_at)}</p>
            </div>
          ) : null}
        </div>

        {currentUser.role === 'SuperAdmin' && visibleNotes.filter(note => note.user_id !== currentUser.id).length > 0 && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <h5 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Agent Notes</h5>
            {visibleNotes.filter(note => note.user_id !== currentUser.id).map(note => (
              <div key={note.id} className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 p-4">
                <div className="flex items-center justify-between gap-3 mb-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">{getUserName(note.user_id)}</span>
                  <span className="text-[10px] text-slate-400 font-bold uppercase">{formatDate(note.updated_at)}</span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap">{note.note}</p>
              </div>
            ))}
          </div>
        )}

        {visibleNotes.length === 0 && !isEditing && (
          <p className="text-sm text-slate-400 text-center py-3">No notes yet for this property.</p>
        )}
      </div>
    </div>
  );
};
