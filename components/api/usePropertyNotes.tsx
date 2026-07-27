import { useCallback, useEffect, useMemo, useState } from 'react';

export type PropertyNote = {
  id: string;
  propertyId: string;
  userId: string;
  agentName?: string | null;
  company?: string | null;
  title?: string | null;
  note: string;
  createdAt: string;
  updatedAt: string;
};

const getToken = () => localStorage.getItem('mozaic_token');

export const usePropertyNotes = () => {
  const [notes, setNotes] = useState<PropertyNote[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setNotes([]);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/property-notes', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Unable to fetch property notes');
      setNotes(await response.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh().catch(() => undefined);
  }, [refresh]);

  const notesByPropertyId = useMemo(() => {
    return notes.reduce<Record<string, PropertyNote[]>>((acc, note) => {
      acc[note.propertyId] = [...(acc[note.propertyId] ?? []), note];
      return acc;
    }, {});
  }, [notes]);

  const notePropertyIdSet = useMemo(
    () => new Set(notes.map((note) => note.propertyId)),
    [notes]
  );

  const addNote = useCallback(async (propertyId: string, note: string) => {
    const token = getToken();
    if (!token) return null;

    const response = await fetch('/api/property-notes', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ propertyId, note }),
    });

    if (!response.ok) throw new Error('Unable to save property note');
    const saved = await response.json();
    setNotes((prev) => [saved, ...prev]);
    return saved as PropertyNote;
  }, []);

  const updateNote = useCallback(async (noteId: string, note: string) => {
    const token = getToken();
    if (!token) return null;

    const response = await fetch(`/api/property-notes/${noteId}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ note }),
    });

    if (!response.ok) throw new Error('Unable to update property note');
    const saved = await response.json();
    setNotes((prev) => prev.map((item) => (item.id === noteId ? saved : item)));
    return saved as PropertyNote;
  }, []);

  const deleteNote = useCallback(async (noteId: string) => {
    const token = getToken();
    if (!token) return;

    const response = await fetch(`/api/property-notes/${noteId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) throw new Error('Unable to delete property note');
    setNotes((prev) => prev.filter((item) => item.id !== noteId));
  }, []);

  return { notes, notesByPropertyId, notePropertyIdSet, loading, refresh, addNote, updateNote, deleteNote };
};
