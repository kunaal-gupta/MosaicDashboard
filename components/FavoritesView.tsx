import React, { useEffect, useMemo, useState } from 'react';
import { User } from '../types';
import { fetchFavoritesAdminOverview, FavoritesAdminUser, FavoriteDashboardType, FavoriteRecord } from './api/useFavorites';
import { PropertyNote } from './api/usePropertyNotes';
import { PropertyNotesPopover } from './PropertyNotesPopover';

const formatPrice = (value?: number | null) => (typeof value === 'number' ? `$${value.toLocaleString()}` : '—');

export type MyPropertyRecord = FavoriteRecord & {
  isFavorite: boolean;
  hasNotes: boolean;
  noteCount: number;
};

interface FavoritesViewProps {
  inventoryProperties: MyPropertyRecord[];
  analyticsProperties: MyPropertyRecord[];
  user: User;
  notesByPropertyId: Record<string, PropertyNote[]>;
  onToggleFavorite: (propertyId: string, dashboardType: FavoriteDashboardType) => void;
  onOpenDetailedListView: (dashboardType: FavoriteDashboardType) => void;
  onAddNote: (propertyId: string, note: string) => Promise<PropertyNote | null>;
  onUpdateNote: (noteId: string, note: string) => Promise<PropertyNote | null>;
  onDeleteNote: (noteId: string) => Promise<void>;
}

const getSectionCopy = (section: FavoriteDashboardType) =>
  section === 'INVENTORY'
    ? {
        title: 'Inventory properties',
        eyebrow: 'Active market watchlist',
        gradient: 'from-emerald-500 to-teal-500',
        soft: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/25',
      }
    : {
        title: 'Analytics properties',
        eyebrow: 'Sales history watchlist',
        gradient: 'from-fuchsia-500 to-violet-500',
        soft: 'bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200 dark:bg-fuchsia-500/10 dark:text-fuchsia-300 dark:ring-fuchsia-500/25',
      };

