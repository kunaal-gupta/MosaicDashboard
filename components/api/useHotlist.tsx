import { useCallback, useEffect, useMemo, useState } from 'react';

export type HotlistRecord = {
  propertyId: string;
  savedAt: string;
};

const getToken = () => localStorage.getItem('mozaic_token');

export const useHotlist = () => {
  const [hotlist, setHotlist] = useState<HotlistRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setHotlist([]);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/hotlist', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Unable to fetch hotlist');
      const data = await response.json();
      setHotlist(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh().catch(() => undefined);
  }, [refresh]);

  const hotlistKeySet = useMemo(
    () => new Set(hotlist.map((item) => item.propertyId)),
    [hotlist]
  );

  const toggleHotlist = useCallback(async (propertyId: string) => {
    const token = getToken();
    if (!token) return;

    const exists = hotlistKeySet.has(propertyId);

    if (exists) {
      const response = await fetch(`/api/hotlist/${propertyId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Unable to remove hotlist property');
      setHotlist((prev) => prev.filter((item) => item.propertyId !== propertyId));
      return;
    }

    const response = await fetch('/api/hotlist', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ propertyId }),
    });

    if (!response.ok) throw new Error('Unable to add hotlist property');
    await refresh();
  }, [hotlistKeySet, refresh]);

  return { hotlist, loading, refresh, hotlistKeySet, toggleHotlist };
};
