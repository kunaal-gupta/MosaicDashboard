import React, { useEffect, useMemo, useState } from 'react';
import { Community, InventoryItem, SalesItem, User } from '../types';
import { fetchFavoritesAdminOverview, FavoritesAdminUser, FavoriteDashboardType, FavoriteRecord } from './api/useFavorites';
import { PropertyNote } from './api/usePropertyNotes';
import { PropertyNotesPopover } from './PropertyNotesPopover';
import { CommunityPropertyMap } from './CommunityPropertyMap';
import { Bath, BedDouble, Building2, Calendar, CalendarDays, Clock3, DoorOpen, GraduationCap, Grid2X2, Hammer, Heart, Home, List, Map, Ruler, StickyNote, Trees } from 'lucide-react';
import { formatPropertyStatusLabel, propertyStatusBadgeClass } from './utils/propertyStatusStyles';

const formatPrice = (value?: number | null) => (typeof value === 'number' ? `$${value.toLocaleString()}` : '—');

const getListPriceDrop = (item: Pick<FavoriteRecord, 'listPrice' | 'previousListPrice'>) => {
  const current = Number(item.listPrice ?? 0);
  const previous = Number(item.previousListPrice ?? 0);
  if (!Number.isFinite(current) || !Number.isFinite(previous) || current <= 0 || previous <= current) return null;
  return previous - current;
};

const PriceDropBadge = ({ item }: { item: Pick<FavoriteRecord, 'listPrice' | 'previousListPrice'> }) => {
  const delta = getListPriceDrop(item);
  if (!delta) return null;

  return (
    <span className="inline-flex items-center rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-red-700 shadow-sm dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
      Save ${delta.toLocaleString()}
    </span>
  );
};

