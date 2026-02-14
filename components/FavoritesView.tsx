import React, { useEffect, useMemo, useState } from 'react';
import { User } from '../types';
import { fetchFavoritesAdminOverview, FavoritesAdminUser, FavoriteRecord } from './api/useFavorites';

const formatPrice = (value?: number | null) => (typeof value === 'number' ? `$${value.toLocaleString()}` : '—');

interface FavoritesViewProps {
  favorites: FavoriteRecord[];
  user: User;
  onToggleFavorite: (propertyId: string, dashboardType: 'INVENTORY' | 'ANALYTICS') => void;
  onOpenDetailedListView: (dashboardType: 'INVENTORY' | 'ANALYTICS') => void;
}

export const FavoritesView: React.FC<FavoritesViewProps> = ({ favorites, user, onToggleFavorite, onOpenDetailedListView }) => {
  const [adminOverview, setAdminOverview] = useState<FavoritesAdminUser[]>([]);

  useEffect(() => {
    if (user.role !== 'SuperAdmin') return;
    fetchFavoritesAdminOverview().then(setAdminOverview).catch(() => setAdminOverview([]));
  }, [user.role]);

  const groupedFavorites = useMemo(() => {
    return {
      INVENTORY: favorites.filter((item) => item.dashboardType === 'INVENTORY'),
      ANALYTICS: favorites.filter((item) => item.dashboardType === 'ANALYTICS'),
    };
  }, [favorites]);

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-8 space-y-8">
      <div>
        <h2 className="text-3xl font-bold text-slate-900 dark:text-white">My Favorite Properties</h2>
        <p className="text-slate-500 dark:text-slate-400 mt-1">Quick access to all properties you marked with the heart icon.</p>
      </div>

      {(['INVENTORY', 'ANALYTICS'] as const).map((section) => (
        <section key={section} className="space-y-3">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">{section === 'INVENTORY' ? 'Inventory Favorites' : 'Analytics Favorites'}</h3>
            <button
              onClick={() => onOpenDetailedListView(section)}
              disabled={groupedFavorites[section].length === 0}
              className="rounded-xl bg-emerald-600 text-white px-4 py-2 text-sm font-semibold shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Open Detailed List View
            </button>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            {groupedFavorites[section].map((item) => (
              <div key={`${item.dashboardType}-${item.propertyId}`} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{item.community}</p>
                    <p className="text-lg font-bold text-slate-900 dark:text-white">{item.address}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{item.propertyStyle} • {item.buildingType}</p>
                  </div>
                  <button
                    onClick={() => onToggleFavorite(item.propertyId, item.dashboardType)}
                    className="text-rose-500 hover:text-rose-600"
                    title="Remove favorite"
                  >
                    ♥
                  </button>
                </div>
                <div className="mt-3 text-sm text-slate-600 dark:text-slate-300 flex flex-wrap gap-4">
                  <span>Status: {item.status ?? '—'}</span>
                  <span>List: {formatPrice(item.listPrice)}</span>
                  <span>Sold: {formatPrice(item.soldPrice)}</span>
                </div>
              </div>
            ))}
            {groupedFavorites[section].length === 0 && (
              <p className="text-sm text-slate-500 dark:text-slate-400">No favorites yet.</p>
            )}
          </div>
        </section>
      ))}

      {user.role === 'SuperAdmin' && (
        <section className="space-y-3">
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">Users & Their Favorite Properties</h3>
          <div className="space-y-3">
            {adminOverview.map((entry) => (
              <div key={entry.userId} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
                <div className="flex justify-between">
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">{entry.userName}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{entry.userEmail} • {entry.userRole}</p>
                  </div>
                  <span className="text-sm font-semibold text-emerald-600">{entry.favorites.length} favorites</span>
                </div>
                <ul className="mt-3 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                  {entry.favorites.map((fav) => (
                    <li key={`${entry.userId}-${fav.dashboardType}-${fav.propertyId}`}>{fav.address} ({fav.community}) • {fav.dashboardType}</li>
                  ))}
                </ul>
              </div>
            ))}
            {adminOverview.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No user favorites available.</p>}
          </div>
        </section>
      )}
    </div>
  );
};
