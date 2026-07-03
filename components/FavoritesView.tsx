import React, { useEffect, useMemo, useState } from 'react';
import { User } from '../types';
import { fetchFavoritesAdminOverview, FavoritesAdminUser, FavoriteDashboardType, FavoriteRecord } from './api/useFavorites';
import { PropertyNote } from './api/usePropertyNotes';
import { PropertyNotesPopover } from './PropertyNotesPopover';
import { Bath, BedDouble, Heart, Ruler, StickyNote } from 'lucide-react';

const formatPrice = (value?: number | null) => (typeof value === 'number' ? `$${value.toLocaleString()}` : '—');

const getListPriceDelta = (item: Pick<FavoriteRecord, 'listPrice' | 'previousListPrice'>) => {
  const current = Number(item.listPrice ?? 0);
  const previous = Number(item.previousListPrice ?? 0);
  if (!Number.isFinite(current) || !Number.isFinite(previous) || current <= 0 || previous <= 0 || current === previous) return null;
  return current - previous;
};

const PriceDeltaBadge = ({ item }: { item: Pick<FavoriteRecord, 'listPrice' | 'previousListPrice'> }) => {
  const delta = getListPriceDelta(item);
  if (delta === null) return null;

  const isDrop = delta < 0;
  const absoluteDelta = Math.abs(delta);

  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-black uppercase tracking-wide shadow-sm ${isDrop ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300' : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'}`}>
      Price Δ {isDrop ? '-' : '+'}${absoluteDelta.toLocaleString()}
    </span>
  );
};

export type MyPropertyRecord = FavoriteRecord & {
  isFavorite: boolean;
  hasNotes: boolean;
  noteCount: number;
};

const ceilToHalf = (value?: number | null) => (typeof value === 'number' ? Math.ceil(value * 2) / 2 : '—');

const BedIcon = () => <BedDouble className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mr-1.5" />;
const BathIcon = () => <Bath className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mr-1.5" />;
const AreaIcon = () => <Ruler className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mr-1.5" />;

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
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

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

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1120px] border-collapse text-left">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <th className="p-4 w-12">{/* Expand Toggle */}</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Address</th>
                      <th className="p-4">Source</th>
                      <th className="p-4">Type</th>
                      <th className="p-4">Price</th>
                      <th className="p-4">Features</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                    {properties.map((item, index) => {
                      const rowKey = `${item.dashboardType}:${item.propertyId}`;
                      const isOpen = expandedKey === rowKey;
                      const noteTone = section === 'INVENTORY' ? 'amber' : 'fuchsia';

                      return (
                        <React.Fragment key={rowKey}>
                          <tr
                            onClick={() => setExpandedKey(isOpen ? null : rowKey)}
                            className={`
                              group cursor-pointer transition-all duration-200 animate-slide-up
                              ${isOpen ? 'bg-emerald-50/50 dark:bg-emerald-900/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800 hover:translate-x-1'}
                              border-b border-slate-100 dark:border-slate-700 last:border-0
                            `}
                            style={{ animationDelay: `${index * 50}ms` }}
                          >
                            <td className="p-4">
                              <button className={`p-1 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-transform duration-300 ${isOpen ? 'rotate-180 bg-slate-200 dark:bg-slate-700' : ''}`}>
                                <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
                              </button>
                            </td>
                            <td className="p-4">
                              <span className="px-2.5 py-1 rounded-full text-xs font-semibold border bg-slate-100 text-slate-700 dark:bg-slate-800/60 dark:text-slate-300 border-slate-200 dark:border-slate-700 shadow-sm">
                                {item.status ?? '—'}
                              </span>
                            </td>
                            <td className="p-4">
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <div className="font-semibold text-slate-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">{item.address || 'Address unavailable'}</div>
                                  <div className="text-xs text-slate-500 dark:text-slate-400">{item.community || 'Community unavailable'}</div>
                                </div>
                              </div>
                            </td>
                            <td className="p-4">
                              <div className="flex flex-wrap gap-2">
                                {item.isFavorite && <span className="rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600 ring-1 ring-rose-100 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/20">Favorite</span>}
                                {item.hasNotes && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 ring-1 ring-amber-100 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/20">Notes</span>}
                              </div>
                            </td>
                            <td className="p-4 font-medium text-slate-700 dark:text-slate-200">{item.propertyStyle ?? item.buildingType ?? '—'}</td>
                            <td className="p-4 font-semibold text-slate-900 dark:text-white">
                              <div>{formatPrice(item.listPrice)}</div>
                              <div className="mt-1"><PriceDeltaBadge item={item} /></div>
                              {item.soldPrice ? <div className="text-[10px] text-slate-400 line-through decoration-pink-500/30 font-bold">{formatPrice(item.soldPrice)}</div> : null}
                            </td>
                            <td className="p-4">
                              <div className="flex items-center justify-between">
                                <div className="flex gap-4 text-xs font-medium text-slate-600 dark:text-slate-400">
                                  <span className="flex items-center bg-slate-100 dark:bg-slate-700/50 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-600">
                                    <BedIcon /> {ceilToHalf(item.beds)}
                                  </span>
                                  <span className="flex items-center bg-slate-100 dark:bg-slate-700/50 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-600">
                                    <BathIcon /> {ceilToHalf(item.baths)}
                                  </span>
                                  <span className="flex items-center bg-slate-100 dark:bg-slate-700/50 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-600">
                                    <AreaIcon /> {item.size ?? '—'}
                                  </span>
                                </div>

                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      setOpenNotesProperty({
                                        propertyId: item.propertyId,
                                        address: item.address || 'Property notes',
                                        anchorTop: event.currentTarget.getBoundingClientRect().top,
                                      });
                                    }}
                                    className={`relative p-1.5 rounded-full transition-all duration-200 ${item.hasNotes ? noteTone === 'amber' ? 'bg-amber-100 text-amber-600 shadow-sm ring-1 ring-amber-200 hover:bg-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30' : 'bg-fuchsia-100 text-fuchsia-600 shadow-sm ring-1 ring-fuchsia-200 hover:bg-fuchsia-200 dark:bg-fuchsia-500/15 dark:text-fuchsia-300 dark:ring-fuchsia-500/30' : noteTone === 'amber' ? 'text-slate-400 hover:bg-amber-200 hover:text-amber-500 dark:hover:bg-amber-900/30' : 'text-slate-400 hover:bg-fuchsia-100 hover:text-fuchsia-500 dark:hover:bg-fuchsia-900/30'}`}
                                    title={item.hasNotes ? `${item.noteCount} saved note${item.noteCount === 1 ? '' : 's'}` : 'Add note'}
                                  >
                                    <StickyNote
                                      strokeWidth={item.hasNotes ? 2.4 : 1.6}
                                      className={`w-5 h-5 transition-all duration-200 ${item.hasNotes ? noteTone === 'amber' ? 'fill-amber-200/70 scale-110 dark:fill-amber-400/20' : 'fill-fuchsia-200/70 scale-110 dark:fill-fuchsia-400/20' : ''}`}
                                    />
                                    {item.hasNotes && (
                                      <span className={`absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full px-1 text-[9px] font-bold leading-none text-white ring-2 ring-white dark:ring-slate-900 ${noteTone === 'amber' ? 'bg-amber-500' : 'bg-fuchsia-500'}`}>
                                        {Math.min(item.noteCount, 9)}
                                      </span>
                                    )}
                                  </button>
                                  <button
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      onToggleFavorite(item.propertyId, item.dashboardType);
                                    }}
                                    className="p-1.5 rounded-full hover:bg-rose-200 dark:hover:bg-rose-900/30 transition-colors"
                                    title={item.isFavorite ? 'Remove favorite' : 'Add to favorites'}
                                  >
                                    <Heart
                                      strokeWidth={1.5}
                                      className={`w-5 h-5 transition-all duration-200 ${
                                        item.isFavorite
                                          ? 'text-rose-500 fill-rose-500 scale-110'
                                          : 'text-slate-400 fill-transparent hover:text-rose-400'
                                      }`}
                                    />
                                  </button>
                                </div>
                              </div>
                            </td>
                          </tr>

                          {isOpen && (
                            <tr>
                              <td colSpan={7} className="bg-slate-950">
                                <div className="relative mx-4 my-4 p-6 rounded-xl bg-gradient-to-br from-slate-800/80 to-slate-900/80 border border-slate-700/60 shadow-[0_10px_28px_rgba(0,0,0,0.35)] animate-expand">
                                  <span className="absolute left-0 top-4 bottom-4 w-1 rounded-full bg-emerald-400" />
                                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                                    <div className="space-y-4">
                                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Property Details</h4>
                                      <div className="grid grid-cols-2 gap-y-3 text-sm">
                                        <span className="text-slate-400">Community</span>
                                        <span className="font-medium text-slate-100">{item.community || '—'}</span>
                                        <span className="text-slate-400">Style</span>
                                        <span className="font-medium text-slate-100">{item.propertyStyle ?? '—'}</span>
                                        <span className="text-slate-400">Type</span>
                                        <span className="font-medium text-slate-100">{item.buildingType ?? '—'}</span>
                                        <span className="text-slate-400">Status</span>
                                        <span className="font-medium text-slate-100">{item.status ?? '—'}</span>
                                      </div>
                                    </div>

                                    <div className="space-y-4">
                                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Saved Context</h4>
                                      <div className="grid grid-cols-2 gap-y-3 text-sm">
                                        <span className="text-slate-400">Favorite</span>
                                        <span className="font-medium text-slate-100">{item.isFavorite ? 'Yes' : 'No'}</span>
                                        <span className="text-slate-400">Notes</span>
                                        <span className="font-medium text-slate-100">{item.noteCount}</span>
                                        <span className="text-slate-400">List Price</span>
                                        <span className="font-medium text-slate-100">{formatPrice(item.listPrice)}</span>
                                        <span className="text-slate-400">Price Change</span>
                                        <span className="font-medium text-slate-100">{getListPriceDelta(item) === null ? '—' : `${getListPriceDelta(item)! > 0 ? '+' : '-'}$${Math.abs(getListPriceDelta(item)!).toLocaleString()}`}</span>
                                        <span className="text-slate-400">Sold Price</span>
                                        <span className="font-medium text-slate-100">{formatPrice(item.soldPrice)}</span>
                                      </div>
                                    </div>

                                    <div className="flex flex-col justify-between gap-4">
                                      <div>
                                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Quick Actions</h4>
                                        <p className="mt-2 text-sm leading-6 text-slate-300">Open notes for follow-ups, or use the heart to keep this property pinned in My Properties.</p>
                                      </div>
                                      <button
                                        onClick={(event) => {
                                          setOpenNotesProperty({
                                            propertyId: item.propertyId,
                                            address: item.address || 'Property notes',
                                            anchorTop: event.currentTarget.getBoundingClientRect().top,
                                          });
                                        }}
                                        className="inline-flex items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-900/20 px-4 py-2 text-sm font-bold text-emerald-300 transition-all hover:bg-emerald-900/40"
                                      >
                                        {item.hasNotes ? 'Open Property Notes' : 'Add Property Note'}
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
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