export type MyPropertyRecord = FavoriteRecord & Partial<InventoryItem & SalesItem> & {
  propertyId: string;
  dashboardType: FavoriteDashboardType;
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



const formatBooleanLike = (value?: boolean | string | null) => {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return value;
};

const FavoriteDetailField = ({ icon: Icon, label, value, tone }: { icon: React.ElementType; label: string; value: React.ReactNode; tone: 'emerald' | 'pink' }) => (
  <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 shadow-inner">
    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">
      <Icon className={`h-3.5 w-3.5 ${tone === 'emerald' ? 'text-emerald-400' : 'text-pink-400'}`} />
      {label}
    </div>
    <div className="mt-2 text-sm font-semibold text-slate-100">{value}</div>
  </div>
);

const formatNumber = (value?: number | null) => (typeof value === 'number' && Number.isFinite(value) ? value.toLocaleString() : '—');
const normalizeGarageType = (value?: string | null) => value?.replace(/garage/gi, '').trim() || '—';


const LayoutToggle = ({ value, onChange, tone }: { value: 'list' | 'tiles' | 'map'; onChange: (value: 'list' | 'tiles' | 'map') => void; tone: 'emerald' | 'fuchsia' }) => {
  const activeClass = tone === 'emerald'
    ? 'bg-white text-emerald-700 shadow-sm dark:bg-slate-700 dark:text-emerald-300'
    : 'bg-white text-fuchsia-700 shadow-sm dark:bg-slate-700 dark:text-fuchsia-300';

  return (
    <div className="flex rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800" aria-label="Favorite section layout">
      <button type="button" onClick={() => onChange('list')} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition ${value === 'list' ? activeClass : 'text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'}`}>
        <List className="h-3.5 w-3.5" /> List
      </button>
      <button type="button" onClick={() => onChange('map')} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition ${value === 'map' ? activeClass : 'text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'}`}>
        <Map className="h-3.5 w-3.5" /> Map
      </button>
      <button type="button" onClick={() => onChange('tiles')} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition ${value === 'tiles' ? activeClass : 'text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'}`}>
        <Grid2X2 className="h-3.5 w-3.5" /> Tiles
      </button>
    </div>
  );
};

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
  const [sectionLayouts, setSectionLayouts] = useState<Record<FavoriteDashboardType, 'list' | 'tiles' | 'map'>>({
    INVENTORY: 'list',
    ANALYTICS: 'list',
  });


  const buildMapCommunity = (section: FavoriteDashboardType, properties: MyPropertyRecord[]): Community => ({
    id: `my-properties-${section.toLowerCase()}`,
    name: section === 'INVENTORY' ? 'My Inventory Properties' : 'My Analytics Properties',
    inventoryCount: properties.length,
    soldCount: section === 'ANALYTICS' ? properties.length : 0,
    lat: 53.52737772688452,
    lng: -113.4967814485938,
    type: 'Single Family',
  });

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
            <div className="rounded-2xl bg-white px-1.5 py-3 sm:px-4 text-center shadow-sm dark:bg-slate-900/80">
              <p className="text-2xl font-black text-slate-950 dark:text-white">{totals.total}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total</p>
            </div>
            <div className="rounded-2xl bg-white px-1.5 py-3 sm:px-4 text-center shadow-sm dark:bg-slate-900/80">
              <p className="text-2xl font-black text-rose-500">{totals.favorites}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Favorites</p>
            </div>
            <div className="rounded-2xl bg-white px-1.5 py-3 sm:px-4 text-center shadow-sm dark:bg-slate-900/80">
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
              <div className="flex flex-wrap items-center gap-3">
                <LayoutToggle
                  value={sectionLayouts[section]}
                  tone={section === 'INVENTORY' ? 'emerald' : 'fuchsia'}
                  onChange={(layout) => setSectionLayouts((prev) => ({ ...prev, [section]: layout }))}
                />
                <button
                  onClick={() => onOpenDetailedListView(section)}
                  disabled={properties.length === 0}
                  className={`rounded-2xl bg-gradient-to-r ${copy.gradient} px-5 py-3 text-sm font-black text-white shadow-lg shadow-slate-900/10 transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0`}
                >
                  Open Detailed List View
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-white/80 bg-white/90 shadow-[0_18px_50px_rgba(15,23,42,0.10)] ring-1 ring-slate-900/5 dark:border-slate-700 dark:bg-slate-800 dark:ring-0">
              {sectionLayouts[section] === 'map' ? (
                <div className="h-[620px] overflow-hidden rounded-2xl bg-slate-100 p-3 dark:bg-slate-900">
                  {properties.length > 0 ? (
                    <CommunityPropertyMap community={buildMapCommunity(section, properties)} items={properties as unknown as Array<InventoryItem | SalesItem>} mode={section === 'INVENTORY' ? 'inventory' : 'analytics'} />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm font-semibold text-slate-500 dark:text-slate-400">No saved properties to map yet.</div>
                  )}
                </div>
              ) : sectionLayouts[section] === 'tiles' ? (
                <div className={`grid grid-cols-1 gap-5 p-5 md:grid-cols-2 xl:grid-cols-3 ${section === 'INVENTORY' ? 'bg-gradient-to-br from-emerald-50/80 via-white to-sky-50/80 dark:from-slate-900/40 dark:via-slate-900/40 dark:to-slate-900/40' : 'bg-gradient-to-br from-pink-50/80 via-white to-sky-50/80 dark:from-slate-900/40 dark:via-slate-900/40 dark:to-slate-900/40'}`}>
                  {properties.length > 0 ? properties.map((item) => {
                    const rowKey = `${item.dashboardType}:${item.propertyId}`;
                    const isAnalytics = section === 'ANALYTICS';
                    const isFlipped = expandedKey === rowKey;
                    return (
                      <article
                        key={rowKey}
                        onClick={() => setExpandedKey(isFlipped ? null : rowKey)}
                        className={`cursor-pointer rounded-2xl border p-5 shadow-[0_14px_35px_rgba(15,23,42,0.08)] ring-1 ring-white/70 transition-all hover:-translate-y-1 dark:border-slate-700 dark:bg-slate-800 dark:ring-0 ${isAnalytics ? 'border-pink-100/80 bg-gradient-to-br from-white via-pink-50/35 to-sky-50/45 hover:border-pink-200 hover:shadow-[0_22px_45px_rgba(236,72,153,0.14)]' : 'border-emerald-100/80 bg-gradient-to-br from-white via-emerald-50/35 to-sky-50/45 hover:border-emerald-200 hover:shadow-[0_22px_45px_rgba(16,185,129,0.14)]'}`}
                      >
                        {isFlipped ? (
                          <div className="rounded-xl bg-slate-950 p-4 text-slate-100 shadow-inner">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className={`text-[10px] font-black uppercase tracking-[0.22em] ${isAnalytics ? 'text-pink-300' : 'text-emerald-300'}`}>Tile details</p>
                                <h4 className="mt-2 font-black text-white">{item.address || 'Address unavailable'}</h4>
                                <p className="text-xs text-slate-400">{item.community || 'Community unavailable'}</p>
                              </div>
                              <span className={propertyStatusBadgeClass(item.status, 'px-2.5 py-1 text-[10px]')}>{formatPropertyStatusLabel(item.status)}</span>
                            </div>
                            <div className="mt-4 grid gap-3 sm:grid-cols-2">
                              <FavoriteDetailField tone={isAnalytics ? 'pink' : 'emerald'} icon={Building2} label="Type" value={item.buildingType ?? '—'} />
                              <FavoriteDetailField tone={isAnalytics ? 'pink' : 'emerald'} icon={Home} label="Style / Model" value={item.model ?? item.propertyStyle ?? '—'} />
                              <FavoriteDetailField tone={isAnalytics ? 'pink' : 'emerald'} icon={Calendar} label={isAnalytics ? 'Sold Date' : 'Year Built'} value={isAnalytics ? (item.soldDateLabel ?? item.soldDate ?? '—') : (item.yearBuilt ?? '—')} />
                              <FavoriteDetailField tone={isAnalytics ? 'pink' : 'emerald'} icon={Clock3} label={isAnalytics ? 'DOM' : 'Garage'} value={isAnalytics ? (item.dom ?? '—') : normalizeGarageType(item.garageType)} />
                              <FavoriteDetailField tone={isAnalytics ? 'pink' : 'emerald'} icon={DoorOpen} label="Side Entry" value={formatBooleanLike(item.separateEntrance)} />
                              <FavoriteDetailField tone={isAnalytics ? 'pink' : 'emerald'} icon={Hammer} label="Basement" value={item.basement || item.basementDevelopment ? [item.basement, item.basementDevelopment].filter(Boolean).join(' • ') : '—'} />
                            </div>
                            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-sm">
                              <span className="text-slate-400">List Price</span><span className="text-right font-black">{formatPrice(item.listPrice)}</span>
                              <span className="text-slate-400">Sold Price</span><span className="text-right font-black">{formatPrice(item.soldPrice)}</span>
                              <span className="text-slate-400">Notes</span><span className="text-right font-black">{item.noteCount}</span>
                            </div>
                            <p className="mt-4 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">Click tile to flip back</p>
                          </div>
                        ) : (
                        <>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <span className={propertyStatusBadgeClass(item.status, 'px-2.5 py-1 text-[10px]')}>{formatPropertyStatusLabel(item.status)}</span>
                            <h4 className={`mt-3 font-bold text-slate-950 transition-colors dark:text-white ${isAnalytics ? 'hover:text-pink-700 dark:hover:text-pink-300' : 'hover:text-emerald-700 dark:hover:text-emerald-300'}`}>{item.address || 'Address unavailable'}</h4>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{item.community || 'Community unavailable'}</p>
                            {(item.model || item.yearBuilt) && <p className="text-xs text-slate-500 dark:text-slate-400">{[item.model, item.yearBuilt ? `Year Built: ${item.yearBuilt}` : null].filter(Boolean).join(' • ')}</p>}
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{isAnalytics ? 'Sold' : 'List'} Price</p>
                            <p className="text-lg font-black text-slate-950 dark:text-white">{formatPrice(isAnalytics ? item.soldPrice : item.listPrice)}</p>
                            {isAnalytics ? <p className="text-xs font-bold text-slate-400 line-through decoration-pink-500/30">{formatPrice(item.listPrice)}</p> : <PriceDropBadge item={item} />}
                          </div>
                        </div>

                        <div className="mt-5 grid grid-cols-3 gap-3 text-center text-sm">
                          <div className={`rounded-xl border bg-white/80 p-3 shadow-sm dark:border-0 dark:bg-slate-900 ${isAnalytics ? 'border-pink-100' : 'border-emerald-100'}`}><p className={`text-[10px] font-black uppercase tracking-wider ${isAnalytics ? 'text-pink-600' : 'text-emerald-600'} dark:text-slate-400`}>Beds</p><p className="font-bold text-slate-900 dark:text-white">{ceilToHalf(item.beds)}</p></div>
                          <div className="rounded-xl border border-sky-100 bg-white/80 p-3 shadow-sm dark:border-0 dark:bg-slate-900"><p className="text-[10px] font-black uppercase tracking-wider text-sky-600 dark:text-slate-400">Baths</p><p className="font-bold text-slate-900 dark:text-white">{ceilToHalf(item.baths)}</p></div>
                          <div className="rounded-xl border border-violet-100 bg-white/80 p-3 shadow-sm dark:border-0 dark:bg-slate-900"><p className="text-[10px] font-black uppercase tracking-wider text-violet-600 dark:text-slate-400">Sqft</p><p className="font-bold text-slate-900 dark:text-white">{formatNumber(item.size)}</p></div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                          <span>{item.buildingType ?? 'Type unavailable'}{item.propertyStyle ? ` • ${item.propertyStyle}` : ''}</span>
                          {isAnalytics ? <span className="flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" /> DOM <strong className="text-slate-900 dark:text-white">{item.dom ?? '—'}</strong></span> : <span>{normalizeGarageType(item.garageType)}</span>}
                          {isAnalytics && <span className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" /> Sold <strong className="text-slate-900 dark:text-white">{item.soldDateLabel ?? item.soldDate ?? '—'}</strong></span>}
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-700">
                          <div className="flex flex-wrap gap-2">
                            {item.isFavorite && <span className="rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600 ring-1 ring-rose-100 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/20">Favorite</span>}
                            {item.hasNotes && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 ring-1 ring-amber-100 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/20">{item.noteCount} notes</span>}
                          </div>
                          <div className="flex items-center gap-2">
                            <button onClick={(event) => { event.stopPropagation(); setOpenNotesProperty({ propertyId: item.propertyId, address: item.address || 'Property notes', anchorTop: event.currentTarget.getBoundingClientRect().top }); }} className={`relative rounded-full p-1.5 transition-all ${isAnalytics ? 'text-slate-400 hover:bg-fuchsia-100 hover:text-fuchsia-500 dark:hover:bg-fuchsia-900/30' : 'text-slate-400 hover:bg-amber-200 hover:text-amber-500 dark:hover:bg-amber-900/30'}`} title="Open notes"><StickyNote className="h-5 w-5" /></button>
                            <button onClick={(event) => { event.stopPropagation(); onToggleFavorite(item.propertyId, item.dashboardType); }} className="rounded-full p-1.5 transition-colors hover:bg-rose-200 dark:hover:bg-rose-900/30" title={item.isFavorite ? 'Remove favorite' : 'Add to favorites'}><Heart className={`h-5 w-5 ${item.isFavorite ? 'fill-rose-500 text-rose-500' : 'text-slate-400'}`} /></button>
                          </div>
                        </div>
                        </>
                        )}
                      </article>
                    );
                  }) : <div className="col-span-full p-8 text-center text-slate-500 dark:text-slate-400">No properties here yet.</div>}
                </div>
              ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1120px] border-collapse text-left">
                  <thead>
                    <tr className={`${section === 'INVENTORY' ? 'bg-gradient-to-r from-slate-900 via-emerald-900 to-sky-900 border-emerald-200/70' : 'bg-gradient-to-r from-slate-900 via-pink-900 to-sky-900 border-pink-200/70'} border-b text-xs uppercase tracking-wider text-white/85 dark:border-slate-700 dark:bg-slate-900/50 dark:bg-none dark:text-slate-400`}>
                      <th className="p-4 w-12">{/* Expand Toggle */}</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Address</th>
                      {section === 'INVENTORY' ? <th className="p-4">Model</th> : <th className="p-4">DOM</th>}
                      <th className="p-4">Type</th>
                      <th className="p-4">Garage</th>
                      {section === 'ANALYTICS' && <th className="p-4">Sold Date</th>}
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
                              ${isOpen ? (section === 'INVENTORY' ? 'bg-emerald-50/50 dark:bg-emerald-900/10' : 'bg-pink-50/50 dark:bg-pink-900/10') : 'hover:bg-slate-50 dark:hover:bg-slate-800 hover:translate-x-1'}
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
                              <span className={propertyStatusBadgeClass(item.status, 'px-2.5 py-1 text-xs')}>
                                {formatPropertyStatusLabel(item.status)}
                              </span>
                            </td>
                            <td className="p-4">
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <div className={`font-semibold text-slate-900 dark:text-white transition-colors ${section === 'INVENTORY' ? 'group-hover:text-emerald-700 dark:group-hover:text-emerald-400' : 'group-hover:text-pink-700 dark:group-hover:text-pink-400'}`}>{item.address || 'Address unavailable'}</div>
                                  <div className="text-xs text-slate-500 dark:text-slate-400">{item.community || 'Community unavailable'}</div>
                                </div>
                              </div>
                            </td>
                            {section === 'INVENTORY' ? (
                              <td className="p-4 font-medium text-slate-700 dark:text-slate-200">
                                <div className="font-semibold text-slate-900 dark:text-white">{item.model ?? '—'}</div>
                                <div className="text-[10px] font-bold text-slate-400">{item.yearBuilt ?? '—'}</div>
                              </td>
                            ) : (
                              <td className="p-4"><div className="font-bold text-slate-800 dark:text-slate-200">{item.dom ?? '—'} <span className="text-[8px] font-medium text-slate-400">days</span></div></td>
                            )}
                            <td className="p-4 text-slate-600 dark:text-slate-300">
                              <div className="font-semibold text-slate-800 dark:text-slate-200">{item.buildingType ?? 'Type unavailable'}</div>
                              <div className="text-[10px] font-bold text-slate-400">{item.propertyStyle ?? 'Style unavailable'}</div>
                            </td>
                            <td className="p-4 text-sm text-slate-600 dark:text-slate-300">{normalizeGarageType(item.garageType)}</td>
                            {section === 'ANALYTICS' && <td className="p-4 text-sm font-medium text-slate-700 dark:text-slate-300">{item.soldDateLabel ?? item.soldDate ?? '—'}</td>}
                            <td className="p-4 font-semibold text-slate-900 dark:text-white">
                              {section === 'ANALYTICS' ? (
                                <div>
                                  <div className="font-black text-slate-950 dark:text-white">{formatPrice(item.soldPrice)}</div>
                                  <div className="text-[10px] font-bold text-slate-400 line-through decoration-pink-500/30">{formatPrice(item.listPrice)}</div>
                                </div>
                              ) : (
                                <div>
                                  <div>{formatPrice(item.listPrice)}</div>
                                  <div className="mt-1"><PriceDropBadge item={item} /></div>
                                </div>
                              )}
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
                              <td colSpan={section === 'ANALYTICS' ? 9 : 8} className="bg-slate-950">
                                <div className="relative mx-4 my-4 p-6 rounded-xl bg-gradient-to-br from-slate-800/80 to-slate-900/80 border border-slate-700/60 shadow-[0_10px_28px_rgba(0,0,0,0.35)] animate-expand">
                                  <span className={`absolute left-0 top-4 bottom-4 w-1 rounded-full ${section === 'INVENTORY' ? 'bg-emerald-400' : 'bg-pink-400'}`} />
                                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_280px]">
                                    <div>
                                      <h4 className="mb-4 text-xs font-black uppercase tracking-[0.2em] text-slate-500">
                                        {section === 'INVENTORY' ? 'Property Details' : 'Historical Features'}
                                      </h4>
                                      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                                        <FavoriteDetailField tone={section === 'INVENTORY' ? 'emerald' : 'pink'} icon={Building2} label="Zero Lot Line" value={item.zeroLotLine == null ? '—' : item.zeroLotLine ? 'Yes' : 'No'} />
                                        <FavoriteDetailField tone={section === 'INVENTORY' ? 'emerald' : 'pink'} icon={Calendar} label="Year Built" value={item.yearBuilt ?? '—'} />
                                        <FavoriteDetailField tone={section === 'INVENTORY' ? 'emerald' : 'pink'} icon={DoorOpen} label="Side Entry" value={item.separateEntrance == null ? '—' : item.separateEntrance ? 'Yes' : 'No'} />
                                        <FavoriteDetailField tone={section === 'INVENTORY' ? 'emerald' : 'pink'} icon={Home} label="Model / Style" value={item.model ?? item.propertyStyle ?? '—'} />
                                        <FavoriteDetailField tone={section === 'INVENTORY' ? 'emerald' : 'pink'} icon={Trees} label="Landscaped" value={formatBooleanLike(item.landscaped)} />
                                        <FavoriteDetailField tone={section === 'INVENTORY' ? 'emerald' : 'pink'} icon={Hammer} label="Basement" value={item.basement || item.basementDevelopment ? [item.basement, item.basementDevelopment].filter(Boolean).join(' • ') : '—'} />
                                        <FavoriteDetailField tone={section === 'INVENTORY' ? 'emerald' : 'pink'} icon={GraduationCap} label="Jr High School" value={item.jrHighSchool ?? '—'} />
                                        <FavoriteDetailField tone={section === 'INVENTORY' ? 'emerald' : 'pink'} icon={GraduationCap} label="Sr High School" value={item.srHighSchool ?? '—'} />
                                      </div>
                                    </div>

                                    <div className="flex flex-col justify-between gap-4">
                                      <div>
                                        <h4 className="text-xs font-black uppercase tracking-[0.2em] text-slate-500">{section === 'INVENTORY' ? 'Listing Context' : 'Market Context'}</h4>
                                        <div className="mt-3 space-y-2 rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-sm">
                                          <div className="flex justify-between gap-4"><span className="text-slate-400">List Price</span><span className="font-black text-slate-100">{formatPrice(item.listPrice)}</span></div>
                                          <div className="flex justify-between gap-4"><span className="text-slate-400">Sold Price</span><span className="font-black text-slate-100">{formatPrice(item.soldPrice)}</span></div>
                                          <div className="flex justify-between gap-4"><span className="text-slate-400">DOM</span><span className="font-black text-slate-100">{item.dom ?? '—'}</span></div>
                                          <div className="flex justify-between gap-4"><span className="text-slate-400">Saved Notes</span><span className="font-black text-slate-100">{item.noteCount}</span></div>
                                        </div>
                                        <p className="mt-3 text-xs leading-5 text-slate-400">Open notes for follow-ups, or use the heart to keep this property pinned in My Properties.</p>
                                      </div>
                                      <button
                                        onClick={(event) => {
                                          setOpenNotesProperty({
                                            propertyId: item.propertyId,
                                            address: item.address || 'Property notes',
                                            anchorTop: event.currentTarget.getBoundingClientRect().top,
                                          });
                                        }}
                                        className={`inline-flex items-center justify-center rounded-lg border px-4 py-2 text-sm font-bold transition-all ${section === 'INVENTORY' ? 'border-emerald-500/40 bg-emerald-900/20 text-emerald-300 hover:bg-emerald-900/40' : 'border-pink-500/40 bg-pink-900/20 text-pink-300 hover:bg-pink-900/40'}`}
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
              )}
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
