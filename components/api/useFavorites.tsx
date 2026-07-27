import { useCallback, useEffect, useMemo, useState } from 'react';

export type FavoriteDashboardType = 'INVENTORY' | 'ANALYTICS';

export type FavoriteRecord = {
  propertyId: string;
  dashboardType: FavoriteDashboardType;
  favoritedAt: string;
  community: string;
  address: string;
  propertyStyle?: string | null;
  buildingType?: string | null;
  beds?: number | null;
  baths?: number | null;
  size?: number | null;
  status?: string | null;
  listPrice?: number | null;
  previousListPrice?: number | null;
  soldPrice?: number | null;
};

export type FavoritesAdminUser = {
  userId: string;
  userName: string;
  userEmail: string;
  userRole: string;
  favorites: Array<{
    propertyId: string;
    dashboardType: FavoriteDashboardType;
    address: string;
    community: string;
    favoritedAt: string;
  }>;
};


const parseNullableNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(String(value).replace(/[$,]/g, '').trim());
  return Number.isFinite(parsed) ? parsed : null;
};

const normalizeFavoriteRecord = (item: FavoriteRecord): FavoriteRecord => ({
  ...item,
  beds: parseNullableNumber(item.beds),
  baths: parseNullableNumber(item.baths),
  size: parseNullableNumber(item.size),
  listPrice: parseNullableNumber(item.listPrice),
  previousListPrice: parseNullableNumber(item.previousListPrice),
  soldPrice: parseNullableNumber(item.soldPrice),
});
const getToken = () => localStorage.getItem('mozaic_token');

export const useFavorites = () => {
  const [favorites, setFavorites] = useState<FavoriteRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setFavorites([]);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/favorites', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Unable to fetch favorites');
      const data = await response.json();
      setFavorites(Array.isArray(data) ? data.map(normalizeFavoriteRecord) : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh().catch(() => undefined);
  }, [refresh]);

  const favoriteKeySet = useMemo(
    () => new Set(favorites.map((item) => `${item.dashboardType}:${item.propertyId}`)),
    [favorites]
  );

  const toggleFavorite = useCallback(async (propertyId: string, dashboardType: FavoriteDashboardType) => {
    const token = getToken();
    if (!token) return;

    const key = `${dashboardType}:${propertyId}`;
    const exists = favoriteKeySet.has(key);

    if (exists) {
      const response = await fetch(`/api/favorites/${propertyId}?dashboardType=${dashboardType}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Unable to remove favorite');
      setFavorites((prev) => prev.filter((item) => !(item.propertyId === propertyId && item.dashboardType === dashboardType)));
      return;
    }

    const response = await fetch('/api/favorites', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ propertyId, dashboardType }),
    });

    if (!response.ok) throw new Error('Unable to add favorite');
    await refresh();
  }, [favoriteKeySet, refresh]);

  return { favorites, loading, refresh, favoriteKeySet, toggleFavorite };
};

export const fetchFavoritesAdminOverview = async (): Promise<FavoritesAdminUser[]> => {
  const token = getToken();
  if (!token) return [];

  const response = await fetch('/api/favorites/admin/overview', {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) throw new Error('Unable to fetch admin favorite overview');
  return response.json();
};