export const FavoritesView: React.FC<FavoritesViewProps> = ({ inventoryProperties, analyticsProperties, user, notesByPropertyId, onToggleFavorite, onOpenDetailedListView, onAddNote, onUpdateNote, onDeleteNote }) => {
  const [adminOverview, setAdminOverview] = useState<FavoritesAdminUser[]>([]);
  const [openNotesProperty, setOpenNotesProperty] = useState<{ propertyId: string; address: string; anchorTop?: number } | null>(null);

  useEffect(() => {
    if (user.role !== 'SuperAdmin') return;
    fetchFavoritesAdminOverview().then(setAdminOverview).catch(() => setAdminOverview([]));
  }, [user.role]);

  const groupedProperties = useMemo(() => {
    return {
      INVENTORY: inventoryProperties,
      ANALYTICS: analyticsProperties,
    };
  }, [inventoryProperties, analyticsProperties]);

  const totals = useMemo(() => {
    const allProperties = [...inventoryProperties, ...analyticsProperties];
    return {
      total: allProperties.length,
      favorites: allProperties.filter((item) => item.isFavorite).length,
      noted: allProperties.filter((item) => item.hasNotes).length,
    };
  }, [inventoryProperties, analyticsProperties]);

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-8 space-y-8">
      <section className="relative overflow-hidden rounded-[2rem] border border-white/70 bg-white/90 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.12)] ring-1 ring-slate-900/5 backdrop-blur-xl dark:border-slate-700/70 dark:bg-slate-900/90 dark:ring-white/10 md:p-8">
        <div className="absolute -right-16 -top-24 h-56 w-56 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-fuchsia-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.3em] text-emerald-500">Personal property hub</p>
            <h2 className="mt-3 text-4xl font-black tracking-tight text-slate-950 dark:text-white md:text-5xl">My Properties</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
              A curated workspace for properties you favorited or added notes to, so follow-ups and research stay in one polished view.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3 rounded-3xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-slate-800/70">
            <div className="rounded-2xl bg-white px-4 py-3 text-center shadow-sm dark:bg-slate-900/80">
              <p className="text-2xl font-black text-slate-950 dark:text-white">{totals.total}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total</p>
            </div>
            <div className="rounded-2xl bg-white px-4 py-3 text-center shadow-sm dark:bg-slate-900/80">
              <p className="text-2xl font-black text-rose-500">{totals.favorites}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Favorites</p>
            </div>
            <div className="rounded-2xl bg-white px-4 py-3 text-center shadow-sm dark:bg-slate-900/80">
              <p className="text-2xl font-black text-amber-500">{totals.noted}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Notes</p>
            </div>
          </div>
        </div>
      </section>

      {(['INVENTORY', 'ANALYTICS'] as const).map((section) => {
        const copy = getSectionCopy(section);
        const properties = groupedProperties[section];
        const favoriteCount = properties.filter((item) => item.isFavorite).length;
        const noteCount = properties.filter((item) => item.hasNotes).length;

        return (
          <section key={section} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className={`inline-flex rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] ring-1 ${copy.soft}`}>{copy.eyebrow}</p>
                <h3 className="mt-3 text-2xl font-black text-slate-950 dark:text-white">{copy.title}</h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {properties.length} properties · {favoriteCount} favorited · {noteCount} with notes
                </p>
              </div>
              <button
                onClick={() => onOpenDetailedListView(section)}
                disabled={properties.length === 0}
                className={`rounded-2xl bg-gradient-to-r ${copy.gradient} px-5 py-3 text-sm font-black text-white shadow-lg shadow-slate-900/10 transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0`}
              >
                Open Detailed List View
              </button>
            </div>

            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800/90">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1040px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-[0.18em] text-slate-500 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-400">
                      <th className="px-5 py-4 font-black">Property</th>
                      <th className="px-4 py-4 font-black">Source</th>
                      <th className="px-4 py-4 font-black">Status</th>
                      <th className="px-4 py-4 font-black">Price</th>
                      <th className="px-4 py-4 font-black">Features</th>
                      <th className="px-4 py-4 font-black">Notes</th>
                      <th className="px-5 py-4 text-right font-black">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                    {properties.map((item) => (
                      <tr key={`${item.dashboardType}-${item.propertyId}`} className="group transition hover:bg-slate-50/80 dark:hover:bg-slate-700/30">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <span className={`h-11 w-1.5 shrink-0 rounded-full bg-gradient-to-b ${copy.gradient}`} />
                            <div className="min-w-0">
                              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-400">{item.community || 'Community unavailable'}</p>
                              <p className="mt-1 max-w-[300px] truncate text-sm font-black text-slate-950 dark:text-white">{item.address || 'Address unavailable'}</p>
                              <p className="mt-0.5 max-w-[300px] truncate text-xs text-slate-500 dark:text-slate-400">{[item.propertyStyle, item.buildingType].filter(Boolean).join(' • ') || 'Property details unavailable'}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-wrap gap-2">
                            {item.isFavorite && <span className="rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600 ring-1 ring-rose-100 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/20">♥ Favorite</span>}
                            {item.hasNotes && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 ring-1 ring-amber-100 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/20">✎ Notes</span>}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-200">{item.status ?? '—'}</span>
                        </td>
                        <td className="px-4 py-4 text-sm">
                          <div className="font-black text-slate-950 dark:text-white">{formatPrice(item.listPrice)}</div>
                          <div className="mt-0.5 text-xs text-slate-400">Sold {formatPrice(item.soldPrice)}</div>
                        </td>
                        <td className="px-4 py-4 text-sm font-semibold text-slate-600 dark:text-slate-300">
                          {[item.beds ? `${item.beds} bd` : null, item.baths ? `${item.baths} ba` : null, item.size ? `${item.size} sqft` : null].filter(Boolean).join(' · ') || '—'}
                        </td>
                        <td className="px-4 py-4">
                          <button
                            onClick={(event) => {
                              setOpenNotesProperty({
                                propertyId: item.propertyId,
                                address: item.address || 'Property notes',
                                anchorTop: event.currentTarget.getBoundingClientRect().top,
                              });
                            }}
                            className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-black transition hover:-translate-y-0.5 ${item.hasNotes ? 'bg-amber-100 text-amber-700 ring-1 ring-amber-200 hover:bg-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30' : 'bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600'}`}
                          >
                            <span>{item.hasNotes ? `${item.noteCount} note${item.noteCount === 1 ? '' : 's'}` : 'Add note'}</span>
                          </button>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              onClick={() => onOpenDetailedListView(section)}
                              className="rounded-full border border-slate-200 px-3 py-2 text-xs font-black text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
                            >
                              View list
                            </button>
                            <button
                              onClick={() => onToggleFavorite(item.propertyId, item.dashboardType)}
                              className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-black transition ${item.isFavorite ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/25 hover:bg-rose-600' : 'bg-slate-100 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:bg-slate-700 dark:hover:bg-rose-500/10'}`}
                              title={item.isFavorite ? 'Remove favorite' : 'Add favorite'}
                            >
                              ♥
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {properties.length === 0 && (
                <div className="border-t border-slate-100 bg-white/70 p-10 text-center dark:border-slate-700 dark:bg-slate-800/60">
                  <p className="text-lg font-black text-slate-800 dark:text-slate-100">No properties here yet</p>
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Tap a heart or add a note from a property row and it will appear in My Properties.</p>
                </div>
              )}
            </div>
          </section>
        );
      })}

      {openNotesProperty && (
        <PropertyNotesPopover
          propertyId={openNotesProperty.propertyId}
          address={openNotesProperty.address}
          notes={notesByPropertyId[openNotesProperty.propertyId] ?? []}
          currentUserId={user.id}
          isSuperAdmin={user.role === 'SuperAdmin'}
          anchorTop={openNotesProperty.anchorTop}
          onClose={() => setOpenNotesProperty(null)}
          onAddNote={onAddNote}
          onUpdateNote={onUpdateNote}
          onDeleteNote={onDeleteNote}
        />
      )}

      {user.role === 'SuperAdmin' && adminOverview.length > 0 && (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800/90">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-lg font-black text-slate-950 dark:text-white">Team favorite activity</h3>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-500 dark:bg-slate-700 dark:text-slate-300">{adminOverview.length} users</span>
          </div>
        </section>
      )}
    </div>
  );
};
