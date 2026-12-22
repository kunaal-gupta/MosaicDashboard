import { matchesPossessionTimeline, possessionTimelineOptions } from './utils/possessionTimeline';
import { inventoryPropertyPath } from './utils/inventoryPropertyPath';
import {PropertyResultsToolbar} from './PropertyResultsToolbar';
import { SimilarProperties } from './SimilarProperties';
import { SchoolTags } from './SchoolTags';
import { ListingQuickActions } from './ListingQuickActions';
import { ListingAddressRow } from './ListingAddressRow';
import { CarouselLoader } from './CarouselLoader';
import { Warehouse, CalendarClock } from 'lucide-react';
import {
  House,
  HousePlus,
  PanelsTopLeft,
} from 'lucide-react';
import {
    BedDouble,
    Bath,
    Heart,
    Ruler,
    Layers,
    TrendingDown,
    Minus,
    Building2,
    Layers3,
    Sofa,
    DoorOpen,
    GraduationCap,
    Hammer,
    Calendar,
    Trees,
    Home,
    Image as ImageIcon,
    Navigation,
    MessageCircle,
    RotateCw,
    X,
    Send,
    CheckCircle2,
    AlertCircle,
    MoreVertical,
    MapPin,
    FileText,
    TrendingUp,
    ChevronLeft,
    ChevronRight,
    Play,
    ExternalLink,
    Utensils,
    Hash,
    Bookmark
} from 'lucide-react';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { AnalyticsLayout } from './AnalyticsLayout';
import { createPortal } from 'react-dom';
import { Community, InventoryItem, User } from '../types';
import { shareReportPdf, trackReportDownload } from "./api/reportDownloads";
import { usePropertyNotes, PropertyNote } from './api/usePropertyNotes';
import { PropertyNotesPopover } from './PropertyNotesPopover';
import { reportLogos, type ReportLogo } from './reportLogos';
import RohitLogo from '../assets/Rohit-Logo.png';
import HappyPlanetLogo from '../assets/HappyPlanetLogo.jpg';
import { getCommunityClusterName } from '../constants';
import { CommunityExplore } from './CommunityExplore';
import { CommunityPropertyMap } from './CommunityPropertyMap';
import { ReportDownloadDialog, ReportDataScope, ReportLayout, type ReportProgress } from './ReportDownloadDialog';
import { preparePdfProfilePhoto } from './pdfProfilePhoto';
import { AgentCard } from './AgentCard';
import { ListingGallery, GalleryImage, listingThumbnail } from './ListingGallery';
import { preloadPhotos } from './utils/photoPreload';
import { ListingMediaViewer } from './ListingMediaViewer';
import { loadListingGallery, useListingGallery } from './api/useListingGallery';
interface InventoryDetailProps {
  community: Community;
  onBack: () => void;
  initialExpandedPropertyId?: string;
  inventoryData: InventoryItem[]; // Changed: specific filtered data passed as prop
  currentUser?: User | null;
  favoriteKeySet?: Set<string>;
  onToggleFavorite?: (propertyId: string, dashboardType: 'INVENTORY') => void;
  hotlistKeySet?: Set<string>;
  onToggleHotlist?: (propertyId: string) => void;
  onPropertyLink?: (propertyId: string) => void;
  onCloseProperty?: () => void;
  initialResultsLayout?: 'list' | 'tiles' | 'map';
  initialStatusFilter?: InventoryItem['status'][];
  onResultsLayoutChange?: (layout: 'list' | 'tiles' | 'map') => void;
  highlightQuery?: string;
  onShareHotlist?: (regenerate?: boolean) => Promise<string>;
  onEmailHotlist?: (url: string, to: string, note: string) => Promise<void>;
  readOnlyShared?: boolean;
  allowMapView?: boolean;
  tilesOnly?: boolean;
  showSharedHotlistProfessionalCard?: boolean;
}

// --- Custom Dual Range Slider Component ---
  const DualRangeSlider = ({ min, max, step = 1, value, onChange, formatLabel }: {
  min: number,
  max: number,
  step?: number,
  value: [number, number],
  onChange: (val: [number, number]) => void,
  formatLabel: (v: number) => string
}) => {
  const [minVal, maxVal] = value;
  const range = useRef<HTMLDivElement>(null);

  // Convert to percentage
  const getPercent = (value: number) => Math.round(((value - min) / (max - min)) * 100);

  // Update the visual range bar
  useEffect(() => {
    if (range.current) {
      const minPercent = getPercent(minVal);
      const maxPercent = getPercent(maxVal);
      range.current.style.left = `${minPercent}%`;
      range.current.style.width = `${maxPercent - minPercent}%`;
    }
  }, [minVal, maxVal, min, max]);

  return (
    <div className="relative w-full py-5 select-none">
       {/* Track Background */}
       <div className="relative h-1.5 rounded-full bg-slate-200 dark:bg-slate-700">
          {/* Active Range */}
          <div
             ref={range}
             className="absolute h-1.5 rounded-full bg-emerald-500 z-10"
          />
       </div>

       {/* Left Thumb Input */}
       <input
         type="range"
         min={min}
         max={max}
         step={step}
         value={minVal}
         onChange={(event) => {
           const value = Math.min(+event.target.value, maxVal - step);
           onChange([value, maxVal]);
         }}
         className="absolute top-0 pointer-events-none appearance-none z-20 h-full w-full opacity-0 cursor-pointer [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:appearance-none"
         style={{ height: '0', top: '12px' }}
       />
       {/* Visual Left Thumb */}
       <div
         className="absolute top-2 w-5 h-5 bg-white border-2 border-emerald-500 rounded-full shadow-md z-30 pointer-events-none -ml-2.5"
         style={{ left: `${getPercent(minVal)}%` }}
       />

       {/* Right Thumb Input */}
       <input
         type="range"
         min={min}
         max={max}
         step={step}
         value={maxVal}
         onChange={(event) => {
           const value = Math.max(+event.target.value, minVal + step);
           onChange([minVal, value]);
         }}
         className="absolute top-0 pointer-events-none appearance-none z-20 h-full w-full opacity-0 cursor-pointer [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:appearance-none"
         style={{ height: '0', top: '12px' }}
       />
       {/* Visual Right Thumb */}
       <div
         className="absolute top-2 w-5 h-5 bg-white border-2 border-emerald-500 rounded-full shadow-md z-30 pointer-events-none -ml-2.5"
         style={{ left: `${getPercent(maxVal)}%` }}
       />

       {/* Labels */}
       <div className="flex justify-between mt-3 text-xs font-bold text-slate-500 dark:text-slate-400">
          <span>{formatLabel(minVal)}</span>
          <span>{formatLabel(maxVal)}</span>
       </div>
    </div>
  );
};

const MultiSelectDropdown = ({
  label,
  placeholder,
  options,
  values,
  onChange,
}: {
  label: string;
  placeholder: string;
  options: string[];
  values: string[];
  onChange: (vals: string[]) => void;
}) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const toggle = (opt: string) => {
    onChange(values.includes(opt) ? values.filter((v) => v !== opt) : [...values, opt]);
  };

  const remove = (opt: string) => {
    onChange(values.filter((v) => v !== opt));
  };

  const showScrollHint = options.length > 6;

  return (
    <div ref={ref} className="relative">
      <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">{label}</label>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="mt-1 w-full min-h-10 px-3 py-2 flex flex-wrap items-center gap-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none transition-shadow"
      >
        {values.length === 0 && <span className="text-slate-400">{placeholder}</span>}

        {values.map((v) => (
          <span
            key={v}
            className="flex items-center gap-1 bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white px-2 py-0.5 rounded-full text-xs font-semibold"
          >
            {v}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                remove(v);
              }}
              className="hover:text-emerald-500"
            >
              ×
            </button>
          </span>
        ))}

        <span className="ml-auto flex-shrink-0 text-slate-400">
          <svg className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </span>
      </button>

      {open && (
        <div className="absolute z-[80] mt-2 w-full max-h-72 overflow-y-auto overscroll-contain rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 shadow-2xl ring-1 ring-slate-900/5 dark:ring-white/10">
          {showScrollHint && (
            <div className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-400">
              Scroll for more options ↓
            </div>
          )}
          {options.map((opt) => (
            <label
              key={opt}
              className="flex items-center gap-3 px-4 py-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <input
                type="checkbox"
                checked={values.includes(opt)}
                onChange={() => toggle(opt)}
                className="accent-emerald-500"
              />
              <span className="truncate">{opt}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
};

// --- Icons ---
import { BedDouble, Bath, Heart, Ruler, Layers, StickyNote, Building2, Layers3, Sofa, DoorOpen, GraduationCap, Hammer, Calendar, Trees, Home, Image as ImageIcon, Navigation, MessageCircle, RotateCw, X, Send, CheckCircle2, AlertCircle, MoreVertical, MapPin, FileText, TrendingUp } from 'lucide-react';
import { formatPropertyStatusLabel, propertyStatusBadgeClass } from './utils/propertyStatusStyles';

const BedIcon = () => (
  <BedDouble className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mr-1.5" />
);

const BathIcon = () => (
  <Bath className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mr-1.5" />
);

const AreaIcon = () => (
  <Ruler className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mr-1.5" />
);


const getListPriceSavings = (
  item: Pick<InventoryItem, 'listPrice' | 'previousListPrice'>
) => {
  const current = Number(item.listPrice ?? 0);
  const previous = Number(item.previousListPrice ?? 0);

  if (
    !Number.isFinite(current) || !Number.isFinite(previous) || current <= 0 || previous <= 0) {  return null;
  }

  // Only return savings if current price is LOWER
  if (current >= previous) return null;

  return previous - current;
};

const PriceDeltaBadge = ({
  item,}: {  item: Pick<InventoryItem, 'listPrice' | 'previousListPrice'>; }) => {
  const savings = getListPriceSavings(item);
  if (savings === null) return null;

  return (
    <span className="inline-flex items-center rounded-md border border-red-600 bg-red-600 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-white shadow-sm">
      ▼ ${savings.toLocaleString()}
    </span>
  );
};

const formatTrackerDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
};

const formatTrackerTimestamp = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Timestamp unavailable'
    : new Intl.DateTimeFormat('en-CA', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZoneName: 'short',
      }).format(date);
};

const PriceTracker = ({ item }: { item: InventoryItem }) => {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [open]);
  const points = useMemo(() => {
    const raw = (item.priceHistory?.length
      ? item.priceHistory
      : [
          ...(item.previousListPrice ? [{ price: Number(item.previousListPrice), date: item.addedDate || item.lastTransactionUpdate || '', status: null }] : []),
          ...(item.listPrice ? [{ price: Number(item.listPrice), date: item.lastTransactionUpdate || item.addedDate || '', status: item.status }] : []),
        ])
      .filter((point) => Number.isFinite(Number(point.price)) && Number(point.price) > 0)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    return raw.filter((point, index) => index === 0 || Number(point.price) !== Number(raw[index - 1].price));
  }, [item]);

  const first = points[0];
  const latest = points[points.length - 1];
  const change = first && latest ? Number(latest.price) - Number(first.price) : 0;
  const min = Math.min(...points.map((point) => Number(point.price)));
  const max = Math.max(...points.map((point) => Number(point.price)));
  const chartPoints = points.map((point, index) => {
    const x = points.length === 1 ? 50 : 6 + (index / (points.length - 1)) * 88;
    const y = max === min ? 50 : 82 - ((Number(point.price) - min) / (max - min)) * 64;
    return `${x},${y}`;
  }).join(' ');

  return (
    <>
      <button
        type="button"
        onClick={(event) => { event.stopPropagation(); setOpen(true); }}
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-400 hover:bg-emerald-100 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
        title="View price history"
        aria-label={`View price history for ${item.address}`}
      >
        <TrendingUp className="h-4 w-4" aria-hidden="true" />
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-[120] flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby={`price-tracker-${item.id}`} onClick={(event) => event.stopPropagation()} onMouseDown={(event) => event.target === event.currentTarget && setOpen(false)}>
          <div className="max-h-[88vh] w-full overflow-hidden rounded-t-3xl border border-white/10 bg-white shadow-2xl sm:max-w-lg sm:rounded-3xl dark:bg-slate-900">
            <div className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-emerald-950 to-slate-900 px-5 py-4 text-white">
              <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-emerald-400/10 blur-2xl" />
              <button type="button" onClick={() => setOpen(false)} className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-300 transition hover:bg-white/20 hover:text-white" aria-label="Close price tracker"><X className="h-4 w-4" /></button>
              <div className="flex items-center gap-3 pr-9"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-400/15 ring-1 ring-emerald-300/20"><TrendingUp className="h-4 w-4 text-emerald-300" /></span><div className="min-w-0"><p className="text-[9px] font-black uppercase tracking-[0.24em] text-emerald-300">Price tracker</p><h2 id={`price-tracker-${item.id}`} className="truncate text-base font-black">{item.address}</h2><p className="truncate text-[11px] text-slate-400">{item.community}{item.model ? ` • ${item.model}` : ''}</p></div></div>
            </div>
            <div className="max-h-[calc(88vh-76px)] space-y-3 overflow-y-auto p-4">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800"><p className="text-[9px] font-black uppercase tracking-wider text-slate-400">Current</p><p className="mt-0.5 text-sm font-black text-slate-950 dark:text-white">${Number(latest?.price || item.listPrice || 0).toLocaleString()}</p></div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800"><p className="text-[9px] font-black uppercase tracking-wider text-slate-400">Original</p><p className="mt-0.5 text-sm font-black text-slate-950 dark:text-white">${Number(first?.price || item.listPrice || 0).toLocaleString()}</p></div>
                <div className={`rounded-xl p-3 ${change < 0 ? 'bg-rose-50 dark:bg-rose-500/10' : 'bg-emerald-50 dark:bg-emerald-500/10'}`}><p className="text-[9px] font-black uppercase tracking-wider text-slate-400">Net change</p><p className={`mt-0.5 text-sm font-black ${change < 0 ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-300'}`}>{change === 0 ? 'No change' : `${change > 0 ? '+' : '−'}$${Math.abs(change).toLocaleString()}`}</p></div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-950/40">
                <div className="flex items-center justify-between"><p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Pricing over time</p><span className="text-[10px] font-bold text-slate-400">{points.length} recorded</span></div>
                <div className="mt-2 flex items-center gap-4 text-[10px] font-semibold text-slate-500" aria-label="Chart legend"><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-slate-400" />Original price</span><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" />Latest price</span><span className="ml-auto text-slate-400">Range ${min === Infinity ? '—' : min.toLocaleString()}–${max === -Infinity ? '—' : max.toLocaleString()}</span></div>
                {points.length ? <><svg viewBox="0 0 100 100" className="mt-1 h-28 w-full overflow-visible" preserveAspectRatio="none" aria-label="Price history chart"><defs><linearGradient id={`price-fill-${item.id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10b981" stopOpacity=".24"/><stop offset="100%" stopColor="#10b981" stopOpacity="0"/></linearGradient></defs><path d={`M ${chartPoints} L 94,94 L 6,94 Z`} fill={`url(#price-fill-${item.id})`} /><polyline points={chartPoints} fill="none" stroke="#10b981" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />{chartPoints.split(' ').map((coords, index) => { const [cx, cy] = coords.split(','); return <circle key={index} cx={cx} cy={cy} r="2" fill={index === points.length - 1 ? '#10b981' : '#fff'} stroke={index === 0 ? '#64748b' : '#10b981'} strokeWidth="1.2" vectorEffect="non-scaling-stroke" />; })}</svg><div className="flex justify-between text-[9px] font-semibold text-slate-400"><span>{formatTrackerDate(first.date)}</span><span>{formatTrackerDate(latest.date)}</span></div></> : <div className="flex h-28 items-center justify-center text-xs text-slate-500">No pricing history is available yet.</div>}
              </div>
              <div><div className="mb-2 flex items-center justify-between"><p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Price events</p>{points.length > 3 && <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Scroll for all</span>}</div><div className="max-h-48 space-y-1.5 overflow-y-auto overscroll-contain pr-1">{[...points].reverse().map((point, index) => { const previous = points[points.length - index - 2]; const delta = previous ? Number(point.price) - Number(previous.price) : null; return <div key={`${point.date}-${index}`} className="flex items-center gap-2.5 rounded-lg border border-slate-100 px-3 py-2 dark:border-slate-800"><span className={`h-2 w-2 shrink-0 rounded-full ${index === 0 ? 'bg-emerald-500 ring-2 ring-emerald-100 dark:ring-emerald-500/20' : 'bg-slate-300 dark:bg-slate-600'}`} /><div className="min-w-0 flex-1"><div className="flex items-center gap-2"><p className="text-xs font-black text-slate-900 dark:text-white">${Number(point.price).toLocaleString()}</p>{point.status && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-400">{point.status}</span>}</div><p className="truncate text-[10px] text-slate-400">{formatTrackerTimestamp(point.date)}</p></div>{delta !== null && delta !== 0 && <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${delta < 0 ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'}`}>{delta > 0 ? '+' : '−'}${Math.abs(delta).toLocaleString()}</span>}</div>; })}</div></div>
              <p className="text-center text-[9px] text-slate-400">Recorded listing updates • Times shown in your local timezone</p>
            </div>
          </div>
        </div>, document.body)}
    </>
  );
};

const CollapsibleChartCard = ({ title, children, className = '', defaultOpen = true }: { title: string; children: React.ReactNode; className?: string; defaultOpen?: boolean }) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className={`bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden animate-slide-up delay-200 ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        className="flex w-full items-center justify-between gap-4 p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors"
        aria-expanded={isOpen}
      >
        <div>
          <p className="text-xs font-black uppercase tracking-widest dark:text-white">{title}</p>
        </div>
        <span className={`text-slate-400 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}>⌄</span>
      </button>
      {isOpen && <div className="space-y-6 border-t border-slate-100 p-4 dark:border-slate-700">{children}</div>}
    </div>
  );
};

const getPropertyClassBadge = (propertyClass?: string | null) => {
  const normalized = String(propertyClass ?? '').trim().toLowerCase();
  if (normalized === 'condo') return { label: 'C', title: 'Condo', className: 'border-sky-300 bg-sky-100 text-sky-700 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-200' };
  if (normalized === 'single family') return { label: 'SF', title: 'Single Family', className: 'border-emerald-300 bg-emerald-100 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200' };
  return null;
};

const PropertyClassBadge = ({ propertyClass }: { propertyClass?: string | null }) => {
  const badge = getPropertyClassBadge(propertyClass);
  if (!badge) return null;

  return (
    <span
      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-md border px-1.5 text-[10px] font-black uppercase leading-none tracking-wide ${badge.className}`}
      title={badge.title}
      aria-label={badge.title}
    >
      {badge.label}
    </span>
  );
};

const SortIcon = ({ active, direction }: { active: boolean; direction: 'asc' | 'desc' }) => (
  <svg className={`w-3 h-3 ml-1 transition-all transform ${active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-300 dark:text-slate-600 opacity-0 group-hover:opacity-100'} ${active && direction === 'desc' ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
  </svg>
);

// --- Animated SVG Pie Chart ---
const StatusPieChart = ({ data, onLegendClick, activeLabels = [] }: { data: { label: string; value: number; color: string }[]; onLegendClick?: (label: string) => void; activeLabels?: string[] }) => {
  const total = data.reduce((acc, item) => acc + item.value, 0);
  const radius = 40;
  const circumference = 2 * Math.PI * radius;

  let currentOffset = 0;

  const visibleSlices = data.filter((item) => item.value > 0);

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative h-24 w-24 flex-shrink-0 group">
        <svg viewBox="0 0 100 100" className="transform -rotate-90 w-full h-full drop-shadow-lg">
          {visibleSlices.map((item, index) => {
            const strokeDasharray = `${(item.value / total) * circumference} ${circumference}`;
            const strokeDashoffset = -currentOffset;
            currentOffset += (item.value / total) * circumference;

            return (
              <circle
                key={index}
                cx="50"
                cy="50"
                r={radius}
                fill="transparent"
                stroke={item.color}
                strokeWidth="12"
                strokeDasharray={strokeDasharray}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-700 ease-out hover:stroke-[14] cursor-pointer"
                style={{
                    transformOrigin: '50% 50%',
                    opacity: 0,
                    animation: `fadeIn 0.5s ease-out forwards ${index * 0.2}s`
                }}
              />
            );
          })}
        </svg>
        {/* Inner Text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-2xl font-semibold text-slate-900 dark:text-white leading-none animate-scale-in">{total}</span>
          <span className="text-[10px] text-slate-500 uppercase tracking-wide mt-1 animate-fade-in delay-200">Total</span>
        </div>
      </div>

      {/* Legend */}
      <div className="w-full min-w-0 space-y-2">
        {data.map((item, index) => (
          <button
            key={index}
            type="button"
            onClick={() => onLegendClick?.(item.label)}
            className={`flex w-full items-center rounded-lg px-2 py-1 text-left text-xs animate-slide-up transition-all ${onLegendClick ? 'cursor-pointer hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/60 dark:hover:bg-slate-700/70' : ''} ${activeLabels.includes(item.label) ? 'bg-emerald-50 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:ring-emerald-500/30' : ''}`}
            style={{ animationDelay: `${index * 100}ms` }}
            aria-pressed={activeLabels.includes(item.label)}
            title={onLegendClick ? `Filter by ${item.label}` : undefined}
          >
            <span className="w-3 h-3 rounded-full mr-2 shadow-sm flex-shrink-0" style={{ backgroundColor: item.color }}></span>
            <span className="mr-2 whitespace-nowrap text-[11px] font-medium text-slate-600 dark:text-slate-300">{item.label}</span>
            <span className="ml-auto flex-shrink-0 text-[11px] font-semibold text-slate-900 dark:text-white">
              {total > 0 ? Math.round((item.value / total) * 100) : 0}%
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};

// --- Responsive Price Histogram ---
const PriceHistogram = ({ data }: { data: number[] }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [hoveredBin, setHoveredBin] = useState<number | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const resizeObserver = new ResizeObserver((entries) => {
        if (!entries || entries.length === 0) return;
        const { width, height } = entries[0].contentRect;
        setDimensions({ width, height });
    });
    resizeObserver.observe(containerRef.current);
    return () => resizeObserver.disconnect();
  }, []);

  const bins = useMemo(() => {
      if (data.length === 0) return [];
      const min = Math.min(...data);
      const max = Math.max(...data);
      // Square root rule for bin count, clamped between 5 and 10 for display
      const binCount = Math.min(10, Math.max(5, Math.ceil(Math.sqrt(data.length))));
      const range = max - min;
      const step = range === 0 ? 10000 : range / binCount;

      const result = Array.from({ length: binCount }).map((_, i) => ({
          min: min + (i * step),
          max: min + ((i + 1) * step),
          count: 0
      }));

      data.forEach(p => {
          let idx = Math.floor((p - min) / step);
          if (idx >= binCount) idx = binCount - 1;
          result[idx].count++;
      });

      return result;
  }, [data]);

  if (data.length === 0) return <div className="text-gray-400 text-xs text-center p-12 bg-slate-50/50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800">No Data for Histogram</div>;

  const { width, height } = dimensions;
  const padding = { top: 20, right: 10, bottom: 40, left: 30 };

  if (width === 0) return <div ref={containerRef} className="w-full h-80 bg-slate-50/50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800" />;

  const maxCount = Math.max(...bins.map(b => b.count));
  const innerWidth = width - padding.left - padding.right;
  const barWidth = (innerWidth / bins.length) * 0.8; // 80% width for spacing
  const barGap = (innerWidth / bins.length) * 0.2;
  const scaleY = (val: number) => (height - padding.bottom) - (val / maxCount) * (height - padding.bottom - padding.top);

  // Y-axis ticks
  const yTicks = Array.from({ length: 5 }, (_, i) => Math.round(maxCount * (i / 4)));

  return (
      <div ref={containerRef} className="w-full h-80 relative font-sans select-none bg-slate-50/50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800 overflow-hidden">
          <svg width={width} height={height} className="w-full h-full">
              {/* Grid Lines */}
              {yTicks.map((val, i) => (
                  <g key={`grid-${i}`}>
                      <line
                          x1={padding.left} y1={scaleY(val)}
                          x2={width - padding.right} y2={scaleY(val)}
                          stroke="currentColor" strokeOpacity={0.1} strokeWidth="1" strokeDasharray="4 4"
                          className="text-slate-400"
                      />
                      <text x={padding.left - 5} y={scaleY(val)} dy="3" textAnchor="end" className="text-[9px] fill-slate-400 font-mono">
                          {val}
                      </text>
                  </g>
              ))}

              {/* Bars */}
              {bins.map((bin, i) => {
                  const x = padding.left + (i * (innerWidth / bins.length)) + barGap / 2;
                  const y = scaleY(bin.count);
                  const h = (height - padding.bottom) - y;

                  return (
                      <g key={i} onMouseEnter={() => setHoveredBin(i)} onMouseLeave={() => setHoveredBin(null)}>
                          <rect
                              x={x}
                              y={y}
                              width={barWidth}
                              height={h}
                              rx="3"
                              className={`transition-all duration-300 ${hoveredBin === i ? 'fill-emerald-400' : 'fill-emerald-600'} opacity-90`}
                          />
                          {/* X-axis Label (Every other bin if tight) */}
                          <text
                              x={x + barWidth / 2}
                              y={height - 15}
                              textAnchor="middle"
                              className="text-[9px] fill-slate-500 dark:fill-slate-400 font-medium"
                              style={{ display: width < 400 && i % 2 !== 0 ? 'none' : 'block' }}
                          >
                              ${(bin.min / 1000).toFixed(0)}k
                          </text>
                      </g>
                  );
              })}

              {/* Axis Labels */}
              <text x={width / 2} y={height - 3} textAnchor="middle" className="text-[10px] font-bold fill-slate-500 dark:fill-slate-400 uppercase tracking-widest">Price Range</text>
              <text x={10} y={height / 2} textAnchor="middle" transform={`rotate(-90, 10, ${height / 2})`} className="text-[10px] font-bold fill-slate-500 dark:fill-slate-400 uppercase tracking-widest">Count</text>
          </svg>

          {/* Tooltip */}
          {hoveredBin !== null && bins[hoveredBin] && (
               <div
                 className="absolute pointer-events-none z-50 bg-slate-900/95 dark:bg-black/95 backdrop-blur text-white text-xs rounded-lg p-2 shadow-xl border border-slate-700 transform -translate-x-1/2 -translate-y-full"
                 style={{
                     left: padding.left + (hoveredBin * (innerWidth / bins.length)) + (innerWidth / bins.length) / 2,
                     top: scaleY(bins[hoveredBin].count) - 10
                 }}
               >
                   <div className="font-bold text-center mb-1">{bins[hoveredBin].count} Homes</div>
                   <div className="text-[10px] text-slate-400 whitespace-nowrap text-center">
                       ${(bins[hoveredBin].min / 1000).toFixed(0)}k - ${(bins[hoveredBin].max / 1000).toFixed(0)}k
                   </div>
                   <div className="absolute bottom-[-4px] left-1/2 -translate-x-1/2 border-l-4 border-l-transparent border-r-4 border-r-transparent border-t-4 border-t-slate-900/95"></div>
               </div>
           )}
      </div>
  );
};

// --- Responsive Professional Scatter Plot Chart ---

const ceilToHalf = (value: number) => Math.ceil(value * 2) / 2;
const getEmbeddableFloorPlanUrl = (url?: string | null) => {
  if (!url) return null;

  try {
    // If already preview link, return as-is
    if (url.includes('/preview')) return url;


    // Extract file ID from Google Drive URL
    const match = url.match(/\/file\/d\/([^/]+)/);
    if (match && match[1]) {
      return `https://drive.google.com/file/d/${match[1]}/preview`;
    }

    return url; // fallback (non-drive links)
  } catch {
    return url;
  }
};


// --- Collapsible Row with Animations ---

const InventoryActionsMenu: React.FC<{
  isFavorite?: boolean;
  floorPlanUrl?: string;
  googleMapsUrl?: string;
  onOpenNotes: (anchorTop?: number) => void;
  onToggleFavorite?: () => void;
}> = ({ isFavorite = false, floorPlanUrl, googleMapsUrl, onOpenNotes, onToggleFavorite }) => {
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      const target = event.target as Node;
      if (ref.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setOpen(false);
    };
    const closeOnScroll = () => setOpen(false);
    document.addEventListener('mousedown', close);
    window.addEventListener('scroll', closeOnScroll, true);
    window.addEventListener('resize', closeOnScroll);
    return () => {
      document.removeEventListener('mousedown', close);
      window.removeEventListener('scroll', closeOnScroll, true);
      window.removeEventListener('resize', closeOnScroll);
    };
  }, [open]);

  const itemClass = 'flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-bold text-slate-600 transition hover:bg-slate-100 disabled:cursor-default disabled:opacity-60 disabled:hover:bg-transparent dark:text-slate-200 dark:hover:bg-slate-700 dark:disabled:hover:bg-transparent';
  const openMenu = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    setMenuPosition({ top: rect.bottom + 8, left: Math.max(12, rect.right - 224) });
    setOpen((value) => !value);
  };

  const menu = open && menuPosition ? createPortal(
    <div
      ref={ref}
      className="fixed z-[9999] w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-2xl dark:border-slate-700 dark:bg-slate-800"
      style={{ top: menuPosition.top, left: menuPosition.left }}
      onClick={(event) => event.stopPropagation()}
    >
      {/*<button type="button" className={itemClass} onClick={(event) => { event.stopPropagation(); setOpen(false); onOpenNotes(menuPosition.top); }}>*/}
      {/*  <StickyNote className="h-4 w-4 text-amber-500" /> Add Note*/}
      {/*</button>*/}
      {/*<button type="button" className={itemClass} disabled={isFavorite} onClick={(event) => { event.stopPropagation(); if (!isFavorite) onToggleFavorite?.(); setOpen(false); }}>*/}
      {/*  <Heart className={`h-4 w-4 text-rose-500 ${isFavorite ? 'fill-rose-500' : ''}`} /> {isFavorite ? 'Saved to Favorites' : 'Save to Favorites'}*/}
      {/*</button>*/}
      {googleMapsUrl && (
        <a className={itemClass} href={googleMapsUrl} target="_blank" rel="noopener noreferrer" onClick={(event) => { event.stopPropagation(); setOpen(false); }}>
          <MapPin className="h-4 w-4 text-sky-500" /> Open in Google Maps
        </a>
      )}
      {floorPlanUrl && (
        <a className={itemClass} href={floorPlanUrl} target="_blank" rel="noopener noreferrer" onClick={(event) => { event.stopPropagation(); setOpen(false); }}>
          <FileText className="h-4 w-4 text-violet-500" /> View Floor Plan
        </a>
      )}
    </div>,
    document.body
  ) : null;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label="Property actions"
        onClick={openMenu}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"      >
        <MoreVertical className="h-5 w-5" />
      </button>
      {menu}
    </>
  );
};

const InventoryRow: React.FC<{ item: InventoryItem; index: number; context: string; defaultOpen?: boolean; favoriteKeySet?:
        Set<string>; onToggleFavorite?: (propertyId: string, dashboardType: 'INVENTORY') => void; hotlistKeySet?: Set<string>; onToggleHotlist?: (propertyId: string) => void; onPropertyLink?: (propertyId: string) => void; currentUser?: User | null; hasNotes?: boolean; notes?: PropertyNote[]; onAddNote: (propertyId: string, note: string) => Promise<PropertyNote | null>; onUpdateNote: (noteId: string, note: string) => Promise<PropertyNote | null>; onDeleteNote: (noteId: string) => Promise<void>; }>
    = ({ item, index, context, defaultOpen = false, favoriteKeySet, onToggleFavorite, hotlistKeySet, onToggleHotlist, currentUser, hasNotes = false, notes = [], onAddNote, onUpdateNote, onDeleteNote, onPropertyLink }) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [viewFloorPlan, setViewFloorPlan] = useState(false);
  const [isNoteOpen, setIsNoteOpen] = useState(false);
  const [isInquiryOpen, setIsInquiryOpen] = useState(false);
  const [noteAnchorTop, setNoteAnchorTop] = useState<number>();
  const rowRef = useRef<HTMLTableRowElement>(null);

  useEffect(() => {
    if (defaultOpen && rowRef.current) {
         setTimeout(() => {
            rowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
         }, 300);
    }
  }, [defaultOpen]);

    const googleMapsUrl =
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${item.address}, ${context}`
      )}`;

    const floorPlanUrl = getEmbeddableFloorPlanUrl(item.floorPlanUrl) ?? item.floorPlanUrl ?? '';
    const inquiryEmail = currentUser?.email || '';
    const inquiryDefaults = getInventoryInquiryDefaults(item, currentUser);

    const InventoryDetailField = ({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: React.ReactNode }) => (
      <div className="flex items-start gap-3 rounded-lg border-slate-700/70 bg-slate-900/45 p-2">
        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-emerald-300 ring-1 ring-slate-700/70">
          <Icon className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">{label}</p>
          <div className="mt-0.5 text-xs font-semibold text-slate-100">{value}</div>
        </div>
      </div>
    );

    const builder = (item.propertyBuilder ?? '').toLowerCase();

    const builderLogo =
      builder.includes('rohit')
        ? RohitLogo
        : builder.includes('happy planet')
        ? HappyPlanetLogo
        : null;

    return (
        <React.Fragment>
          <tr
            ref={rowRef}
            onClick={(event) => { if (onPropertyLink) openInventoryListing(event, item.id, onPropertyLink); else setIsOpen(!isOpen); }}
            className={`
              group cursor-pointer transition-all duration-200 animate-slide-up
              ${isOpen ? 'bg-emerald-50/50 dark:bg-emerald-900/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800 hover:translate-x-1'}
              border-b border-slate-100 dark:border-slate-700 last:border-0
            `}
            style={{ animationDelay: `${index * 50}ms` }}
          >
            <td className="w-20 px-2 py-3">
              <div className="flex items-center gap-2">
                <label
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-white/80 opacity-70 ring-1 ring-slate-200 transition-all hover:scale-110 hover:opacity-100 hover:ring-orange-300 dark:bg-slate-900/80 dark:ring-slate-700"
                  title={hotlistKeySet?.has(item.id) ? 'Remove from Hotlist' : 'Save to Hotlist'}
                  onClick={(event) => event.stopPropagation()}
                >
                  <input
                    type="checkbox"
                    checked={hotlistKeySet?.has(item.id) ?? false}
                    onChange={() => onToggleHotlist?.(item.id)}
                    className="h-4 w-4 rounded border-slate-300 accent-orange-500"
                    aria-label={hotlistKeySet?.has(item.id) ? 'Remove from Hotlist' : 'Save to Hotlist'}
                  />
                </label>
                <button
                  type="button"
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-slate-500 transition-all duration-200 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-700 ${isOpen ? "rotate-180" : ""}`}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>

                {builderLogo && (
                    <div className="flex h-14 w-14 items-center justify-center p-1 dark:rounded-md dark:bg-white dark:shadow-sm dark:ring-1 dark:ring-slate-600">
                        <img src={builderLogo} alt={item.propertyBuilder}/>
                    </div>
                )}
              </div>
            </td>

            <td className="p-2">
                <span className={propertyStatusBadgeClass(item.status,     'w-20 justify-center py-2 text-xs')}>
                    {formatPropertyStatusLabel(item.status)}
                </span>
            </td>

            <td className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">{onPropertyLink && (
                    <a href={inventoryPropertyPath(item.id)} onClick={(event) => inventoryLinkClick(event, () => onPropertyLink(item.id))} className="hover:underline">
                      {item.address}
                    </a>
                  )}<a href={googleMapsUrl} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()} title="Open this property address in Google Maps (new tab)" className="rounded-sm underline decoration-transparent underline-offset-4 transition hover:text-emerald-700 hover:decoration-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:hover:text-emerald-300">{onPropertyLink ? 'Map' : item.address}</a>
                      <PropertyClassBadge propertyClass={item.propertyClass} />
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">{item.community}</div>
                </div>

              </div>
            </td>
            <td className="p-4 font-medium text-slate-700 dark:text-slate-200">
              <div className="font-semibold text-slate-900 dark:text-white">{floorPlanUrl ? (<a href={floorPlanUrl} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()} title="Open this model floor plan in a new tab" className="rounded-sm underline decoration-transparent underline-offset-4 transition hover:text-emerald-700 hover:decoration-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:hover:text-emerald-300">{item.model ?? '-'}</a>) : (item.model ?? '-')}</div>
              <div className="text-[10px] text-slate-600">{item.propertyBuilder}</div>
            </td>
            <td className="p-4 text-slate-600 dark:text-slate-300">
              <div className="font-semibold text-slate-800 dark:text-slate-200">{item.buildingType ?? 'Type unavailable'}</div>
              <div className="text-[10px] text-slate-400 font-bold">{item.propertyStyle}</div>
            </td>
            <td className="p-4 text-sm text-slate-600 dark:text-slate-300">{normalizeGarageType(item.garageType)}</td>
            {/*<td className="p-4 text-sm text-slate-600 dark:text-slate-300">{item.interiors ?? "—"}</td>*/}
            <td className="p-4 font-semibold text-slate-900 dark:text-white">
              <div className="flex items-start gap-2">
                <div className="flex flex-col items-start gap-1">
                  <span>${item.listPrice?.toLocaleString()}</span>
                  {item.condoFees ? <span className="text-[10px] font-bold text-slate-400">+ Condo: ${Number(item.condoFees).toLocaleString()}</span> : null}
                  <PriceDeltaBadge item={item} />
                </div>
                <PriceTracker item={item} />
              </div>
            </td>
            <td className="p-1">
                <div className="flex items-center gap-2">

                  {/* Left side stats */}
                  <div className="flex gap-4 text-xs font-medium text-slate-600 dark:text-slate-400">
                    <span className="flex items-center bg-slate-100 dark:bg-slate-700/50 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-600">
                      <BedIcon /> {ceilToHalf(item.beds)}
                    </span>

                    <span className="flex items-center bg-slate-100 dark:bg-slate-700/50 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-600">
                      <BathIcon /> {ceilToHalf(item.baths)}
                    </span>

                    <span className="flex items-center bg-slate-100 dark:bg-slate-700/50 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-600">
                      <AreaIcon /> {ceilToHalf(item.size)}
                    </span>

              <InventoryActionsMenu
                isFavorite={favoriteKeySet?.has(`INVENTORY:${item.id}`)}
                floorPlanUrl={floorPlanUrl}
                googleMapsUrl={googleMapsUrl}
                onOpenNotes={(anchorTop) => {
                  setNoteAnchorTop(anchorTop);
                  setIsNoteOpen(true);
                }}
                onToggleFavorite={() => onToggleFavorite?.(item.id, 'INVENTORY')}
              />

                </div>
                </div>
            </td>
          </tr>

          {/* Expanded Detail Row */}
    {isOpen && (
      <tr>
          <td colSpan={8} className="bg-slate-950">
            <div className="relative mx-4 my-3 rounded-2xl bg-slate-900/70 p-5 shadow-lg animate-expand">

              {/* Status Accent */}
              <span
                className={`absolute left-0 top-5 bottom-5 w-1 rounded-full ${
                  item.status === "Active"
                    ? "bg-emerald-400"
                    : item.status === "Pending"
                    ? "bg-amber-400"
                    : "bg-slate-500"
                }`}
              />

              <div className="grid gap-6 lg:grid-cols-[1fr_260px]">

                {/* Property Details */}
                <div>
                  <h3 className="mb-4 text-xs font-black uppercase tracking-[0.2em] text-slate-300">
                    Property Details
                  </h3>

                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <InventoryDetailField icon={Building2} label="Zero Lot Line" value={item.zeroLotLine == null ? "—" : item.zeroLotLine ? "Yes" : "No"} />
                    <InventoryDetailField icon={Calendar} label="Year Built" value={item.yearBuilt ?? "—"} />
                    <InventoryDetailField icon={DoorOpen} label="Side Entry" value={item.separateEntrance == null ? "—" : item.separateEntrance ? "Yes" : "No"} />
                    <InventoryDetailField icon={Home} label="Den Level" value={item.denLevel ?? "—"} />
                    <InventoryDetailField icon={Trees} label="Landscaped" value={formatBooleanLike(item.landscaped)} />
                    <InventoryDetailField icon={Hammer} label="Basement" value={item.basement || item.basementDevelopment ? [item.basement, item.basementDevelopment].filter(Boolean).join(" • ") : "—"} />
                    <InventoryDetailField icon={Layers3} label="Flooring" value={item.flooring ?? "—"} />
                    <InventoryDetailField icon={Sofa} label="Interior" value={item.interiors ?? "—"} />
                    <InventoryDetailField icon={GraduationCap} label="Jr High School" value={item.jrHighSchool ?? "—"} />
                    <InventoryDetailField icon={GraduationCap} label="Sr High School" value={item.srHighSchool ?? "—"} />

                  </div>
                </div>

                {/* Sidebar */}
                <div className="space-y-5">

                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
                      Possession
                    </p>

                    <p className="mt-2 text-sm font-small text-white">
                      {item.possession || "TBD"}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsInquiryOpen(true);
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition-all hover:bg-slate-100 active:scale-[0.98]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Inquire Now
                  </button>

                </div>

              </div>
            </div>
          </td>
      </tr>
    )}


        {isInquiryOpen && (
          <InventoryInquiryModal
            item={item}
            toEmail={inquiryEmail}
            initialValues={inquiryDefaults}
            onClose={() => setIsInquiryOpen(false)}
          />
        )}

        {isNoteOpen && (
          <PropertyNotesPopover
            propertyId={item.id}
            address={item.address}
            notes={notes}
            currentUserId={currentUser?.id}
            isSuperAdmin={currentUser?.role === 'SuperAdmin'}
            anchorTop={noteAnchorTop}
            onClose={() => setIsNoteOpen(false)}
            onAddNote={onAddNote}
            onUpdateNote={onUpdateNote}
            onDeleteNote={onDeleteNote}
          />
        )}

        </React.Fragment>
      );
    };

// --- Sorting Types ---
type SortKey = 'status' | 'address' | 'propertyStyle' | 'type' | 'garageType' | 'price' | 'size' | 'beds' | 'baths';
interface SortConfig {
  key: SortKey;
  direction: 'asc' | 'desc';
}

const inventoryFilterParam = (name: string) => `filter.${name}`;

const readInventoryFilterValues = (name: string): string[] => {
  if (typeof window === 'undefined') return [];
  return new URLSearchParams(window.location.search)
    .getAll(inventoryFilterParam(name))
    .map((value) => value.trim())
    .filter(Boolean);
};

const readInventoryFilterValue = (name: string): string => readInventoryFilterValues(name)[0] ?? '';

const readNumberFilterValues = (name: string): number[] => readInventoryFilterValues(name)
  .map(Number)
  .filter(Number.isFinite);

const readInventorySort = (): SortConfig | null => {
  const key = readInventoryFilterValue('sort') as SortKey;
  const direction = readInventoryFilterValue('direction');
  const validKeys: SortKey[] = ['status', 'address', 'propertyStyle', 'type', 'garageType', 'price', 'size', 'beds', 'baths'];
  return validKeys.includes(key) && (direction === 'asc' || direction === 'desc') ? { key, direction } : null;
};


type InquiryFormValues = {
  fullName: string;
  email: string;
  phone: string;
  preferredContact: string;
  timeline: string;
  homeType: string;
  message: string;
};

const getInventoryInquiryDefaults = (  item: InventoryItem,   currentUser?: User | null ): InquiryFormValues => ({
  fullName: currentUser?.fullName || currentUser?.name || '',
  email: currentUser?.email || '',
  phone: currentUser?.phoneNumber || currentUser?.phone || '',
  preferredContact: '',
  timeline: '',
  homeType: item.buildingType || item.propertyStyle || 'No preference',
  message: `Hi, I'd like more information about ${item.address} in ${item.community || 'this community'}.`,
});

const sendInventoryInquiry = async (item: InventoryItem, values: InquiryFormValues) => {
  const response = await fetch('/api/inquiries/inventory', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...values,
      property: {
        id: item.id,
        address: item.address,
        community: item.community,
        model: item.model,
        listPrice: item.listPrice,
        buildingType: item.buildingType,
        propertyStyle: item.propertyStyle,
        beds: item.beds,
        baths: item.baths,
        size: item.size,
        possession: item.possession,
      },
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || 'Unable to send inquiry right now.');
  }
  return data;
};

const InventoryInquiryModal: React.FC<{
  item: InventoryItem;
  toEmail?: string;
  initialValues: InquiryFormValues;
  onClose: () => void;
}> = ({ item, initialValues, onClose }) => {
  const [values, setValues] = useState<InquiryFormValues>(initialValues);
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const updateField = (field: keyof InquiryFormValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrorMessage('');
  };

  const submitInquiry = async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();

      const phoneDigits = values.phone.replace(/\D/g, "");

      if (phoneDigits.length !== 10 && phoneDigits.length !== 11) {
        setStatus("error");
        setErrorMessage(
          "Please enter a valid 10-digit Canadian or U.S. phone number."
        );
        return;
      }

      if (phoneDigits.length === 11 && !phoneDigits.startsWith("1")) {
        setStatus("error");
        setErrorMessage(
          "Please enter a valid Canadian or U.S. phone number."
        );
        return;
      }

      setStatus("sending");
      setErrorMessage("");

      try {
        await sendInventoryInquiry(item, values);
        setStatus("sent");
      } catch (error) {
        setStatus("error");
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Unable to send inquiry right now."
        );
      }
    };

  const fieldClass = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[13px] font-medium text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-blue-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100";  const labelClass = "text-[11px] font-black uppercase tracking-[0.16em] text-slate-500";
  const isSending = status === 'sending';

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4 py-6 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="inventory-inquiry-title"
    >
      <form
        onSubmit={submitInquiry}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-700 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-600">
              Property inquiry Form
            </p>
            <h2
              id="inventory-inquiry-title"
              className="mt-1 text-xl font-bold tracking-tight text-slate-950"
            >
              Request information
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Send your questions directly to the Radar team.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close inquiry form"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {status === 'sent' ? (
          <div className="px-6 py-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>

            <h3 className="mt-4 text-xl font-bold text-slate-950">
              Inquiry sent
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              Radar received your request and sent a confirmation email to{' '}
              <span className="font-semibold text-slate-700">{values.email}</span>.
            </p>

            <button
              type="button"
              onClick={onClose}
              className="mt-6 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              Close
            </button>
          </div>
        ) : (
          <div className="max-h-[calc(92vh-92px)] overflow-y-auto px-5 py-2">
            {/* Selected property */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    Selected property
                  </p>

                  <h4 className="mt-1 textsm font-bold text-slate-900">
                    {item.address} • {item.community}
                  </h4>
                </div>

                <p className="text-m font-bold text-slate-950">
                  ${Number(item.listPrice || 0).toLocaleString()}
                </p>

              </div>

            </div>

            {/* Form */}
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="block">
                {/*<span className={labelClass}>Full name *</span>*/}
                <input
                  required
                  disabled={isSending}
                  className={fieldClass}
                  value={values.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                  placeholder="Your full name*"
                />
              </label>

              <label className="block">
                {/*<span className={labelClass}>Email *</span>*/}
                <input
                  required
                  disabled={isSending}
                  type="email"
                  className={fieldClass}
                  value={values.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  placeholder="name@email.com *"
                />
              </label>

              <label className="block">
                  <input
                    required
                    disabled={isSending}
                    type="tel"
                    name="phone"
                    inputMode="tel"
                    autoComplete="tel"
                    className={fieldClass}
                    value={values.phone}
                    onChange={(e) => {
                      const cleaned = e.target.value.replace(/[^\d+().\-\s]/g, "");
                      updateField("phone", cleaned);
                    }}
                    placeholder="(555) 555-5555*"
                    pattern="^(\+1\s?)?(\(\d{3}\)|\d{3})[-.\s]?\d{3}[-.\s]?\d{4}$"
                    title="Please enter a valid Canadian or U.S. phone number"
                  />
                </label>

              <label className="block">
                <input
                  disabled={isSending}
                  className={fieldClass}
                  value={values.homeType}
                  onChange={(e) => updateField('homeType', e.target.value)}
                  placeholder="Home Type *"
                />
              </label>

                 <select
                      required
                      autoComplete="off"
                      name="preferredContactMethod"
                      disabled={isSending}
                      className={`${fieldClass} ${ !values.preferredContact ? "text-slate-400" : "text-slate-900"}`}
                      value={values.preferredContact}
                      onChange={(e) => updateField("preferredContact", e.target.value)}
                    >
                      <option value="" disabled>
                        Preferred Contact*
                      </option>
                      <option value="No preference">No preference</option>
                      <option value="Email">Email</option>
                      <option value="Phone">Phone</option>
                      <option value="Text message">Text message</option>
                    </select>

                <label className="block">
                    <select
                      required     autoComplete="off"
                      value={values.timeline}
                      onChange={(e) => updateField("timeline", e.target.value)}
                      className={`${fieldClass} ${
                        !values.timeline ? "text-slate-400" : "text-slate-900"
                      }`}
                    >
                      <option value="" disabled>
                        Possession Timeline*
                      </option>

                      <option value="Not sure yet">Not sure yet</option>
                      <option value="Immediately">Immediately</option>
                      <option value="1–3 months">1–3 months</option>
                      <option value="3–6 months">3–6 months</option>
                      <option value="6+ months">6+ months</option>
                    </select>
                </label>


            </div>

            <label className="mt-4 block">
              <span className={labelClass}>Message *</span>
              <textarea
                required
                disabled={isSending}
                rows={3}
                className={`${fieldClass} resize-y`}
                value={values.message}
                onChange={(e) => updateField('message', e.target.value)}
                placeholder="What would you like to know about this property?"
              />
            </label>

            {errorMessage && (
              <p className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {errorMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={isSending}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {isSending ? 'Sending inquiry…' : 'Send inquiry'}
            </button>

            <p className="mt-3 text-center text-[11px] leading-5 text-slate-400">
              Your details are used only to respond to this property inquiry.
            </p>
          </div>
        )}
      </form>
    </div>,
        document.body
      );
    };

const formatBooleanLike = (value?: string | boolean | null) => {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  const normalized = String(value).trim().toLowerCase();
  if (['true', 'yes', 'y', '1'].includes(normalized)) return 'Yes';
  if (['false', 'no', 'n', '0'].includes(normalized)) return 'No';
  return String(value);
};


const propertyTypeBadgeStyle = (buildingType?: string | null) => {
  const label = buildingType?.trim() || '';
  switch (label.toLowerCase()) {
    case 'detached single family':
    case 'detatched single family':
    case 'single family':
      return { Icon: House, color: '#275D91', label: 'Detached Single Family' };
    case 'half duplex':
      return { Icon: HousePlus, color: '#0F766E', label: 'Half Duplex' };
    case 'residential attached':
      return { Icon: PanelsTopLeft, color: '#7154A1', label: 'Residential Attached' };
    case 'townhouse':
      return { Icon: Building2, color: '#A36536', label: 'Townhouse' };
    default:
      return { Icon: House, color: '#1E293B', label };
  }
};

const PropertyTypePhotoBadge = ({
  buildingType,
  propertyStyle,
  interior,
}: {
  buildingType?: string | null;
  propertyStyle?: string | null;
  interior?: string | null;
}) => {
  if (!buildingType && !propertyStyle) return null;

  const { Icon, color, label } = propertyTypeBadgeStyle(buildingType);

return (
  <div className="pointer-events-none absolute left-2.5 top-2.5 z-20 flex max-w-[85%] flex-col items-start gap-1.5">
    <span className={`inline-flex max-w-full items-center gap-2 rounded-lg border border-white/20 px-3 py-1.5 text-[11px] font-semibold leading-tight tracking-tight text-white shadow-md backdrop-blur-md`} style={{ backgroundColor: `${color}f2` }}>
      <Icon className="h-4 w-4 shrink-0 text-white/90" strokeWidth={1.8} aria-hidden="true" />
        <span className="min-w-0 whitespace-nowrap">{[label].filter(Boolean).join(' · ')}</span>    </span>
    {/*{interior && (*/}
    {/*  <span className="inline-flex max-w-full items-center rounded-lg border border-white/15 bg-slate-800/75 px-3 py-1.5 text-[11px] font-medium leading-tight text-white shadow-sm backdrop-blur-md">*/}
    {/*    <span className="truncate">{interior}</span>*/}
    {/*  </span>*/}
    {/*)}*/}
  </div>
);
};



type GarageIconProps = {
  spaces?: 1 | 2 | 3;
  variant?: 'garage' | 'pad' | 'stall';
  className?: string;
};


const GarageIcon = ({
  spaces = 1,
  variant = 'garage',
  className = 'h-[24px] w-[32px]',
}: {
  spaces?: 1 | 2 | 3;
  variant?: 'garage' | 'pad' | 'stall';
  className?: string;
}) => {
  const isMulti = variant === 'garage' && spaces > 1;
  const width = spaces === 3 && variant === 'garage' ? 60 : spaces === 2 && variant === 'garage' ? 54 : 48;
  const stroke = spaces === 3 && variant === 'garage' ? 2.8 : spaces === 2 && variant === 'garage' ? 3.2 : 4;

  const common = {
    viewBox: `0 0 ${width} 40`,
    className,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: stroke,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };

  if (variant === 'stall') {
    return (
      <svg {...common}>
        <path d="M8 35 V7 Q8 5 11 5 H37 Q40 5 40 8 V35" />
        <path d="M5 35 H43" />
        <path d="M20 27 V12 H27 Q33 12 33 17 Q33 22 27 22 H20" />
      </svg>
    );
  }

  if (variant === 'pad') {
    return (
      <svg {...common}>
        <path d="M4 35 L11 9 M44 35 L37 9" />
        <path d="M6 35 H42" />
        <path d="M14 23 L18 14 H30 L34 23" />
        <rect x="12" y="23" width="24" height="10" rx="2" />
        <path d="M16 28 H19 M29 28 H32" />
      </svg>
    );
  }

  const gap = spaces === 3 ? 4 : spaces === 2 ? 4 : 0;
  const left = 8;
  const right = width - 8;
  const doorWidth = (right - left - gap * (spaces - 1)) / spaces;
  const center = width / 2;

  return (
    <svg {...common}>
      <path d={`M4 35 V13 L${center} 5 L${width - 4} 13 V35 H4 Z`} />
      {Array.from({ length: spaces }, (_, i) => {
        const x = left + i * (doorWidth + gap);
        return (
          <g key={i}>
            <rect x={x} y="18" width={doorWidth} height="17" rx="0.7" />
            <path d={`M${x} 23 H${x + doorWidth} M${x} 28 H${x + doorWidth}`} />
          </g>
        );
      })}
    </svg>
  );
};



function openInventoryListing(event: React.MouseEvent, propertyId: string, onOpen: (id: string) => void) {
  if (event.ctrlKey || event.metaKey) {
    window.open(inventoryPropertyPath(propertyId), '_blank', 'noopener,noreferrer');
  } else {
    onOpen(propertyId);
  }
}

function inventoryLinkClick(event: React.MouseEvent<HTMLAnchorElement>, onOpen: () => void) {
  event.stopPropagation();
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  onOpen();
}

const InventoryTile: React.FC<{ item: InventoryItem; currentUser?: User | null; inquiryEmail?: string; onPropertyLink?: (propertyId: string) => void; favoriteKeySet?: Set<string>; onToggleFavorite?: (propertyId: string, dashboardType: 'INVENTORY') => void; hotlistKeySet?: Set<string>; onToggleHotlist?: (propertyId: string) => void; hasNotes?: boolean; notes?: PropertyNote[]; onAddNote: (propertyId: string, note: string) => Promise<PropertyNote | null>; onUpdateNote: (noteId: string, note: string) => Promise<PropertyNote | null>; onDeleteNote: (noteId: string) => Promise<void>; }> = ({ item, currentUser, inquiryEmail = '', onPropertyLink, favoriteKeySet, onToggleFavorite, hotlistKeySet, onToggleHotlist, hasNotes = false, notes = [], onAddNote, onUpdateNote, onDeleteNote }) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const [isInquiryOpen, setIsInquiryOpen] = useState(false);
  const [isNoteOpen, setIsNoteOpen] = useState(false);
  const [noteAnchorTop, setNoteAnchorTop] = useState<number>();
  const inquiryDefaults = getInventoryInquiryDefaults(item, currentUser);

    return (
    <div
      role="button"
      tabIndex={0}
      onClick={(event) => { if (onPropertyLink) openInventoryListing(event, item.id, onPropertyLink); else setIsFlipped((flipped) => !flipped); }}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          if (onPropertyLink) onPropertyLink(item.id);
          else setIsFlipped((flipped) => !flipped);
        }
      }}
      className="group min-h-[250px] cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-[0_14px_35px_rgba(15,23,42,0.08)] ring-1 ring-white/70 transition-all hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_18px_35px_rgba(15,23,42,0.10)] focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:bg-none dark:ring-0"
      aria-pressed={isFlipped}
      aria-label={`${isFlipped ? 'Hide' : 'Show'} more details for ${item.address}`}
    >
      {!isFlipped ? (
        <>

        <div className="relative">
          <ListingGallery
            compact
            builderName={item.propertyBuilder}
            model={item.model}
            interior={item.interiors}
            address={item.address}
            photoHref={onPropertyLink ? inventoryPropertyPath(item.id) : undefined}
            onPhotoClick={() => {
              if (onPropertyLink) onPropertyLink(item.id);
              else setIsFlipped(true);
            }}
          />

          {/* Building Type + Interior - Top Left */}
          <PropertyTypePhotoBadge
            buildingType={item.buildingType}
            propertyStyle={item.propertyStyle}
            interior={item.interiors}
          />
        </div>

            <div className="mt-3 flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">

                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onToggleHotlist?.(item.id); }}
                  aria-pressed={hotlistKeySet?.has(item.id) ?? false}
                  aria-label={hotlistKeySet?.has(item.id) ? 'Remove from Hotlist' : 'Save to Hotlist'}
                  title={hotlistKeySet?.has(item.id) ? 'Remove from Hotlist' : 'Save to Hotlist'}
                  className={`group/hotlist inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:scale-105 hover:shadow-md active:scale-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 motion-reduce:transform-none motion-reduce:transition-none ${
                    hotlistKeySet?.has(item.id)
                      ? 'border-orange-200 bg-orange-50 text-orange-600 hover:bg-orange-100 dark:border-orange-500/40 dark:bg-orange-500/15 dark:text-orange-300'
                      : 'border-slate-200 bg-white text-slate-400 hover:border-orange-200 hover:bg-orange-50 hover:text-orange-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-orange-300'
                  }`}
                >
                  <Bookmark className={`h-4 w-4 transition-all duration-300 ease-out group-hover/hotlist:scale-110 ${hotlistKeySet?.has(item.id) ? 'fill-current scale-105' : 'fill-transparent'}`} aria-hidden="true" />
                </button>


                <span
                  className={`inline-flex rounded-full px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider shadow-sm ${
                    item.status === 'Active'
                      ? 'bg-emerald-700 text-white dark:bg-emerald-700 dark:text-white'
                      : 'bg-amber-600 text-white dark:bg-amber-600 dark:text-white'
                  }`}
                >
                  {item.status}
                </span>
              </div>



                <h2 className="mt-3 flex min-w-0 items-center gap-2 text-[17px] font-semibold leading-snug tracking-tight text-slate-950 dark:text-slate-100 sm:text-[18px]">


                  <span className="min-w-0 truncate">
                    {onPropertyLink ? (
                      <a href={inventoryPropertyPath(item.id)} onClick={(event) => inventoryLinkClick(event, () => onPropertyLink(item.id))} className="hover:underline">
                        {item.address}
                      </a>
                    ) : item.address}
                  </span>
                </h2>

              {(item.community) && <p className="text-xs text-slate-700 dark:text-slate-400">{[item.community].filter(Boolean).join(" • ")}</p>}

            </div>
                <div className="flex items-start gap-2 text-right">
                    <div className="flex items-start gap-2 text-right">
                        <div>
                            <p className="text-lg font-black text-slate-950 dark:text-white">
                                ${Number(item.listPrice || 0).toLocaleString()}
                            </p>

                    <PriceTracker item={item} />

                    <InventoryActionsMenu
                      isFavorite={favoriteKeySet?.has(`INVENTORY:${item.id}`)}
                      floorPlanUrl={floorPlanUrl}
                      googleMapsUrl={googleMapsUrl}
                      onOpenNotes={(anchorTop) => {
                        setNoteAnchorTop(anchorTop);
                        setIsNoteOpen(true);
                      }}
                      onToggleFavorite={() => onToggleFavorite?.(item.id, "INVENTORY")}
                    />
                  </div>

                            <div className="mt-1 flex flex-col items-end gap-2">
                                <PriceDeltaBadge item={item}/>

                            </div>
                        </div>
                    </div>
                </div>
            </div>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
          <div className="rounded-xl border border-slate-200/80 bg-white/90 p-2 shadow-sm dark:border-slate-700 dark:bg-slate-900"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Beds</p><p className="mt-0.5 font-bold text-slate-900 dark:text-white">{item.beds ?? '—'}</p></div>
          <div className="rounded-xl border border-slate-200/80 bg-white/90 p-2 shadow-sm dark:border-slate-700 dark:bg-slate-900"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Baths</p><p className="mt-0.5 font-bold text-slate-900 dark:text-white">{item.baths ?? '—'}</p></div>
          <div className="rounded-xl border border-slate-200/80 bg-white/90 p-2 shadow-sm dark:border-slate-700 dark:bg-slate-900"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Sqft</p><p className="mt-0.5 font-bold text-slate-900 dark:text-white">{item.size ? Number(item.size).toLocaleString() : '—'}</p></div>
        </div>



<div className="mt-1 flex w-full flex-wrap items-center gap-x-4 gap-y-2 border-slate-100 pt-3 text-[12px] dark:border-slate-800">

  {/* Garage - Left */}
  <div className="flex min-w-0 items-center gap-1.5">



<GarageIcon
  variant={/\bstall\b/i.test(item.garageType || '') ? 'stall' : /\bpad\b/i.test(item.garageType || '') ? 'pad' : 'garage'}
  spaces={/triple|tripple/i.test(item.garageType || '') ? 3 : /double/i.test(item.garageType || '') ? 2 : 1}
className="h-[26px] w-[36px] text-[#42658c] dark:text-slate-300"/>



    <span className="font-large">
      Garage
    </span>

    <span className="font-semibold">
      {normalizeGarageType(item.garageType)}
    </span>
      <br/>

  </div>

{/* Possession - Right, Full-Width Border */}
<div className="flex w-full min-w-0 items-center justify-end gap-2 border-t border-slate-200 pt-2.5 text-right dark:border-slate-700">

  <span className="inline-flex min-w-0 bold flex-wrap items-center justify-end gap-1.5 text-[12px] leading-5">
    <span className="font-semibold">
      {item.possession?.includes(':') ? `${item.possession.split(':')[0]}:` : item.possession || 'Possession TBD'}
    </span>

    {item.possession?.includes(':') && (


<span className="inline-flex items-center rounded-md  border-slate-300 px-2.5 py-0.5 text-[12px] font-bold shadow-sm dark:border-slate-600 dark:bg-slate-700 dark:text-white">
  {item.possession.split(':').slice(1).join(':').trim()}
</span>


    )}
  </span>
</div>


</div>



        </>
      ) : (
        <div>
          <div className="mb-4 flex items-center justify-end text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 ring-1 ring-emerald-100 dark:bg-emerald-500/10 dark:ring-emerald-500/20">
              <RotateCw className="h-3 w-3" aria-hidden="true" /> Tap to flip back
            </span>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4">
          {[
            ['Landscaped', formatBooleanLike(item.landscaped)],
            ['Basement', [item.basement, item.basementDevelopment].filter(Boolean).join(' — ') || '—'],
            ['Side Entry', formatBooleanLike(item.separateEntrance)],
            ['Den Level', item.denLevel || '—'],
            ['Zero Lot Line', formatBooleanLike(item.zeroLotLine)],
            ['Garage', normalizeGarageType(item.garageType)],
            ['Interior', item.interiors || '—'],
            ['Flooring', item.flooring || 'TBD'],
          ].map(([label, value]) => (
            <div key={label} className="space-y-1">
              <p className="text-[10px] font-black uppercase tracking-[0.15em] text-slate-400">
                {label}
              </p>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {value}
              </p>
            </div>
          ))}
          </div>
        </div>
      )}
      {isInquiryOpen && (
        <InventoryInquiryModal item={item} toEmail={inquiryEmail} initialValues={inquiryDefaults} onClose={() => setIsInquiryOpen(false)} />
      )}
      {isNoteOpen && (
        <PropertyNotesPopover
          propertyId={item.id}
          address={item.address}
          notes={notes}
          currentUserId={currentUser?.id}
          isSuperAdmin={currentUser?.role === 'SuperAdmin'}
          anchorTop={noteAnchorTop}
          onClose={() => setIsNoteOpen(false)}
          onAddNote={onAddNote}
          onUpdateNote={onUpdateNote}
          onDeleteNote={onDeleteNote}
        />
      )}
    </div>
  );
};

const PropertyShowcase: React.FC<{
  item: InventoryItem;
  currentUser?: User | null;
  isFavorite: boolean;
  isHotlisted: boolean;
  onBack: () => void;
  onToggleFavorite?: () => void;
  onToggleHotlist?: () => void;
}> = ({ item, currentUser, isFavorite, isHotlisted, onBack, onToggleFavorite, onToggleHotlist }) => {
  const [isInquiryOpen, setIsInquiryOpen] = useState(false);
  const floorPlanUrl = getEmbeddableFloorPlanUrl(item.floorPlanUrl) ?? item.floorPlanUrl ?? '';
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.address}, ${item.community}`)}`;
  const pricePerSqft = item.listPrice && item.size ? Math.round(Number(item.listPrice) / Number(item.size)) : null;
  const facts: Array<{ label: string; value: React.ReactNode; icon: React.ElementType }> = [
    { label: 'Bedrooms', value: item.beds ?? '—', icon: BedDouble },
    { label: 'Bathrooms', value: item.baths ?? '—', icon: Bath },
    { label: 'Interior', value: item.size ? `${Number(item.size).toLocaleString()} sq. ft.` : '—', icon: Ruler },
    { label: 'Garage', value: normalizeGarageType(item.garageType), icon: Home },
  ];
  const detailItems: Array<{ label: string; value: React.ReactNode; icon: React.ElementType }> = [
    { label: 'Property type', value: [item.buildingType, item.propertyStyle].filter(Boolean).join(' • ') || 'Not specified', icon: Building2 },
    { label: 'Model', value: item.model || 'Not specified', icon: Home },
    { label: 'Possession', value: item.possession || 'To be determined', icon: Calendar },
    { label: 'Year built', value: item.yearBuilt || 'Not specified', icon: Hammer },
    { label: 'Basement', value: [item.basement, item.basementDevelopment].filter(Boolean).join(' • ') || 'Not specified', icon: Layers3 },
    { label: 'Interior package', value: item.interiors || 'Not specified', icon: Sofa },
    { label: 'Flooring', value: item.flooring || 'Not specified', icon: Layers },
    { label: 'Landscaping', value: formatBooleanLike(item.landscaped), icon: Trees },
    { label: 'Side entrance', value: formatBooleanLike(item.separateEntrance), icon: DoorOpen },
    { label: 'Zero lot line', value: formatBooleanLike(item.zeroLotLine), icon: Building2 },
  ];

  return (
    <div className="min-h-screen bg-[#f6f7f9] pb-16 text-slate-950 dark:bg-slate-950 dark:text-white">
      <div className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3 sm:px-8 lg:px-10">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-2 text-xs font-black text-slate-600 transition hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-300">
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-base shadow-sm dark:border-slate-700 dark:bg-slate-800" aria-hidden="true">←</span>
            Back to listings
          </button>
          <div className="hidden items-center gap-2 text-[11px] font-bold text-slate-400 sm:flex">
            <span>Inventory</span><span>›</span><span>{item.community}</span><span>›</span><span className="max-w-48 truncate text-slate-700 dark:text-slate-200">{item.address}</span>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onToggleFavorite} aria-label={isFavorite ? 'Remove from saved properties' : 'Save property'} className={`flex h-9 w-9 items-center justify-center rounded-full border shadow-sm transition hover:-translate-y-0.5 ${isFavorite ? 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10' : 'border-slate-200 bg-white text-slate-500 hover:text-rose-500 dark:border-slate-700 dark:bg-slate-800'}`}><Heart className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} /></button>
            <button type="button" onClick={onToggleHotlist} className={`rounded-full border px-3 py-2 text-[10px] font-black uppercase tracking-wider shadow-sm transition ${isHotlisted ? 'border-orange-200 bg-orange-50 text-orange-600 dark:border-orange-500/30 dark:bg-orange-500/10' : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-800'}`}>{isHotlisted ? '★ In hotlist' : '☆ Add to hotlist'}</button>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-5 py-6 sm:px-8 lg:px-10">
        <section className="grid overflow-hidden rounded-[2rem] bg-slate-950 shadow-[0_24px_70px_rgba(15,23,42,0.18)] lg:grid-cols-[minmax(0,1.35fr)_minmax(340px,0.65fr)]">
          <div className="relative flex min-h-[390px] flex-col justify-between overflow-hidden p-6 text-white sm:p-9">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(16,185,129,0.35),transparent_35%),radial-gradient(circle_at_90%_80%,rgba(14,165,233,0.20),transparent_38%),linear-gradient(145deg,#020617,#0f2f2d_55%,#0f172a)]" />
            <div className="absolute -bottom-28 right-4 h-80 w-80 rounded-t-[5rem] border-[28px] border-white/[0.035]" />
            <Home className="absolute bottom-12 right-10 h-44 w-44 text-white/[0.035]" strokeWidth={1} />
            <div className="relative flex flex-wrap items-center gap-2">
              <span className={propertyStatusBadgeClass(item.status, 'px-3 py-1.5 text-[10px] shadow-lg')}>{formatPropertyStatusLabel(item.status)}</span>
              <PropertyClassBadge propertyClass={item.propertyClass} />
              {item.propertyBuilder && <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-slate-200 backdrop-blur">{item.propertyBuilder}</span>}
            </div>
            <div className="relative max-w-3xl">
              <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.22em] text-emerald-300"><MapPin className="h-3.5 w-3.5" /> {item.community}</p>
              <h1 className="mt-3 text-3xl font-black leading-tight tracking-tight sm:text-5xl">{item.address}</h1>
              <p className="mt-3 text-sm font-medium text-slate-300 sm:text-base">{[item.model, item.buildingType, item.propertyStyle].filter(Boolean).join(' • ')}</p>
              <div className="mt-7 grid max-w-2xl grid-cols-2 gap-2 sm:grid-cols-4">{facts.map(({ label, value, icon: Icon }) => <div key={label} className="rounded-2xl border border-white/10 bg-white/[0.08] p-3 backdrop-blur"><Icon className="h-4 w-4 text-emerald-300" /><p className="mt-2 text-[9px] font-black uppercase tracking-wider text-slate-400">{label}</p><p className="mt-0.5 truncate text-sm font-black">{value}</p></div>)}</div>
            </div>
          </div>

          <div className="flex flex-col justify-between border-t border-white/10 bg-white p-6 dark:bg-slate-900 lg:border-l lg:border-t-0 sm:p-8">
            <div>
              <div className="flex items-start justify-between gap-4"><div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Offered at</p><p className="mt-2 text-4xl font-black tracking-tight text-slate-950 dark:text-white">${Number(item.listPrice || 0).toLocaleString()}</p></div><PriceTracker item={item} /></div>
              <div className="mt-3 flex flex-wrap items-center gap-2"><PriceDeltaBadge item={item} />{pricePerSqft && <span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-black text-slate-500 dark:bg-slate-800 dark:text-slate-300">${pricePerSqft.toLocaleString()} / sq. ft.</span>}</div>
              <div className="my-6 h-px bg-slate-100 dark:bg-slate-800" />
              <div className="space-y-3 text-sm"><div className="flex justify-between gap-4"><span className="text-slate-400">Property ID</span><span className="font-bold">{item.id}</span></div><div className="flex justify-between gap-4"><span className="text-slate-400">Availability</span><span className="font-bold">{formatPropertyStatusLabel(item.status)}</span></div><div className="flex justify-between gap-4"><span className="text-slate-400">Possession</span><span className="text-right font-bold">{item.possession || 'Contact for details'}</span></div>{item.condoFees ? <div className="flex justify-between gap-4"><span className="text-slate-400">Condo fees</span><span className="font-bold">${Number(item.condoFees).toLocaleString()} / mo.</span></div> : null}</div>
            </div>
            <button type="button" onClick={() => setIsInquiryOpen(true)} className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-black text-white shadow-lg shadow-emerald-600/20 transition hover:-translate-y-0.5 hover:bg-emerald-700"><MessageCircle className="h-4 w-4" /> Schedule a private viewing</button>
          </div>
        </section>

        <div className="mt-7 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-6">
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
              <div className="flex items-center justify-between gap-4"><div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-600">At a glance</p><h2 className="mt-1 text-2xl font-black">Property details</h2></div><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300"><Building2 className="h-5 w-5" /></span></div>
              <div className="mt-7 grid gap-3 sm:grid-cols-2">{detailItems.map(({ label, value, icon: Icon }) => <div key={label} className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-600 shadow-sm ring-1 ring-slate-100 dark:bg-slate-800 dark:text-emerald-300 dark:ring-slate-700"><Icon className="h-4 w-4" /></span><div className="min-w-0"><p className="text-[9px] font-black uppercase tracking-wider text-slate-400">{label}</p><p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-100">{value}</p></div></div>)}</div>
            </section>

            <section className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300"><GraduationCap className="h-5 w-5" /></span><h2 className="mt-5 text-lg font-black">Schools nearby</h2><div className="mt-4 space-y-3"><div><p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Junior high</p><p className="mt-1 text-sm font-bold text-slate-700 dark:text-slate-200">{item.jrHighSchool || 'Contact us for school information'}</p></div><div><p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Senior high</p><p className="mt-1 text-sm font-bold text-slate-700 dark:text-slate-200">{item.srHighSchool || 'Contact us for school information'}</p></div></div></div>
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300"><MapPin className="h-5 w-5" /></span><h2 className="mt-5 text-lg font-black">Explore the location</h2><p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">View the property and discover its surrounding community.</p><a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 text-sm font-black text-emerald-700 transition hover:gap-3 dark:text-emerald-300">Open in Google Maps <span aria-hidden="true">↗</span></a></div>
            </section>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-6">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-lg shadow-emerald-600/20"><MessageCircle className="h-5 w-5" /></span>
              <p className="mt-5 text-[10px] font-black uppercase tracking-[0.2em] text-emerald-600">Your next move</p><h2 className="mt-1 text-xl font-black">Interested in this home?</h2><p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">Ask about availability, incentives, or arrange a private tour with a real estate professional.</p>
              <button type="button" onClick={() => setIsInquiryOpen(true)} className="mt-5 w-full rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200">Request property details</button>
              {floorPlanUrl && <a href={floorPlanUrl} target="_blank" rel="noopener noreferrer" className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-xs font-black text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"><FileText className="h-4 w-4" /> View floor plan</a>}
            </div>
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/80 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/10"><div className="flex gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-300" /><div><p className="text-xs font-black text-emerald-900 dark:text-emerald-100">Listing information</p><p className="mt-1 text-[11px] leading-5 text-emerald-800/70 dark:text-emerald-200/70">Details are based on the latest recorded inventory update. Confirm availability and specifications before purchase.</p></div></div></div>
          </aside>
        </div>
      </main>
      {isInquiryOpen && <InventoryInquiryModal item={item} toEmail={currentUser?.email || ''} initialValues={getInventoryInquiryDefaults(item, currentUser)} onClose={() => setIsInquiryOpen(false)} />}
    </div>
  );
};

const possessionOptions = ['<6 months', '6-12 months', '12months +'];

// Drop-in replacement for the existing PropertyShowcase component.
// Keep the imports and existing helpers from its parent file unchanged.
const PropertyShowcase: React.FC<{
  item: InventoryItem;
  currentUser?: User | null;
  isFavorite: boolean;
  isHotlisted: boolean;
  onBack: () => void;
  onToggleFavorite?: () => void;
  onToggleHotlist?: () => void;
}> = ({ item, currentUser, isFavorite, isHotlisted, onBack, onToggleFavorite, onToggleHotlist }) => {
  const [isInquiryOpen, setIsInquiryOpen] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [allDetailsVisible, setAllDetailsVisible] = useState(false);
  const [shareMessage, setShareMessage] = useState('');
  const [galleryOpen, setGalleryOpen] = useState(false);

  const { data: interiorMedia, loading: photosLoading, error: photosError, reload: reloadPhotos } = useListingGallery(item.model, item.interiors, item.propertyBuilder);
  const floorPlanDocumentUrl = item.floorPlanUrl || interiorMedia?.floorPlanUrl || '';
  const floorPlanUrl = getEmbeddableFloorPlanUrl(floorPlanDocumentUrl) ?? floorPlanDocumentUrl;
  const tour3dUrl = item.tour3dUrl || interiorMedia?.tourUrl || '';
  // Happy Planet Homes uses model photos; other builders require an interior match.
  // Never fall back to the legacy model-wide floorPlanPhotos collection.
  const galleryImages = useMemo(()=>[...new Set(interiorMedia?.galleries.flatMap(group => group.photos) || [])],[interiorMedia]);
  const preloadUrls=useMemo(()=>galleryImages.map(src=>listingThumbnail(src,960)),[galleryImages]);
  useEffect(()=>preloadPhotos(preloadUrls),[preloadUrls]);
  const mediaSlides: Array<{ type: 'photo' | 'floor-plan'; src: string; label: string }> = [
    ...galleryImages.map((src, index) => ({ type: 'photo' as const, src, label: `Property photo ${index + 1}` })),
    ...(floorPlanUrl ? [{ type: 'floor-plan' as const, src: floorPlanUrl, label: 'Floor plan' }] : []),
  ];
  const activeMedia = mediaSlides[activeImageIndex];
  const mediaCount = mediaSlides.length;

  useEffect(() => {
    setActiveImageIndex(0);
    setGalleryOpen(false);
    setAllDetailsVisible(false);
  }, [item.id, item.model, item.interiors, interiorMedia]);

  useEffect(() => {
    if (galleryOpen || galleryImages.length < 2 || activeMedia?.type !== 'photo') return;
    const timer = window.setInterval(() => {
      setActiveImageIndex(index => (index + 1) % mediaCount);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [galleryOpen, galleryImages.length, activeMedia?.type, mediaCount, item.id]);

  useEffect(() => {
    if (!galleryOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setGalleryOpen(false);
      if (event.key === 'ArrowRight' && mediaCount > 1) setActiveImageIndex(i => (i + 1) % mediaCount);
      if (event.key === 'ArrowLeft' && mediaCount > 1) setActiveImageIndex(i => (i - 1 + mediaCount) % mediaCount);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [galleryOpen, mediaCount]);

  const moveImage = (direction: number) => {
    if (mediaCount) setActiveImageIndex(index => (index + direction + mediaCount) % mediaCount);
  };
  const priceValue = Number(item.listPrice);
  const sizeValue = Number(item.size);
  const erpBonus = getErpBonus(item.listingNotes);
  const price = Number.isFinite(priceValue) && priceValue > 0
    ? `$${priceValue.toLocaleString('en-CA')}`
    : 'Price on request';
  const pricePerSqft = Number.isFinite(priceValue) && priceValue > 0 && Number.isFinite(sizeValue) && sizeValue > 0
    ? Math.round(priceValue / sizeValue)
    : null;
  const facts: Array<{ label: string; value: React.ReactNode; icon: React.ElementType }> = [
    { label: 'Bedrooms', value: item.beds ?? '—', icon: BedDouble },
    { label: 'Bathrooms', value: item.baths ?? '—', icon: Bath },
    { label: 'Size', value: sizeValue > 0 ? `${sizeValue.toLocaleString('en-CA')} sq. ft.` : '—', icon: Ruler },
    { label: 'Garage', value: normalizeGarageType(item.garageType) || '—', icon: Home },
  ];
  const detailItems: Array<{ label: string; value: React.ReactNode; icon: React.ElementType }> = [
    { label: 'Property Style', value: item.propertyClass, icon: Building2 },
    { label: 'Property type', value: item.buildingType, icon: Building2 },
    { label: 'Floors', value: item.propertyStyle?.trim() || item.floors, icon: Layers3 },
    { label: 'Model', value: item.model, icon: Home },
    { label: 'Builder', value: item.propertyBuilder, icon: Building2 },
    { label: 'Possession', value: item.possession, icon: Calendar },
    { label: 'Year built', value: item.yearBuilt, icon: Hammer },
    { label: 'Basement', value: [item.basement, item.basementDevelopment].filter(Boolean).join(' · '), icon: Layers3 },
    { label: 'Interior package', value: item.interiors, icon: Sofa },
    { label: 'Flooring', value: item.flooring, icon: Layers },
    { label: 'Landscaping', value: formatBooleanLike(item.landscaped), icon: Trees },
    { label: 'Side entrance', value: formatBooleanLike(item.separateEntrance), icon: DoorOpen },
    { label: 'Zero lot line', value: formatBooleanLike(item.zeroLotLine), icon: Building2 },
    { label: 'Occupancy', value: item.occupancy, icon: Calendar },
    { label: 'Appliances', value: formatBooleanLike(item.appliancesIncluded), icon: Utensils },
    { label: 'Block / lot', value: item.blockLot, icon: Hash },
  ];
  const visibleDetailsCount = 9;
  const shownDetails = allDetailsVisible ? detailItems : detailItems.slice(0, visibleDetailsCount);
  const featureBadges = [
    ['Side entrance', item.separateEntrance],
    ['Landscaped', item.landscaped],
    ['Appliances included', item.appliancesIncluded],
  ].filter(([, value]) => String(formatBooleanLike(value)).toLowerCase() === 'yes');

  const shareListing = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: `${item.address} | Radar`, url: window.location.href });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        setShareMessage('Link copied');
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setShareMessage('Unable to share automatically. Copy the URL from your browser.');
      }
    }
  };
  const requestViewing = () => setIsInquiryOpen(true);
  const actionButton = 'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2';
  const panel = 'rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-950/[0.025] dark:border-slate-800 dark:bg-slate-900';

  return (
    <div className="min-h-screen bg-[#f7f8f9] pb-28 text-slate-950 dark:bg-slate-950 dark:text-white lg:pb-16">
      <div className="border-b border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-7">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-lg px-1 py-2 text-sm font-semibold text-slate-600 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400">
            <span aria-hidden="true">←</span> Back to listings
          </button>
          <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-2 text-xs text-slate-400 md:flex">
            <span>Inventory</span><span>/</span><span>{item.community}</span><span>/</span><span className="max-w-48 truncate text-slate-700 dark:text-slate-200">{item.address}</span>
          </nav>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Share property" onClick={shareListing} className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"><ExternalLink className="h-4 w-4" /></button>
            {onToggleHotlist && <button type="button" onClick={onToggleHotlist} aria-pressed={isHotlisted} aria-label={isHotlisted ? 'Remove from hotlist' : 'Add to hotlist'} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2.5 text-xs font-semibold transition ${isHotlisted ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950' : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'}`}><Bookmark aria-hidden="true" className={`h-4 w-4 ${isHotlisted ? 'fill-current' : ''}`} /> <span className="hidden sm:inline">{isHotlisted ? 'In hotlist' : 'Add to hotlist'}</span></button>}
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-7 sm:pt-8">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400"><MapPin className="h-4 w-4" /> {item.community}</p>
            <h1 className="mt-1.5 text-3xl font-bold tracking-tight sm:text-4xl lg:text-[2.65rem]">{item.address}</h1>
          </div>
        </header>

        <section aria-label="Property gallery" className="overflow-hidden rounded-2xl bg-slate-900">
          <div className="relative h-[290px] sm:h-[420px] lg:h-[520px]">
            {activeMedia?.type === 'photo' && <GalleryImage key={activeMedia.src} src={activeMedia.src} width={960} eager showLoader alt={`${item.address} — ${activeMedia.label}`} className="h-full w-full object-cover" />}
            {activeMedia?.type === 'floor-plan' && <div className="h-full w-full bg-slate-100 p-3 sm:p-5"><iframe src={activeMedia.src} title={`${item.address} floor plan`} className="h-full w-full rounded-xl border-0 bg-white" /></div>}
            {!activeMedia && <div className="flex h-full items-center justify-center bg-gradient-to-br from-emerald-950 to-slate-900">{photosLoading && <CarouselLoader />}<div className="text-center text-slate-200"><Home className="mx-auto h-16 w-16 opacity-30" /><p className="mt-3 text-sm">{photosLoading ? 'Loading property photos…' : photosError || 'No matching property photos available.'}</p></div></div>}
            {activeMedia?.type === 'photo' && <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20" />}
            <div className="absolute left-4 top-4 flex gap-2"><span className="rounded-full bg-slate-950/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">{activeMedia?.type === 'floor-plan' ? 'Floor plan' : 'Property gallery'}</span>{mediaCount > 0 && <span className="rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-slate-900">{activeImageIndex + 1} / {mediaCount}</span>}</div>
            {mediaCount > 1 && <><button type="button" onClick={() => moveImage(-1)} aria-label="Previous image" className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-slate-950/65 text-xl text-white backdrop-blur hover:bg-slate-950">‹</button><button type="button" onClick={() => moveImage(1)} aria-label="Next image" className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-slate-950/65 text-xl text-white backdrop-blur hover:bg-slate-950">›</button></>}
            {mediaCount > 0 && <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 sm:p-5"><span className="max-w-[40%] truncate text-xs font-semibold text-white">{activeMedia?.label}</span><button type="button" onClick={() => setGalleryOpen(true)} className="rounded-lg border border-white/30 bg-slate-950/65 px-3 py-2 text-xs font-semibold text-white backdrop-blur hover:bg-slate-950">View gallery</button></div>}
          </div>
          {mediaCount > 1 && <div className="flex gap-2 overflow-x-auto bg-slate-950 p-2.5 sm:p-3">{mediaSlides.map((slide, index) => <button type="button" key={`${slide.type}-${index}`} onClick={() => setActiveImageIndex(index)} aria-label={`Show ${slide.label}`} aria-current={index === activeImageIndex ? 'true' : undefined} className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition sm:h-20 sm:w-28 ${index === activeImageIndex ? 'border-emerald-400' : 'border-transparent opacity-65 hover:opacity-100'}`}>{slide.type === 'photo' ? <GalleryImage src={slide.src} width={480} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center bg-slate-100 text-slate-700"><FileText className="h-6 w-6" /></span>}</button>)}</div>}
        </section>
        <div role={photosError ? 'alert' : 'status'} className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>{photosLoading ? 'Loading property photos…' : photosError || (galleryImages.length ? `${[item.model, item.propertyBuilder?.toLowerCase().trim() === 'happy planet homes' ? null : item.interiors].filter(Boolean).join(' · ')} · ${galleryImages.length} photos` : 'No matching property photos available.')}</span>
          {photosError && <button type="button" onClick={reloadPhotos} className="font-semibold text-emerald-700 underline dark:text-emerald-400">Retry photos</button>}
        </div>
        {shareMessage && <p role="status" className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">{shareMessage}</p>}

        <div className="mt-7 grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
          <div className="min-w-0 space-y-6">
           <div className={`${panel} grid grid-cols-2 gap-3 p-4 sm:grid-cols-4 sm:p-3`}>
          {facts.map(({ label, value, icon: Icon }) => (
            <div key={label} className="group flex items-start gap-3 rounded-xl p-3 transition-all duration-300 hover:-translate-y-1 hover:scale-[1.02] hover:bg-emerald-50 hover:shadow-lg dark:hover:bg-emerald-900/20 active:scale-95">
              <Icon className="h-5 w-5 shrink-0 text-emerald-700 transition-transform duration-300 group-hover:scale-125 dark:text-emerald-400" />
              <div><p className="text-[11px] text-slate-500">{label}</p><p className="mt-1 text-sm font-bold">{value}</p></div>
            </div>
          ))}
        </div>
            <nav aria-label="Property sections" className="flex gap-6 overflow-x-auto border-b border-slate-200 pb-3 text-xs font-semibold text-slate-500 dark:border-slate-800">
                <a href="#property-details" className="shrink-0 hover:text-emerald-700">Home details</a>{item.listingNotes && <a href="#property-notes" className="shrink-0 hover:text-emerald-700">Notes</a>}<a href="#property-schools" className="shrink-0 hover:text-emerald-700">Schools</a>{floorPlanDocumentUrl && <a href="#property-floor-plan" className="shrink-0 hover:text-emerald-700">Floor Plan</a>}{tour3dUrl && <a href="#property-3d-tour" className="shrink-0 hover:text-emerald-700">3D Tour</a>}</nav>
            {/*<section id="property-overview" className={`${panel} scroll-mt-24 p-6 sm:p-8`}><p className="text-[11px] font-bold uppercase tracking-[.16em] text-emerald-700 dark:text-emerald-400">Property overview</p><h2 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">Discover {item.model || 'this home'} in {item.community}</h2><p className="mt-4 text-sm leading-7 text-slate-600 dark:text-slate-300">{sizeValue > 0 ? `This property offers ${sizeValue.toLocaleString('en-CA')} sq. ft. of living space` : 'Explore this property and its available features'}{item.beds != null ? `, ${item.beds} bedroom${Number(item.beds) === 1 ? '' : 's'}` : ''}{item.baths != null ? `, and ${item.baths} bathroom${Number(item.baths) === 1 ? '' : 's'}` : ''}. {item.possession ? `Listed possession: ${item.possession}. ` : ''}Contact us to confirm current availability, pricing and included finishes.</p>{featureBadges.length > 0 && <div className="mt-5 flex flex-wrap gap-2">{featureBadges.map(([label]) => <span key={String(label)} className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">✓ {String(label)}</span>)}</div>}</section>*/}
            <section id="property-details" className={`${panel} scroll-mt-24 p-6 sm:p-8`}><div className="flex items-center justify-between gap-4"><div><p className="text-[11px] font-semibold uppercase tracking-[.16em] text-emerald-700 dark:text-emerald-400">Specifications</p><h2 className="mt-1.5 text-xl font-bold tracking-tight sm:text-2xl">Home details</h2></div><Building2 className="h-6 w-6 text-emerald-700 dark:text-emerald-400" /></div><dl className="mt-5 grid gap-x-8 sm:grid-cols-2">{shownDetails.map(({ label, value }) => <div key={label} className="flex justify-between gap-4 border-b border-slate-100 py-3.5 dark:border-slate-800"><dt className="text-sm text-slate-500 dark:text-slate-400">{label}</dt><dd className="max-w-[60%] break-words text-right text-sm font-semibold">{value === '' || value == null ? 'Not specified' : value}</dd></div>)}</dl>{detailItems.length > visibleDetailsCount && <button type="button" onClick={() => setAllDetailsVisible(value => !value)} aria-expanded={allDetailsVisible} className="mt-5 rounded-lg px-4 py-2.5 text-xs font-semibold bg-emerald-700 text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400 dark:focus-visible:ring-offset-slate-900">{allDetailsVisible ? 'Show fewer details' : `View all ${detailItems.length} details`}</button>}</section>
            {item.listingNotes && (
              <section id="property-notes" aria-labelledby="property-notes-heading" className={`${panel} scroll-mt-24 p-6 sm:p-8`}>
                <div className="flex items-center gap-3">
                  <span className="rounded-xl bg-emerald-50 p-3 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                    <FileText aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <h2 id="property-notes-heading" className="text-lg font-bold">Notes</h2>
                </div>
                <p className="mt-4 whitespace-pre-line break-words text-sm leading-7 text-slate-600 dark:text-slate-300">{formatListingNotes(item.listingNotes)}</p>
              </section>
            )}
            <section id="property-schools" className={`${panel} scroll-mt-24 p-6 sm:p-8`}>
              <div className="flex items-center gap-3">
                <span className="rounded-xl bg-sky-50 p-3 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300"><GraduationCap className="h-5 w-5" /></span>
                <div><h2 className="text-lg font-bold">Schools nearby</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">School assignments and eligibility should be independently verified.</p></div>
              </div>
              <dl className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
                {[['Junior high', item.jrHighSchool], ['Senior high', item.srHighSchool]].map(([label, value], index) => <div key={label} className="py-4 first:pt-0 last:pb-0"><dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{label}</dt><dd><SchoolTags value={value} category={index} /></dd></div>)}
              </dl>
            </section>
            <ListingMediaViewer key={item.id} floorPlanUrl={floorPlanDocumentUrl} tourUrl={tour3dUrl} address={item.address} />
            <details className={`${panel} p-5 text-xs`}><summary className="cursor-pointer font-semibold text-slate-700 dark:text-slate-200">Listing reference & disclaimer</summary><dl className="mt-4 space-y-3 text-slate-500 dark:text-slate-400"><div className="flex justify-between gap-3"><dt>Property ID</dt><dd className="break-all text-right font-mono">{item.id}</dd></div></dl><p className="mt-4 leading-5 text-slate-400">Information reflects recorded inventory data. Confirm specifications, school boundaries, pricing and availability before making a decision.</p></details>
          </div>
          <aside aria-label="Listing price and status" className="space-y-4 lg:sticky lg:top-6"><div className={`${panel} p-6 shadow-xl shadow-slate-900/[0.035]`}><div className="mb-4"><span className={propertyStatusBadgeClass(item.status, 'px-3 py-1 text-[11px]')}>{formatPropertyStatusLabel(item.status)}</span></div><div className="flex items-start justify-between gap-3"><div><p className="text-[11px] font-semibold uppercase tracking-[.16em] text-slate-400">Listing price</p><p className="mt-2 text-3xl font-bold tracking-tight">{price}</p></div><PriceTracker item={item} /></div>{erpBonus && (
              <p className="mt-3 inline-flex rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">{erpBonus}</p>
            )}<div className="my-6 border-t border-slate-100 dark:border-slate-800" /><div className="flex gap-3"></div>{item.condoFees != null && <p className="mt-4 text-xs text-slate-500">Condo fees: <span className="font-semibold text-slate-800 dark:text-slate-200">${Number(item.condoFees).toLocaleString('en-CA')} / month</span></p>}<button type="button" onClick={requestViewing} className={`${actionButton} mt-6 w-full bg-emerald-700 text-white shadow-lg shadow-emerald-600/15 hover:bg-emerald-800`}><MessageCircle className="h-4 w-4" /> Schedule a private viewing</button><ListingQuickActions item={item} isHotlisted={isHotlisted} onToggleHotlist={onToggleHotlist} />{floorPlanDocumentUrl && <a href={floorPlanDocumentUrl} target="_blank" rel="noopener noreferrer" className={`${actionButton} mt-3 w-full border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800`}><FileText className="h-4 w-4" /> View floor plan <ExternalLink className="h-3.5 w-3.5" /></a>}{tour3dUrl && <a href={tour3dUrl} target="_blank" rel="noopener noreferrer" className={`${actionButton} mt-3 w-full border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800`}><Play className="h-4 w-4" /> 3D virtual tour <ExternalLink className="h-3.5 w-3.5" /></a>}<p className="mt-4 text-center text-xs leading-5 text-slate-400">Ask about incentives, finishes and current availability.</p></div><div className="flex gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4 dark:border-emerald-900 dark:bg-emerald-950/30"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-300" /><p className="text-xs leading-5 text-emerald-900/80 dark:text-emerald-100/80">Photos show the matching home model and, where applicable, interior package. Confirm finishes and inclusions for this property.</p></div></aside>
        </div>
        <ListingAddressRow item={item} />
        <SimilarProperties key={item.id} propertyId={item.id} />
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-slate-700 dark:bg-slate-900/95 lg:hidden" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}><div className="min-w-0"><p className="truncate text-[11px] text-slate-500">{formatPropertyStatusLabel(item.status)} · {item.community}</p><p className="mt-0.5 text-lg font-bold">{price}</p></div><button type="button" onClick={requestViewing} className="shrink-0 rounded-xl bg-emerald-700 px-4 py-3 text-xs font-semibold text-white">Request viewing</button></div>

      {galleryOpen && activeMedia && <div role="dialog" aria-modal="true" aria-label="Property image gallery" className="fixed inset-0 z-50 flex flex-col bg-slate-950/98 text-white"><div className="flex items-center justify-between gap-3 px-4 py-3"><p className="truncate text-sm font-semibold">{item.address} · {activeImageIndex + 1} / {mediaCount}</p><button type="button" onClick={() => setGalleryOpen(false)} aria-label="Close gallery" className="rounded-lg border border-white/20 px-4 py-2 text-sm font-medium hover:bg-white/10">Close ✕</button></div><div className="relative flex min-h-0 flex-1 items-center justify-center px-12 pb-4">{activeMedia.type === 'photo' ? <GalleryImage src={activeMedia.src} width={1600} eager showLoader alt={`${item.address} — ${activeMedia.label}`} className="h-full w-full object-contain" /> : <iframe src={activeMedia.src} title="Floor plan full-screen preview" className="h-full w-full rounded-xl bg-white" />}{mediaCount > 1 && <><button type="button" aria-label="Previous gallery image" onClick={() => moveImage(-1)} className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-3 text-2xl hover:bg-white/20">‹</button><button type="button" aria-label="Next gallery image" onClick={() => moveImage(1)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-3 text-2xl hover:bg-white/20">›</button></>}</div></div>}
      {isInquiryOpen && <InventoryInquiryModal item={item} toEmail={currentUser?.email || ''} initialValues={getInventoryInquiryDefaults(item, currentUser)} onClose={() => setIsInquiryOpen(false)} />}
    </div>
  );
};


const formatListingNotes = (notes: string) => notes
  .toLowerCase()
  .replace(/(^|[.!?]\s+|\r?\n)([\s"'“‘(]*)(\p{L})/gu,
    (_, boundary, prefix, letter) => boundary + prefix + letter.toUpperCase())
  .replace(/\b(?:erp|ac|hvac|gst|mls)\b/gi, acronym => acronym.toUpperCase())
  .replace(/\bblack friday\b/gi, 'Black Friday');

const getErpBonus = (notes?: string | null) => {
  if (!notes || !/\bERP\s+bonus\b/i.test(notes)) return null;
  const match = notes.match(/\$\s*(\d[\d,]*(?:\.\d{1,2})?)\s*ERP\s+bonus\b|\bERP\s+bonus\s*(?:of\s+|[:–—-]\s*)?\$\s*(\d[\d,]*(?:\.\d{1,2})?)/i);
  const amount = Number((match?.[1] ?? match?.[2] ?? '').replace(/,/g, ''));
  const formatted = amount > 0 ? new Intl.NumberFormat('en-CA', {
    style: 'currency', currency: 'CAD', minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount) : null;
  return formatted ? `${formatted} ERP bonus` : 'ERP bonus';
};

const normalizeGarageType = (g?: string) => {
  if (!g) return 'None';

  const v = g.toLowerCase();
  const isAttached = v.includes('attach');
  const isDetached = v.includes('detach') || v.includes('detatch');

  if (v.includes('single') && isDetached) return 'Single Detached';
  if (v.includes('single') && isAttached) return 'Single Attached';

  if (v.includes('double') && isDetached) return 'Double Detached';
  if (v.includes('double') && isAttached) return 'Double Attached';

  if (v.includes('triple') && isDetached) return 'Triple Detached';
  if (v.includes('triple') && isAttached) return 'Triple Attached';
  if (v.includes('triple')) return 'Triple';
  if (v.includes('parking pad')) return 'Parking Pad';
  if (v.includes('surface')) return 'Surface';
  if (v.includes('stall')) return 'Stall';

  return 'None';
};

export const InventoryDetail: React.FC<InventoryDetailProps> = ({ community, onBack, initialExpandedPropertyId, inventoryData, currentUser, favoriteKeySet, onToggleFavorite, hotlistKeySet, onToggleHotlist, onPropertyLink, onCloseProperty, initialResultsLayout, initialStatusFilter, onResultsLayoutChange, highlightQuery, onShareHotlist, onEmailHotlist, readOnlyShared = false, allowMapView = true, showSharedHotlistProfessionalCard = false }) => {
  const [shareStatus, setShareStatus] = useState('');
  const [showHotlistShare, setShowHotlistShare] = useState(false);
  const [showHotlistActions, setShowHotlistActions] = useState(false);
  const [hotlistShareUrl, setHotlistShareUrl] = useState('');
  const [hotlistRecipient, setHotlistRecipient] = useState('');
  const [hotlistNote, setHotlistNote] = useState('I thought these properties could be a strong fit for you. Please take a look, and let me know which ones you would like to discuss.');
  const [hotlistShareBusy, setHotlistShareBusy] = useState(false);
  const [hotlistShareError, setHotlistShareError] = useState('');
  const [hotlistShareMode, setHotlistShareMode] = useState<'share-url' | 'email-pdf'>('share-url');
  const hotlistActionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showHotlistActions) return;
    const closeMenu = (event: MouseEvent) => {
      if (!hotlistActionsRef.current?.contains(event.target as Node)) setShowHotlistActions(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowHotlistActions(false);
    };
    document.addEventListener('mousedown', closeMenu);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeMenu);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [showHotlistActions]);

  const [listPageSize,setListPageSize]=useState<number|'all'>(25);
  const [tilePageSize,setTilePageSize]=useState<number|'all'>(20);

  const [currentPage, setCurrentPage] = useState(1);

    // State for Filters
  const [searchTerm, setSearchTerm] = useState(() => readInventoryFilterValue('search'));
  const [communityFilter, setCommunityFilter] = useState<string[]>(() => readInventoryFilterValues('community'));
  const [builderFilter, setBuilderFilter] = useState<string[]>(() => readInventoryFilterValues('builder'));
  const [statusFilter, setStatusFilter] = useState<string[]>(() => readInventoryFilterValues('status').length ? readInventoryFilterValues('status') : initialStatusFilter ?? []);
  const initialStatusFilterKey = initialStatusFilter?.join('|') ?? '';
  useEffect(() => {
    if (!readInventoryFilterValues('status').length) {
      setStatusFilter(initialStatusFilterKey ? initialStatusFilterKey.split('|') : []);
    }
  }, [initialStatusFilterKey]);
  const [typeFilter, setTypeFilter] = useState<string[]>(() => readInventoryFilterValues('type'));
  const [modelFilter, setModelFilter] = useState<string[]>(() => readInventoryFilterValues('model'));
  const [styleFilter, setStyleFilter] = useState<string[]>(() => readInventoryFilterValues('style'));
  const [garageFilter, setGarageFilter] = useState<string[]>(() => readInventoryFilterValues('garage'));
  const [possessionFilter, setPossessionFilter] = useState<string[]>(() => readInventoryFilterValues('possession'));
  const [bedFilter, setBedFilter] = useState<number[]>(() => readNumberFilterValues('beds'));
  const [bathFilter, setBathFilter] = useState<number[]>(() => readNumberFilterValues('baths'));
  const [sqftRange, setSqftRange] = useState<[number, number]>(() => {
    const minimum = Number(readInventoryFilterValue('minSqft'));
    const maximum = Number(readInventoryFilterValue('maxSqft'));
    return [Number.isFinite(minimum) && minimum >= 0 ? minimum : 0, Number.isFinite(maximum) && maximum > 0 ? maximum : 5000];
  });
  const [minPrice, setMinPrice] = useState(() => readInventoryFilterValue('minPrice'));
  const [maxPrice, setMaxPrice] = useState(() => readInventoryFilterValue('maxPrice'));
  const [showFilters, setShowFilters] = useState(false);
  const [showDownloadOptions, setShowDownloadOptions] = useState(false);
  const [isSharingPdf, setIsSharingPdf] = useState(false);
  const [mapToolbarTarget, setMapToolbarTarget] = useState<HTMLDivElement | null>(null);
  const [mapAmenityFilter, setMapAmenityFilter] = useState({ category: ['school', 'restaurant', 'mall', 'hospital', 'recreation'] as string[], search: '', visible: true });
  const [preferredResultsLayout, setResultsLayout] = useState<'list' | 'tiles' | 'map'>(() => initialResultsLayout || 'tiles');
  const resultsLayout = tilesOnly ? 'tiles' : preferredResultsLayout;
  const itemsPerPage=resultsLayout==='tiles'?tilePageSize:listPageSize;
  const setItemsPerPage=resultsLayout==='tiles'?setTilePageSize:setListPageSize;
  const pageSizeOptions:(number|'all')[]=resultsLayout==='tiles'?[6,12,20,24,'all']:[25,50,100,'all'];
  const changeResultsLayout = (layout: 'list' | 'tiles' | 'map') => {
    setResultsLayout(layout);
    onResultsLayoutChange?.(layout);
  };
  useEffect(() => {
    if (initialResultsLayout) setResultsLayout(initialResultsLayout);
  }, [initialResultsLayout]);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mobileResultsMedia = window.matchMedia('(max-width: 767px)');
    const syncMobileResultsLayout = () => {
      if (mobileResultsMedia.matches && !initialResultsLayout) changeResultsLayout('tiles');
    };
    syncMobileResultsLayout();
    mobileResultsMedia.addEventListener('change', syncMobileResultsLayout);
    return () => mobileResultsMedia.removeEventListener('change', syncMobileResultsLayout);
  }, [initialResultsLayout]);
  const { notesByPropertyId, notePropertyIdSet, addNote, updateNote, deleteNote } = usePropertyNotes();

  // State for Sorting
  const [sortConfig, setSortConfig] = useState<SortConfig | null>(() => readInventorySort());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const filterNames = ['search', 'community', 'builder', 'status', 'type', 'model', 'style', 'garage', 'possession', 'beds', 'baths', 'minSqft', 'maxSqft', 'minPrice', 'maxPrice', 'sort', 'direction'];
    filterNames.forEach((name) => params.delete(inventoryFilterParam(name)));

    const appendValues = (name: string, values: Array<string | number>) => values.forEach((value) => params.append(inventoryFilterParam(name), String(value)));
    if (searchTerm.trim()) params.set(inventoryFilterParam('search'), searchTerm.trim());
    appendValues('community', communityFilter);
    appendValues('builder', builderFilter);
    appendValues('status', statusFilter);
    appendValues('type', typeFilter);
    appendValues('model', modelFilter);
    appendValues('style', styleFilter);
    appendValues('garage', garageFilter);
    appendValues('possession', possessionFilter);
    appendValues('beds', bedFilter);
    appendValues('baths', bathFilter);
    if (sqftRange[0] !== 0) params.set(inventoryFilterParam('minSqft'), String(sqftRange[0]));
    if (sqftRange[1] !== 5000) params.set(inventoryFilterParam('maxSqft'), String(sqftRange[1]));
    if (minPrice !== '') params.set(inventoryFilterParam('minPrice'), minPrice);
    if (maxPrice !== '') params.set(inventoryFilterParam('maxPrice'), maxPrice);
    if (sortConfig) {
      params.set(inventoryFilterParam('sort'), sortConfig.key);
      params.set(inventoryFilterParam('direction'), sortConfig.direction);
    }

    const query = params.toString();
    const nextUrl = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) window.history.replaceState(window.history.state, '', nextUrl);
  }, [searchTerm, communityFilter, builderFilter, statusFilter, typeFilter, modelFilter, styleFilter, garageFilter, possessionFilter, bedFilter, bathFilter, sqftRange, minPrice, maxPrice, sortConfig, resultsLayout, initialExpandedPropertyId]);

  useEffect(() => {
    const restoreFiltersFromUrl = () => {
      setSearchTerm(readInventoryFilterValue('search'));
      setCommunityFilter(readInventoryFilterValues('community'));
      setBuilderFilter(readInventoryFilterValues('builder'));
      setStatusFilter(readInventoryFilterValues('status'));
      setTypeFilter(readInventoryFilterValues('type'));
      setModelFilter(readInventoryFilterValues('model'));
      setStyleFilter(readInventoryFilterValues('style'));
      setGarageFilter(readInventoryFilterValues('garage'));
      setPossessionFilter(readInventoryFilterValues('possession'));
      setBedFilter(readNumberFilterValues('beds'));
      setBathFilter(readNumberFilterValues('baths'));
      const minimumSqft = Number(readInventoryFilterValue('minSqft'));
      const maximumSqft = Number(readInventoryFilterValue('maxSqft'));
      setSqftRange([
        Number.isFinite(minimumSqft) && minimumSqft >= 0 ? minimumSqft : 0,
        Number.isFinite(maximumSqft) && maximumSqft > 0 ? maximumSqft : 5000,
      ]);
      setMinPrice(readInventoryFilterValue('minPrice'));
      setMaxPrice(readInventoryFilterValue('maxPrice'));
      setSortConfig(readInventorySort());
    };
    window.addEventListener('popstate', restoreFiltersFromUrl);
    return () => window.removeEventListener('popstate', restoreFiltersFromUrl);
  }, []);

  const builderOptions = useMemo(
    () => [...new Set(inventoryData.map((item) => item.propertyBuilder).filter((builder): builder is string => Boolean(builder)))].sort((a, b) => a.localeCompare(b)),
    [inventoryData]
  );

  const communityOptions = useMemo(
    () => [...new Set(inventoryData.map((item) => String(item.community ?? '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [inventoryData]
  );

  const statusOptions = useMemo(
    () => [...new Set(inventoryData.map((item) => item.status).filter(Boolean))],
    [inventoryData]
  );

  const homeTypeOptions = useMemo(
    () => [...new Set(inventoryData.map((item) => item.buildingType).filter(Boolean))],
    [inventoryData]
  );

  const modelTypeOptions = useMemo(
    () => [...new Set(inventoryData.map((item) => item.model).filter(Boolean))],
    [inventoryData]
  );

  const styleTypeOptions = useMemo(
    () => [...new Set(inventoryData.map((item) => item.propertyStyle).filter(Boolean))],
    [inventoryData]
  );

  const garageTypeOptions = useMemo(
    () => [...new Set(inventoryData.map((item) => normalizeGarageType(item.garageType)))],
    [inventoryData]
  );


  const bedOptions = useMemo(
    () => [...new Set(inventoryData.map((item) => item.beds).filter((beds): beds is number => beds !== null))].sort((a, b) => a - b),
    [inventoryData]
  );

  const bathOptions = useMemo(
    () => [...new Set(inventoryData.map((item) => item.baths).filter((baths): baths is number => baths !== null))].sort((a, b) => a - b),
    [inventoryData]
  );

  // --- Filtering & Sorting Logic ---
  const filteredInventory = useMemo(() => {
    // USE DATA FROM PROPS INSTEAD OF GLOBAL IMPORT
    let result = inventoryData || [];

    const normalizedSearchTerm = searchTerm.trim().toLowerCase();
    if (normalizedSearchTerm) {
      result = result.filter((item) => [
        item.address,
        item.community,
        item.propertyBuilder,
        item.model,
        item.buildingType,
        item.propertyStyle,
        item.status,
        item.possession,
        item.garageType,
      ].some((value) => String(value ?? '').toLowerCase().includes(normalizedSearchTerm)));
    }

    if (communityFilter.length) {
      result = result.filter(item => Boolean(item.community) && communityFilter.includes(item.community));
    }

    // 1. Builder Filter
    if (builderFilter.length) {
        result = result.filter(item => item.propertyBuilder !== null && item.propertyBuilder !== undefined && builderFilter.includes(item.propertyBuilder));
    }

    // 2. Status Filter
    if (statusFilter.length) {
        result = result.filter(item => statusFilter.includes(item.status));
    }

    // 3. Type Filter
    if (typeFilter.length) {
        result = result.filter(item => typeFilter.includes(item.buildingType));
    }

    // 4. Model / Style Filters
    if (modelFilter.length) {
      result = result.filter(item => item.model !== null && item.model !== undefined && modelFilter.includes(item.model));
    }

    if (styleFilter.length) {
      result = result.filter(item => item.propertyStyle !== null && item.propertyStyle !== undefined && styleFilter.includes(item.propertyStyle));
    }

    // 5. Garage Filter
    if (garageFilter.length) {
      result = result.filter(item => garageFilter.includes(normalizeGarageType(item.garageType)));
    }

    // 6. Possession Filter
    if (possessionFilter.length) {
      result = result.filter(item => possessionFilter.some(option => matchesPossessionTimeline(item.possession, option)));
    }

    // 7. Beds / Baths Filter
    if (bedFilter.length) {
      result = result.filter((item) => item.beds !== null && bedFilter.includes(item.beds));
    }

    if (bathFilter.length) {
      result = result.filter((item) => item.baths !== null && bathFilter.includes(item.baths));
    }

    // 8. Sqft Range Filter
    result = result.filter(item => item.size >= sqftRange[0] && item.size <= sqftRange[1]);


    // 9. Price Range Filter
if (minPrice !== '') {
  const min = Number(minPrice);
  result = result.filter(item => item.listPrice >= min);
}

if (maxPrice !== '') {
  const max = Number(maxPrice);
  result = result.filter(item => item.listPrice <= max);
}


    // 10. Sorting
    if (sortConfig) {
        result = [...result].sort((a, b) => {
            let aValue: any = '';
            let bValue: any = '';

            // Extract values based on sort key
            switch (sortConfig.key) {
                case 'price':
                    aValue = a.listPrice || 0;
                    bValue = b.listPrice || 0;
                    break;
                case 'size':
                    aValue = a.size || 0;
                    bValue = b.size || 0;
                    break;
                case 'beds':
                    aValue = a.beds || 0;
                    bValue = b.beds || 0;
                    break;
                case 'baths':
                    aValue = a.baths || 0;
                    bValue = b.baths || 0;
                    break;
                case 'status':
                    // Custom order: Available < Pending
                    const statusOrder = { 'Active': 1, 'Pending': 2 };
                    aValue = statusOrder[a.status as keyof typeof statusOrder] || 99;
                    bValue = statusOrder[b.status as keyof typeof statusOrder] || 99;
                    break;
                case 'address':
                    aValue = a.address.toLowerCase();
                    bValue = b.address.toLowerCase();
                    break;
                case 'propertyStyle':
                    aValue = (a.model ?? '').toLowerCase();
                    bValue = (b.model ?? '').toLowerCase();
                    break;
                case 'type':
                    aValue = a.buildingType.toLowerCase();
                    bValue = b.buildingType.toLowerCase();
                    break;
                case 'garageType':
                    aValue = a.garageType.toLowerCase();
                    bValue = b.garageType.toLowerCase();
                    break;
                default:
                    return 0;
            }

            if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
            if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
            return 0;
        });
    }

    return result;
  }, [searchTerm, communityFilter, builderFilter, statusFilter, typeFilter, modelFilter, styleFilter, garageFilter, possessionFilter, bedFilter, bathFilter, sqftRange, minPrice, maxPrice, sortConfig, inventoryData]);

    // --- Pagination Logic ---

  const hasActiveFilters = useMemo(() => {
    return (
      searchTerm.trim() !== '' ||
      communityFilter.length > 0 ||
      builderFilter.length > 0 ||
      statusFilter.length > 0 ||
      typeFilter.length > 0 ||
      modelFilter.length > 0 ||
      styleFilter.length > 0 ||
      garageFilter.length > 0 ||
      possessionFilter.length > 0 ||
      bedFilter.length > 0 ||
      bathFilter.length > 0 ||
      sqftRange[0] > 0 || sqftRange[1] < 5000 ||
      minPrice !== '' ||
      maxPrice !== ''
    );
  }, [searchTerm, communityFilter, builderFilter, statusFilter, typeFilter, modelFilter, styleFilter, garageFilter, possessionFilter, bedFilter, bathFilter, sqftRange, minPrice, maxPrice]);

  const effectiveItemsPerPage = itemsPerPage === 'all' ? Math.max(1, filteredInventory.length) : itemsPerPage;

  const totalPages = itemsPerPage === 'all' ? 1 : Math.max(1, Math.ceil(filteredInventory.length / effectiveItemsPerPage));

  const paginatedInventory = useMemo(() => {
    const start = (currentPage - 1) * effectiveItemsPerPage;
    const end = start + effectiveItemsPerPage;
    return filteredInventory.slice(start, end);
  }, [filteredInventory, currentPage, effectiveItemsPerPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, communityFilter, builderFilter, statusFilter, typeFilter, modelFilter, styleFilter, garageFilter, possessionFilter, bedFilter, bathFilter, sqftRange, minPrice, maxPrice, itemsPerPage]);

  useEffect(() => {
    setCurrentPage((page) => Math.min(page, totalPages));
  }, [totalPages]);


const renderPaginationControls = () => {
  if (resultsLayout === 'map') return null;

  const total = filteredInventory.length;
  const start = total === 0
    ? 0
    : (currentPage - 1) * effectiveItemsPerPage + 1;

  const end = Math.min(
    currentPage * effectiveItemsPerPage,
    total
  );

  const sortValue = sortConfig
    ? `${sortConfig.key}:${sortConfig.direction}`
    : 'default';

  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900 sm:px-5">

      {/* RESULTS COUNT */}
      <div className="flex items-center gap-2 text-[13px]">
        <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
          {start}–{end}
        </span>

        <span className="text-slate-400 dark:text-slate-500">
          of
        </span>

        <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-300">
          {total}
        </span>

        <span className="text-slate-500 dark:text-slate-400">
          properties
        </span>
      </div>

      {/* TOOLBAR CONTROLS */}
      <div className="flex flex-wrap items-center gap-2.5">

        {/* SORT */}
        <div className="relative">
          <select
            aria-label="Sort properties"
            value={sortValue}
            onChange={(event) => {
              const value = event.target.value;

              if (value === 'default') {
                setSortConfig(null);
              } else {
                const [key, direction] = value.split(':');

                setSortConfig({
                  key: key as SortKey,
                  direction: direction as 'asc' | 'desc'
                });
              }

              setCurrentPage(1);
            }}
            className="h-9 min-w-[155px] cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3 text-[12px] font-medium text-slate-700 shadow-sm outline-none transition-colors hover:border-slate-300 hover:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="default">Default order</option>
            <option value="price:asc">Price: Low to High</option>
            <option value="price:desc">Price: High to Low</option>
            <option value="size:desc">Size: Largest First</option>
            <option value="size:asc">Size: Smallest First</option>
            <option value="beds:desc">Most Bedrooms</option>
            <option value="baths:desc">Most Bathrooms</option>
            <option value="address:asc">Address: A–Z</option>
            <option value="address:desc">Address: Z–A</option>
            <option value="status:asc">Status: Active First</option>
            <option value="status:desc">Status: Pending First</option>
            <option value="propertyStyle:asc">Model: A–Z</option>
            <option value="type:asc">Property Type: A–Z</option>
            <option value="garageType:asc">Garage: A–Z</option>
          </select>
        </div>

        {/* DIVIDER */}
        <div className="hidden h-6 w-px bg-slate-200 dark:bg-slate-700 sm:block" />

        {/* ITEMS PER PAGE */}
        <div className="flex items-center gap-2">
          <span className="whitespace-nowrap text-[12px] font-medium text-slate-500 dark:text-slate-400">
            Per page
          </span>

          <select
            aria-label="Properties per page"
            value={itemsPerPage}
            onChange={(event) => {
              const value = event.target.value;

              setItemsPerPage(
                value === 'all' ? 'all' : Number(value)
              );

              setCurrentPage(1);
            }}
            className="h-9 cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[12px] font-semibold text-slate-700 shadow-sm outline-none transition-colors hover:border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size === 'all' ? 'All' : size}
              </option>
            ))}
          </select>
        </div>

        {/* DIVIDER */}
        <div className="hidden h-6 w-px bg-slate-200 dark:bg-slate-700 sm:block" />

        {/* PAGINATION */}
        <div className="flex items-center gap-1.5">

          {/* PREVIOUS */}
          <button
            type="button"
            onClick={() =>
              setCurrentPage((page) =>
                Math.max(1, page - 1)
              )
            }
            disabled={currentPage <= 1}
            aria-label="Previous page"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm transition-all duration-200 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-35 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          {/* PAGE NUMBER */}
          <div className="flex min-w-[65px] items-center justify-center gap-1.5 text-[12px] tabular-nums">
            <span className="font-bold text-slate-900 dark:text-white">
              {currentPage}
            </span>

            <span className="text-slate-400">
              /
            </span>

            <span className="font-medium text-slate-500 dark:text-slate-400">
              {totalPages}
            </span>
          </div>

          {/* NEXT */}
          <button
            type="button"
            onClick={() =>
              setCurrentPage((page) =>
                Math.min(totalPages, page + 1)
              )
            }
            disabled={currentPage >= totalPages}
            aria-label="Next page"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm transition-all duration-200 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-35 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

        </div>
      </div>
    </div>
  );
};



  // --- Sort Handler ---
  const toggleArrayFilter = <T,>(setter: React.Dispatch<React.SetStateAction<T[]>>, value: T) => {
    setter((current) => current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  };

  const handleSort = (key: SortKey) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  // --- Summary Statistics Calculation ---
  const stats = useMemo(() => {
    const total = filteredInventory.length;
    const active = filteredInventory.filter(i => i.status === 'Active').length;
    const pending = filteredInventory.filter(i => i.status === 'Pending').length;


    // Status Data for Chart
    const statusData = [
        { label: 'Active', value: active, color: '#10b981' },
        { label: 'Pending', value: pending, color: '#f59e0b' },

    ];

    // Type Data for Chart
        const COLOR_PALETTE = [
      '#ec4899', // pink
      '#3b82f6', // blue
      '#10b981', // emerald
      '#f59e0b', // amber
      '#8b5cf6', // violet
      '#ef4444', // red
      '#06b6d4', // cyan
      '#84cc16', // lime
    ];

    const typeCounts: Record<string, number> = {};
    filteredInventory.forEach(s => { typeCounts[s.buildingType] = (typeCounts[s.buildingType] || 0) + 1; });
    const typeLabels = typeFilter.length ? homeTypeOptions : Object.keys(typeCounts);
    const typeData = typeLabels.map((label, i) => ({
      label,
      value: typeCounts[label] || 0,
      color: COLOR_PALETTE[i % COLOR_PALETTE.length],
    }));


    // Garage Data for Chart


    const garageTypeCounts: Record<string, number> = {};
    filteredInventory.forEach(s => {
      const key = normalizeGarageType(s.garageType);
      garageTypeCounts[key] = (garageTypeCounts[key] || 0) + 1;
    });


    const garageLabels = garageFilter.length ? garageTypeOptions : Object.keys(garageTypeCounts);
    const garageTypeData = garageLabels.map((label, i) => ({
      label,
      value: garageTypeCounts[label] || 0,
      color: ['#22c55e', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#64748b'][i % 6]
    }));


    // Scatter Plot Data & Raw Prices for Histogram
    const prices: number[] = [];
    const scatterData = filteredInventory.map(item => {
        const p = parseInt(item.listPrice);
        if (!isNaN(p)) prices.push(p);
        return {
            x: item.size,
            y: p,
            label: item.model ?? 'Model unavailable',
            status: item.status
        };
    }).filter(d => !isNaN(d.x) && !isNaN(d.y) && d.y > 0);

    const avgPrice = prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : 0;

    return { total, active, pending, avgPrice, statusData, typeData, garageTypeData, scatterData, prices };
  }, [filteredInventory, garageFilter.length, garageTypeOptions, homeTypeOptions, typeFilter.length]);
const [confirmRegenerate, setConfirmRegenerate] = useState(false);
const reportBranding = useMemo(() => {
  switch (community.id) {
    case 'hotlist':
      return { title: 'My Hotlist', fileStem: 'RADARR_My_Hotlist' };
    case 'quick-possession':
      return { title: 'Quick Possession', fileStem: 'RADARR_Quick_Possession' };
    case 'hotlist-price-drops':
      return { title: 'Promotionals', fileStem: 'RADARR_Promotionals' };
    default:
      return { title: 'Inventory Report', fileStem: 'RADARR_Inventory' };
  }
}, [community.id]);

const buildInventoryPdf = async (reportItems: InventoryItem[] = filteredInventory, reportLayout: ReportLayout = resultsLayout === 'tiles' ? 'tiles' : 'list', reportProgress?: ReportProgress, logo: ReportLogo = 'radar') => {
  const logoImage = reportLogos[logo].image;
  // The PDF stack is large, so load it only when a report is requested.
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({
    orientation: reportLayout === 'tiles' ? 'portrait' : 'landscape',
    unit: 'mm',
    format: 'legal',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const margin = 14;
  const headerHeight = 28;
  const footerHeight = 12;

  const clusterName = getCommunityClusterName(community.id);
  const generatedAt = new Date();

  const generatedTimestamp = generatedAt.toLocaleString('en-CA', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  // jsPDF.text only accepts strings (or string arrays). User profile fields can
  // contain nulls or unexpected values from older sessions/API payloads, so do
  // not pass the raw values into the PDF renderer.
  const pdfHeaderText = (values: unknown[], fallback: string) => {
    for (const value of values) {
      if (typeof value === 'string' && value.trim()) {
        return value.trim();
      }

      if (typeof value === 'number' && Number.isFinite(value)) {
        return String(value);
      }
    }

    return fallback;
  };

  const userName = pdfHeaderText([currentUser?.name], 'Unknown User');
  const userPhone = pdfHeaderText([currentUser?.phoneNumber, currentUser?.phone], '');
  const userEmail = pdfHeaderText([currentUser?.email], '');
  const userTitle = pdfHeaderText([currentUser?.jobTitle, currentUser?.title], '');
  const profilePhoto = await preparePdfProfilePhoto(currentUser?.profilePhoto);

  const safeText = (value: unknown) => {
    if (value === null || value === undefined || value === '') return '—';
    return String(value);
  };

  const money = (value: unknown) => {
    const amount = Number(value);

    return Number.isFinite(amount) && amount > 0
      ? `$${amount.toLocaleString('en-CA')}`
      : '—';
  };

  const numberText = (value: unknown) => {
    const amount = Number(value);

    return Number.isFinite(amount)
      ? amount.toLocaleString('en-CA')
      : '—';
  };

  const dateText = (value: unknown) => {
    if (!value) return '—';

    const date = new Date(String(value));

    if (Number.isNaN(date.getTime())) return safeText(value);

    return date.toLocaleDateString('en-CA', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    });
  };

  const statusColor = (
    status?: string | null,
  ): [number, number, number] => {
    switch (String(status ?? '').trim().toLowerCase()) {
      case 'active':
        return [5, 150, 105];
      case 'pending':
        return [217, 119, 6];
      case 'sold':
        return [234, 88, 12];
      default:
        return [71, 85, 105];
    }
  };

  const normalizeStatus = (status?: string | null) => {
    const value = String(status ?? '').trim();
    return value || 'Unknown';
  };

  // Match the three home-type colors used by the tile-view ribbons so the
  // property-type cell carries the same visual key in the list view.
  const houseTypeRowStyle = (value: unknown) => {
    const normalized = String(value ?? '').trim().toLowerCase();

    if (normalized.includes('duplex')) return { sortKey: 'Half Duplex', fill: [217, 119, 6] as [number, number, number], text: [255, 255, 255] as [number, number, number] };
    if (normalized.includes('detached') || normalized.includes('single family')) {
      return { sortKey: 'Single Family', fill: [99, 102, 241] as [number, number, number], text: [255, 255, 255] as [number, number, number] };
    }
    if (normalized.includes('town') || normalized.includes('attached')) {
      return { sortKey: 'Townhouse', fill: [14, 165, 233] as [number, number, number], text: [255, 255, 255] as [number, number, number] };
    }

    return { sortKey: normalized || 'Other', fill: [248, 250, 252] as [number, number, number], text: [50, 50, 50] as [number, number, number] };
  };

    const promotionDeltaText = (
      item?: Pick<InventoryItem, 'listPrice' | 'previousListPrice'>
    ) => {
      if (community.id !== 'hotlist-price-drops' || !item) return null;

      const savings = getListPriceSavings(item);

      return savings === null ? null : `▼ ${money(savings)}`;
    };

  const addPageHeader = (reportTitle = 'Inventory Report') => {
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, headerHeight, 'F');

    const logoWidth = 40;
    const { width, height } = doc.getImageProperties(logoImage);
    const logoHeight = (height * logoWidth) / width;
    doc.addImage(logoImage, 'PNG', margin, (headerHeight - logoHeight) / 2, logoWidth, logoHeight);

    doc.setTextColor(255, 255, 255);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text(reportTitle, pageWidth / 2, 11, {
      align: 'center',
    });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(203, 213, 225);

    const formattedPhone = userPhone
      ? String(userPhone).replace(/\D/g, '').replace(/^(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3')
      : '';

    doc.text(
      [formattedPhone, userEmail].filter(Boolean).join('  •  '),
      pageWidth / 2,
      18,
      { align: 'center' },
    );

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);

    const agentTextRight = pageWidth - margin - 22;

    doc.text(userName, agentTextRight, 8, {
      align: 'right',
    });

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(203, 213, 225);
    doc.setFontSize(7.5);

    if (userTitle) {
      doc.text(userTitle, agentTextRight, 14, {
        align: 'right',
        maxWidth: 46,
      });
    }

    doc.text(generatedTimestamp, agentTextRight, 20, {
      align: 'right',
    });

    if (profilePhoto) {
      doc.addImage(profilePhoto, 'PNG', pageWidth - margin - 18, 5, 18, 18);
      doc.setDrawColor(255, 255, 255);
      doc.setLineWidth(0.6);
      doc.circle(pageWidth - margin - 9, 14, 9, 'S');
    } else {
      // Keep the agent identity slot visible even when an account has no photo
      // or its image is temporarily unavailable.
      doc.setFillColor(71, 85, 105);
      doc.setDrawColor(255, 255, 255);
      doc.setLineWidth(0.6);
      doc.circle(pageWidth - margin - 9, 14, 9, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(255, 255, 255);
      doc.text(userName.trim().charAt(0).toUpperCase() || 'A', pageWidth - margin - 9, 16.5, { align: 'center' });
    }
  };

  const addPageBackground = () => {
    doc.setFillColor(248, 250, 252);
    doc.rect(
      0,
      headerHeight,
      pageWidth,
      pageHeight - headerHeight,
      'F',
    );
  };

  const drawFooter = () => {
    const totalPages = doc.getNumberOfPages();

    for (let pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
      doc.setPage(pageNumber);

      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.25);

      doc.line(
        margin,
        pageHeight - footerHeight,
        pageWidth - margin,
        pageHeight - footerHeight,
      );

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);

      doc.text(
        'Prices, availability and property details are subject to change. Verify all information with Radar Support or a licensed real estate professional.',
        margin,
        pageHeight - 5,
        {
          maxWidth: pageWidth - margin * 2 - 35,
        },
      );

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(71, 85, 105);

      doc.text(
        `Page ${pageNumber} of ${totalPages}`,
        pageWidth - margin,
        pageHeight - 5,
        {
          align: 'right',
        },
      );
    }
  };

const getPdfBuilderLogo = (builder: InventoryItem['propertyBuilder']) => {
  const name = builder?.toLowerCase() || '';
  if (name.includes('rohit')) return RohitLogo;
  if (name.includes('happy planet')) return HappyPlanetLogo;
  return null;
};

const inventoryListingUrl = (item: InventoryItem) => {
  const url = new URL('/inventory', window.location.origin);
  url.search = new URLSearchParams({
    community: item.community || community.name,
    property: item.id,
    view: 'tiles',
  }).toString();
  return url.href;
};

const drawPdfPromotionBadge = (delta: string, x: number, y: number, centered = false) => {
  const amount = delta.replace(/^▼\s*/, '');
  const baseline = y + 3.05;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.3);
  const width = doc.getTextWidth(amount) + 5.5;
  const left = centered ? x - width / 2 : x;

  doc.setFillColor(220, 38, 38);
  doc.roundedRect(left, y, width, 4.5, 1.6, 1.6, 'F');
  doc.setTextColor(255, 255, 255);
  doc.text(amount, left + width - 1.8, baseline, { align: 'right' });
  doc.setFillColor(255, 255, 255);
  const arrowLeft = left + 1.5;
  doc.triangle(arrowLeft, baseline - 1.35, arrowLeft + 1.4, baseline - 1.35,
    arrowLeft + 0.7, baseline, 'F');
};

const tilePadding = 5;
const tilePhotoHeight = 25;
type TilePhoto = { data: string; modelFallback?: boolean };

const drawInventoryTile = (
  item: InventoryItem,
  x: number,
  y: number,
  width: number,
  height: number,
  photo: TilePhoto | null,
  badgeIcon: string | null,
) => {
  const padding = tilePadding;
  const right = x + width - padding;

  const builderName = safeText(item.propertyBuilder);
  const builderLogo = getPdfBuilderLogo(item.propertyBuilder);

  // ==============================
  // HELPERS
  // ==============================
  const compactText = (value: unknown, fallback = '—') => {
    const text = safeText(value);
    return text && text !== '—' ? text : fallback;
  };

  const yesNo = (value: unknown) => {
    if (
      value === true ||
      value === 1 ||
      String(value).toLowerCase() === 'true' ||
      String(value).toLowerCase() === 'yes' ||
      String(value) === '1'
    ) {
      return 'Yes';
    }

    return 'No';
  };

  // ==============================
  // CARD
  // ==============================
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);

  doc.roundedRect(
    x,
    y,
    width,
    height,
    2.5,
    2.5,
    'FD'
  );

  const status = normalizeStatus(item.status);
  const statusInk = statusColor(status);
  if (['active', 'pending'].includes(status.toLowerCase())) {
    doc.setFillColor(...statusInk);
    doc.roundedRect(x + 2, y + 4, 1.2, height - 8, 0.6, 0.6, 'F');
  }

  const textWidth = width - padding * 2;
  const drawFullWidthLine = (value: string, baseline: number, fontSize: number) => {
    doc.setFontSize(fontSize);
    const measuredWidth = doc.getTextWidth(value);
    if (measuredWidth > textWidth) doc.setFontSize(fontSize * textWidth / measuredWidth);
    doc.text(value, x + padding, baseline);
  };

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  drawFullWidthLine(safeText(item.address), y + 5.5, 9.5);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  drawFullWidthLine(safeText(item.community), y + 9.3, 7.3);

  const builderTop = y + 10;
  const statusTop = builderTop + 5.5;
  const statusLabel = status.toUpperCase();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  const statusWidth = Math.max(18, doc.getTextWidth(statusLabel) + 6);
  const [tintRed, tintGreen, tintBlue] = statusInk.map(channel => Math.round(channel + (255 - channel) * 0.88));
  doc.setFillColor(tintRed, tintGreen, tintBlue);
  doc.roundedRect(right - statusWidth, statusTop, statusWidth, 5.8, 2.9, 2.9, 'F');
  doc.setTextColor(...statusInk);
  doc.text(statusLabel, right - statusWidth / 2, statusTop + 3.9, { align: 'center' });

  const drawBuilderName = () => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.5);
    doc.setTextColor(71, 85, 105);
    const builderWidth = textWidth / 2;
    const nameWidth = doc.getTextWidth(builderName);
    if (nameWidth > builderWidth) doc.setFontSize(5.5 * builderWidth / nameWidth);
    doc.text(builderName, right, builderTop + 3.7, { align: 'right' });
  };

  if (builderLogo) {
    try {
      const image = doc.getImageProperties(builderLogo);
      const logoWidth = Math.min(11, 3.8 * image.width / image.height);
      const logoHeight = logoWidth * image.height / image.width;
      doc.addImage(builderLogo, image.fileType, right - logoWidth, builderTop, logoWidth, logoHeight);
    } catch {
      drawBuilderName();
    }
  } else {
    drawBuilderName();
  }

  const priceLeft = x + padding;
  const priceBaseline = y + 16.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(2, 6, 23);
  doc.text(money(item.listPrice), priceLeft, priceBaseline);

  const promotionDelta = promotionDeltaText(item);
  if (promotionDelta) drawPdfPromotionBadge(promotionDelta, priceLeft, priceBaseline + 1.2);
  const erpBonus = getErpBonus(item.listingNotes);
  if (erpBonus) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(6, 95, 70);
    drawFullWidthLine(erpBonus, y + (promotionDelta ? 26.4 : 21.5), 6.5);
  }


  const photoY = y + 28;
  const photoWidth = width - padding * 2;
  if (photo) {
    doc.addImage(photo.data, 'JPEG', x + padding, photoY, photoWidth, tilePhotoHeight);
    if (photo.modelFallback) {
      doc.setFillColor(15, 23, 42);
      doc.rect(x + padding, photoY + tilePhotoHeight - 4, 19, 4, 'F');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.8);
      doc.setTextColor(255, 255, 255);
      doc.text('Model photo', x + padding + 1.5, photoY + tilePhotoHeight - 1.2);
    }
  } else {
    doc.setFillColor(241, 245, 249);
    doc.rect(x + padding, photoY, photoWidth, tilePhotoHeight, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text('Photo unavailable', x + width / 2, photoY + tilePhotoHeight / 2, { align: 'center' });
  }

  const { color, label } = propertyTypeBadgeStyle(item.buildingType);
  if (label) {
    const iconSpace = badgeIcon ? 5 : 0;
    const badgeX = x + padding + 2;
    const badgeY = photoY + 2;
    const maxBadgeWidth = photoWidth - 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    const labelWidth = doc.getTextWidth(label);
    const maxLabelWidth = maxBadgeWidth - iconSpace - 4;
    if (labelWidth > maxLabelWidth) doc.setFontSize(6.2 * maxLabelWidth / labelWidth);
    const badgeWidth = doc.getTextWidth(label) + iconSpace + 4;
    doc.setFillColor(color);
    doc.roundedRect(badgeX, badgeY, badgeWidth, 5.8, 2.9, 2.9, 'F');
    if (badgeIcon) doc.addImage(badgeIcon, 'PNG', badgeX + 2, badgeY + 1.3, 3.2, 3.2);
    doc.setTextColor(255, 255, 255);
    doc.text(label, badgeX + 2 + iconSpace, badgeY + 3.7);
  }

  const metricY = photoY + tilePhotoHeight + 2;
  const metricGap = 2;

  const metricWidth =
    (width - padding * 2 - metricGap * 2) / 3;

  const metrics = [
    {
      label: 'BEDS',
      value: safeText(item.beds),
      color: [8, 145, 178] as [number, number, number]
    },
    {
      label: 'BATHS',
      value: safeText(item.baths),
      color: [2, 132, 199] as [number, number, number]
    },
    {
      label: 'SQFT',
      value: item.size
        ? numberText(item.size)
        : '—',
      color: [79, 70, 229] as [number, number, number]
    }
  ];

  metrics.forEach((metric, index) => {
    const metricX =
      x +
      padding +
      index * (metricWidth + metricGap);

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(224, 242, 254);
    doc.setLineWidth(0.35);

    doc.roundedRect(
      metricX,
      metricY,
      metricWidth,
      12.5,
      1.2,
      1.2,
      'FD'
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.3);
    doc.setTextColor(...metric.color);

    doc.text(
      metric.label,
      metricX + metricWidth / 2,
      metricY + 4.5,
      {
        align: 'center'
      }
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(15, 23, 42);

    doc.text(
      metric.value,
      metricX + metricWidth / 2,
      metricY + 9.6,
      {
        align: 'center',
        maxWidth: metricWidth - 2
      }
    );
  });

    // ==============================
// DETAIL SECTION
//
// Interior   | Flooring      | Landscape
// Garage     | Basement      | Side Entry
// Den Level  | Zero Lot Line |
// ==============================

const detailY = metricY + 15.5;

// 3 columns
const detailColumns = 3;

// Horizontal space between columns
const detailGapX = 3;

// Vertical space between rows
const detailGapY = 2;

// Width of each detail column
const detailWidth =
  (
    width -
    padding * 2 -
    detailGapX * (detailColumns - 1)
  ) / detailColumns;

// Reserve space at bottom for possession
const possessionAreaHeight = 7;

// Bottom limit for detail section
const detailBottomLimit =
  y + height - possessionAreaHeight - padding;

// Total room available
const availableDetailHeight =
  detailBottomLimit - detailY;

// 8 items / 3 columns = 3 rows
const detailRows = 3;

// Height allocated to each row
const detailHeight =
  (
    availableDetailHeight -
    detailGapY * (detailRows - 1)
  ) / detailRows;

const details = [
      {
    label: 'MODEL',
    value: compactText(item.model)
  },
  {
    label: 'INTERIOR',
    value: compactText(item.interiors)
  },
  {
    label: 'FLOORING',
    value: compactText(item.flooring)
  },
  {
    label: 'LANDSCAPE',
    value: yesNo(item.landscaped)
  },

  {
    label: 'GARAGE',
    value: compactText(
      normalizeGarageType(item.garageType)
    )
  },
  {
    label: 'BASEMENT',
    value: compactText(
      [
        item.basement,
        item.basementDevelopment
      ]
        .filter(Boolean)
        .join(' • ')
    )
  },
  {
    label: 'SIDE ENTRY',
    value: yesNo(item.separateEntrance)
  },

  {
    label: 'DEN LEVEL',
    value: compactText(item.denLevel)
  },
  {
    label: 'ZERO LOT LINE',
    value: yesNo(item.zeroLotLine)
  }
];

details.forEach((detail, index) => {
  // 0,1,2 -> first row
  // 3,4,5 -> second row
  // 6,7   -> third row
  const column = index % detailColumns;
  const row = Math.floor(index / detailColumns);

  const detailX =
    x +
    padding +
    column * (detailWidth + detailGapX);

  const currentY =
    detailY +
    row * (detailHeight + detailGapY);

  // ============================
  // LABEL
  // ============================
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(4.6);
  doc.setTextColor(100, 116, 139);

  doc.text(
    detail.label,
    detailX,
    currentY + 2.5
  );

  // ============================
  // VALUE
  // ============================
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.5);
  doc.setTextColor(15, 23, 42);

  const maxValueWidth =
    detailWidth - 1;

  const valueLines =
    doc.splitTextToSize(
      detail.value,
      maxValueWidth
    );

  doc.text(
    valueLines.slice(0, 1),
    detailX,
    currentY + 4.7,
    {
      maxWidth: maxValueWidth
    }
  );
});

    // ==============================
    // POSSESSION
    // Dedicated bottom row
    // ==============================

    const possession = safeText(item.possession);

    // Position relative to actual card bottom
    const possessionY =
      y + height - 2.8;

    // Separator above possession
    const possessionSeparatorY =
      y + height - 6.2;

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);

    doc.line(
      x + padding,
      possessionSeparatorY,
      right,
      possessionSeparatorY
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.2);
    doc.setTextColor(51, 65, 85);

    const possessionText =
      `Possession: ${possession}`;

    doc.text(
      possessionText,
      x + padding,
      possessionY,
      {
        maxWidth: width - padding * 2
      }
    );
};

  if (reportLayout === 'tiles') {
    const tileItems = reportItems.map(item => {
      const propertyType = propertyTypeBadgeStyle(item.buildingType).label;
      const price = Number(item.listPrice);
      return { item, propertyType, price: Number.isFinite(price) && price > 0 ? price : Infinity };
    }).sort((a, b) =>
      Number(!a.propertyType) - Number(!b.propertyType) ||
      a.propertyType.localeCompare(b.propertyType, 'en-CA', { sensitivity: 'base' }) ||
      (a.price === b.price ? 0 : a.price - b.price)
    );
    const columns = 3;
    const rowsPerPage = 3;
    const tilesPerPage = columns * rowsPerPage;
    const horizontalGap = 4;
    const verticalGap = 6;
    const contentTop = headerHeight + 7;
    const contentBottom = pageHeight - footerHeight - 4;
    const cardWidth = (pageWidth - margin * 2 - horizontalGap * (columns - 1)) / columns;
    const cardHeight = (contentBottom - contentTop - verticalGap * (rowsPerPage - 1)) / rowsPerPage;
    const photoAspectRatio = (cardWidth - tilePadding * 2) / tilePhotoHeight;
    const photos = new Map<string, Promise<string | null>>();
    const icons = new Map<ReturnType<typeof propertyTypeBadgeStyle>['Icon'], Promise<string | null>>();
    const loadBadgeIcon = (buildingType: InventoryItem['buildingType']) => {
      const { Icon, label } = propertyTypeBadgeStyle(buildingType);
      if (!label) return Promise.resolve(null);
      let icon = icons.get(Icon);
      if (!icon) {
        icon = (async () => {
          const { renderToStaticMarkup } = await import('react-dom/server');
          const svg = renderToStaticMarkup(<Icon color="white" size={48} strokeWidth={1.8} />);
          const image = new Image();
          image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 48;
          const context = canvas.getContext('2d');
          if (!context) return null;
          context.drawImage(image, 0, 0);
          return canvas.toDataURL('image/png');
        })().catch(() => null);
        icons.set(Icon, icon);
      }
      return icon;
    };

    const loadTilePhoto = async (item: InventoryItem): Promise<TilePhoto | null> => {
      const gallery = item.model
        ? await loadListingGallery(item.model, item.interiors, item.propertyBuilder).catch(() => null)
        : null;
      const listingPhotos = gallery?.galleries.flatMap(group => group.photos) ?? [];
      const candidates = new Set([...listingPhotos, ...(item.floorPlanPhotos ?? [])]);

      for (const source of candidates) {
        if (typeof source !== 'string' || !source.trim()) continue;
        let photo = photos.get(source);
        if (!photo) {
          photo = preparePdfTilePhoto(source, photoAspectRatio);
          photos.set(source, photo);
        }
        const data = await photo;
        if (data) return { data, modelFallback: !listingPhotos.includes(source) };
      }
      return null;
    };

    await reportProgress?.(20);
    for (let offset = 0; offset < Math.max(1, tileItems.length); offset += tilesPerPage) {
      if (offset > 0) doc.addPage();
      addPageHeader(`${reportBranding.title} · Tile View`);
      addPageBackground();

      const pageItems = tileItems.slice(offset, offset + tilesPerPage).map(({ item }) => item);
      const [pagePhotos, pageIcons] = await Promise.all([
        Promise.all(pageItems.map(loadTilePhoto)),
        Promise.all(pageItems.map(item => loadBadgeIcon(item.buildingType))),
      ]);
      pageItems.forEach((item, pageIndex) => {
        const column = pageIndex % columns;
        const row = Math.floor(pageIndex / columns);
        const x = margin + column * (cardWidth + horizontalGap);
        const y = contentTop + row * (cardHeight + verticalGap);
        drawInventoryTile(item, x, y, cardWidth, cardHeight, pagePhotos[pageIndex], pageIcons[pageIndex]);

        doc.link(x, y, cardWidth, cardHeight, { url: inventoryListingUrl(item) });
      });

      if (!pageItems.length) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(100, 116, 139);
        doc.text('No properties match the selected filters.', margin, contentTop + 5);
      }
      const completed = tileItems.length ? (offset + pageItems.length) / tileItems.length : 1;
      await reportProgress?.(20 + Math.round(completed * 70));
    }

    drawFooter();
    return doc;
  }

  // Community stays as a column rather than becoming a section, index, or
  // forced page break. Rows are ordered consistently within one table.
  addPageHeader(`${reportBranding.title} · List View`);
  addPageBackground();

  const listItems = [...reportItems].sort((a, b) => {
    const typeComparison = houseTypeRowStyle(a.buildingType).sortKey.localeCompare(
      houseTypeRowStyle(b.buildingType).sortKey,
      'en-CA',
      { sensitivity: 'base' },
    );
    if (typeComparison !== 0) return typeComparison;

    const communityComparison = String(a.community ?? '').localeCompare(
      String(b.community ?? ''),
      'en-CA',
      { sensitivity: 'base' },
    );
    if (communityComparison !== 0) return communityComparison;

    const aPrice = Number(a.listPrice);
    const bPrice = Number(b.listPrice);
    return (Number.isFinite(aPrice) ? aPrice : Number.POSITIVE_INFINITY)
      - (Number.isFinite(bPrice) ? bPrice : Number.POSITIVE_INFINITY);
  });

  const builderLogoSizes = new Map(
    [RohitLogo, HappyPlanetLogo].map(logo => {
      try {
        return [logo, doc.getImageProperties(logo)] as const;
      } catch {
        return [logo, null] as const;
      }
    }),
  );
  const listBuilderLogo = (item: InventoryItem) => {
    const logo = getPdfBuilderLogo(item.propertyBuilder);
    const size = logo ? builderLogoSizes.get(logo) : null;
    return logo && size ? { logo, size } : null;
  };
  const listWidth = pageWidth - margin * 2;
  const addressWidth = 61;
  const addressFontSize = 9;
  const communityFontSize = 8;
  const listAddressLines = listItems.map(item => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(addressFontSize);
    const address: string[] = doc.splitTextToSize(safeText(item.address), addressWidth - 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(communityFontSize);
    const community: string[] = item.community?.trim()
      ? doc.splitTextToSize(item.community.trim(), addressWidth - 6)
      : [];
    return { address, community };
  });
  const bonuses = listItems.map(item => getErpBonus(item.listingNotes));
  const tableRows = listItems.map((item, index) => ({
    number: String(index + 1),
    builder: listBuilderLogo(item) ? '' : safeText(item.propertyBuilder),
    address: [...listAddressLines[index].address, ...listAddressLines[index].community].join('\n'),
    model: safeText(item.model),
    interior: safeText(item.interiors),
    type: safeText(item.buildingType),
    price: money(item.listPrice),
    features: '',
    garage: normalizeGarageType(item.garageType) || '—',
    possession: safeText(item.possession),
  }));

  await reportProgress?.(45);
  autoTable(doc, {
      startY: headerHeight + 4,
      margin: { left: margin, right: margin, top: headerHeight + 4, bottom: footerHeight + 4 },
      columns: [
        { header: '#', dataKey: 'number' },
        { header: 'Builder', dataKey: 'builder' },
        { header: 'Address', dataKey: 'address' },
        { header: 'Model', dataKey: 'model' },
        { header: 'Interior', dataKey: 'interior' },
        { header: 'Property Type', dataKey: 'type' },
        { header: 'List Price', dataKey: 'price' },
        { header: 'Features', dataKey: 'features' },
        { header: 'Garage', dataKey: 'garage' },
        { header: 'Possession', dataKey: 'possession' },
      ],
      body: tableRows,
      theme: 'grid',
      tableWidth: listWidth,
      rowPageBreak: 'avoid',
      styles: { font: 'helvetica', fontSize: 8, textColor: [0, 0, 0], cellPadding: 3, lineColor: [226, 232, 240], lineWidth: 0.25, valign: 'middle', overflow: 'linebreak' },
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 9,
        cellPadding: 4,
        lineColor: [226, 232, 240],
        lineWidth: 0.4,
        halign: 'left',
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        number: { cellWidth: 10, halign: 'center' },
        builder: { cellWidth: 24 },
        address: { cellWidth: addressWidth, fontSize: addressFontSize, overflow: 'visible' },
        model: { cellWidth: 25 },
        interior: { cellWidth: 40 },
        type: { cellWidth: 28 },
        price: { cellWidth: 25, fontStyle: 'bold', halign: 'center' },
        features: { cellWidth: 51 },
        garage: { cellWidth: 27 },
        possession: { cellWidth: listWidth - 291 },
      },
      didParseCell: data => {
        if (data.column.dataKey === 'price') {
          data.cell.styles.fillColor = data.section === 'head' ? [43, 63, 92] : [232, 239, 248];
          data.cell.styles.fontStyle = 'bold';
          if (data.section === 'body') {
            const extras = Number(Boolean(bonuses[data.row.index])) + Number(Boolean(promotionDeltaText(listItems[data.row.index])));
            if (extras) data.cell.styles.minCellHeight = 14 + (extras - 1) * 5;
          }
        }
        if (data.section === 'body' && data.column.dataKey === 'number') {
          const status = normalizeStatus(listItems[data.row.index]?.status).toLowerCase();
          if (status === 'active') data.cell.styles.fillColor = [209, 250, 229];
          if (status === 'pending') data.cell.styles.fillColor = [254, 243, 199];
        }
        if (data.section === 'body' && data.column.dataKey === 'features') {
          data.cell.styles.minCellHeight = 15;
        }
      },
      willDrawCell: data => {
        if (data.section !== 'body') return;
        if (data.column.dataKey === 'address' ||
            (data.column.dataKey === 'price' && (bonuses[data.row.index] || promotionDeltaText(listItems[data.row.index])))) {
          data.cell.text = [];
        }
      },
      didDrawCell: data => {
        if (data.section !== 'body') return;
        const item = listItems[data.row.index];
        const { x, y, width, height } = data.cell;

        if (data.column.dataKey === 'number') {
          doc.link(x, y, listWidth, height, { url: inventoryListingUrl(item) });
        }

        if (data.column.dataKey === 'builder') {
          const builderImage = listBuilderLogo(item);
          if (builderImage) {
            const { logo, size } = builderImage;
            const scale = Math.min((width - 9) / size.width, (height - 6) / size.height, 6 / size.height);
            const logoWidth = size.width * scale;
            const logoHeight = size.height * scale;
            doc.addImage(logo, size.fileType, x + (width - logoWidth) / 2, y + (height - logoHeight) / 2, logoWidth, logoHeight);
          }
        }

        if (data.column.dataKey === 'address') {
          const { address, community } = listAddressLines[data.row.index];
          const addressLineHeight = addressFontSize * doc.getLineHeightFactor() / doc.internal.scaleFactor;
          const communityLineHeight = communityFontSize * doc.getLineHeightFactor() / doc.internal.scaleFactor;
          const contentHeight = address.length * addressLineHeight + community.length * communityLineHeight;
          const top = y + (height - contentHeight) / 2;
          doc.setTextColor(0, 0, 0);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(addressFontSize);
          doc.text(address, x + 3, top + addressLineHeight * 0.75);
          if (community.length) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(communityFontSize);
            doc.text(community, x + 3, top + address.length * addressLineHeight + communityLineHeight * 0.75);
          }
        }

        if (data.column.dataKey === 'features') {
          const features = [
            { label: 'Beds', value: safeText(item.beds) },
            { label: 'Baths', value: safeText(item.baths) },
            { label: 'Sq. ft.', value: numberText(item.size ?? undefined) },
          ];

          const gap = 1.6;
          const boxWidth = (width - 6 - gap * (features.length - 1)) / features.length;
          const boxHeight = 9;
          const boxTop = y + (height - boxHeight) / 2;

          features.forEach(({ label, value }, index) => {
            const left = x + 3 + index * (boxWidth + gap);
            const center = left + boxWidth / 2;

            // White card with soft rounded edges
            doc.setFillColor(255, 255, 255);
            doc.setDrawColor(230, 234, 240);
            doc.setLineWidth(0.15);

            doc.roundedRect(left, boxTop, boxWidth, boxHeight, 1.8, 1.8, 'FD');

            // Label - subtle slate grey
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(6.2);
            doc.setTextColor(100, 116, 139);
            doc.text(label, center, boxTop + 3.1, { align: 'center' });

            // Value - dark and prominent
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7.8);
            doc.setTextColor(30, 41, 59);

            const valueWidth = doc.getTextWidth(value);
            if (valueWidth > boxWidth - 2) {
              doc.setFontSize(7.8 * (boxWidth - 2) / valueWidth);
            }

            doc.text(value, center, boxTop + 6.8, { align: 'center' });
          });
        }

        if (data.column.dataKey === 'price') {
          const delta = promotionDeltaText(item);
          const bonus = bonuses[data.row.index];
          if (delta || bonus) {
            const center = x + width / 2;
            const top = y + (height - (delta && bonus ? 15 : 10.5)) / 2;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8);
            doc.setTextColor(0, 0, 0);
            doc.text(money(item.listPrice), center, top + 3.2, { align: 'center' });
            if (delta) drawPdfPromotionBadge(delta, center, top + 6, true);
            if (bonus) {
              doc.setFontSize(6.5);
              doc.setTextColor(6, 95, 70);
              const textWidth = doc.getTextWidth(bonus);
              if (textWidth > width - 3) doc.setFontSize(6.5 * (width - 3) / textWidth);
              doc.text(bonus, center, top + (delta ? 14 : 8), { align: 'center' });
            }
          }
        }
        if (data.column.dataKey === 'possession') {
          const status = normalizeStatus(item.status).toLowerCase();
          if (status === 'active' || status === 'pending') {
            doc.setDrawColor(...statusColor(status));
            doc.setLineWidth(0.3);
            doc.roundedRect(margin + 0.6, y + 0.6, listWidth - 1.2, height - 1.2, 1, 1, 'S');
          }
        }
      },
      didDrawPage: data => {
        if (data.pageNumber <= 1) return;
        addPageHeader(`${reportBranding.title} · List View`);
      },
    });

  if (!reportItems.length) {
    doc.setPage(1);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text('No properties match the selected filters.', margin, headerHeight + 12);
  }

  drawFooter();
  return doc;
};

  const getInventoryReportMeta = (reportItems: InventoryItem[] = filteredInventory, scope: ReportDataScope = 'filtered', layout: ReportLayout = 'list') => {
    const reportDate = new Date().toISOString().slice(0, 10);
    const layoutName = layout === 'tiles' ? 'Tile' : 'List';
    const fileName = `${reportBranding.fileStem}_${layoutName}_Report_${reportDate}.pdf`;

    return {
      fileName,
      payload: {
        reportType: 'inventory' as const,
        fileName,
        community: community.name,
        propertyCount: reportItems.length,
        propertyIds: reportItems.map(item => item.id),
        filters: { communityFilter, builderFilter, statusFilter, typeFilter, garageFilter, possessionFilter, bedFilter, bathFilter, sqftRange, minPrice, maxPrice },
        metadata: { generatedAt: new Date().toISOString(), scope, layout, reportTitle: reportBranding.title }
      }
    };
  };

  // --- PDF Download Handler ---
  const handleDownloadPDF = async (scope: ReportDataScope, layout: ReportLayout, logo: ReportLogo, reportProgress: ReportProgress) => {
    if (!currentUser) {
      throw new Error('Create an account to download inventory reports and keep a private record of your shortlist.');
    }
    const reportItems = scope === 'all' ? inventoryData : filteredInventory;
    const doc = await buildInventoryPdf(reportItems, layout, reportProgress, logo);
    const { fileName, payload } = getInventoryReportMeta(reportItems, scope, layout);
    await reportProgress(95);
    doc.save(fileName);
    trackReportDownload(payload).catch(() => {});
  };

  const handleSharePDFByEmail = async (email?: string) => {
    if (!currentUser) {
      alert('Sign in to share professional inventory reports by email.');
      return;
    }

    const recipientEmail = email || window.prompt('Enter the recipient email address for this inventory PDF:');
    if (!recipientEmail) return;
    setIsSharingPdf(true);
    try {
      const emailLayout: ReportLayout = resultsLayout === 'tiles' ? 'tiles' : 'list';
      const doc = await buildInventoryPdf(filteredInventory, emailLayout);
      const { fileName, payload } = getInventoryReportMeta(filteredInventory, 'filtered', emailLayout);
      await shareReportPdf({ to: recipientEmail.trim(), fileName, pdfBase64: doc.output('datauristring').split(',')[1], subject: `${reportBranding.title} | RADARR Property Report`, message: `Attached is your latest ${reportBranding.title.toLowerCase()} property report from RADARR.` });
      trackReportDownload({ ...payload, metadata: { ...payload.metadata, sharedByEmail: true, recipientEmail: recipientEmail.trim() } }).catch(() => {});
      if (!email) alert('Inventory PDF emailed successfully.');
      else setShareStatus(`Hotlist PDF emailed to ${recipientEmail.trim()}`);
    } catch (error) {
      console.error('PDF email failed:', error);
      if (email) throw error;
      alert(error instanceof Error ? error.message : 'Failed to email PDF. Please try again.');
    } finally {
      setIsSharingPdf(false);
    }
  };

  const renderSortableHeader = (label: string, sortKey: SortKey, alignRight = false) => (
    <th
        className={`p-4 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors group select-none`}
        onClick={() => handleSort(sortKey)}
    >
        <div className={`flex items-center gap-1 ${alignRight ? 'justify-end' : ''}`}>
            {label}
            <SortIcon
                active={sortConfig?.key === sortKey}
                direction={sortConfig?.key === sortKey ? sortConfig.direction : 'asc'}
            />
        </div>
    </th>
  );


  const selectedProperty = initialExpandedPropertyId
    ? inventoryData.find((item) => item.id === initialExpandedPropertyId)
    : undefined;

  if (selectedProperty) {
    return (
      <PropertyShowcase
        item={selectedProperty}
        currentUser={currentUser}
        isFavorite={favoriteKeySet?.has(`INVENTORY:${selectedProperty.id}`) ?? false}
        isHotlisted={hotlistKeySet?.has(selectedProperty.id) ?? false}
        onBack={onCloseProperty || onBack}
        onToggleFavorite={() => onToggleFavorite?.(selectedProperty.id, 'INVENTORY')}
        onToggleHotlist={() => onToggleHotlist?.(selectedProperty.id)}
      />
    );
  }

  const selectedProperty = initialExpandedPropertyId
    ? inventoryData.find((item) => item.id === initialExpandedPropertyId)
    : undefined;

  if (selectedProperty) {
    return (
      <PropertyShowcase
        item={selectedProperty}
        currentUser={currentUser}
        isFavorite={favoriteKeySet?.has(`INVENTORY:${selectedProperty.id}`) ?? false}
        isHotlisted={hotlistKeySet?.has(selectedProperty.id) ?? false}
        onBack={onCloseProperty || onBack}
        onToggleFavorite={() => onToggleFavorite?.(selectedProperty.id, 'INVENTORY')}
        onToggleHotlist={() => onToggleHotlist?.(selectedProperty.id)}
      />
    );
  }

  return (
    <div className="bg-white dark:bg-slate-950 min-h-screen pb-12 transition-colors duration-300 animate-fade-in">
      <ReportDownloadDialog open={showDownloadOptions} defaultLayout={resultsLayout === 'tiles' ? 'tiles' : 'list'} filteredCount={filteredInventory.length} allCount={inventoryData.length} onClose={() => setShowDownloadOptions(false)} onDownload={handleDownloadPDF} />
 {showHotlistShare &&
  createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-hotlist-title"
      onMouseDown={(event) =>
        event.target === event.currentTarget &&
        setShowHotlistShare(false)
      }
    >
      <div className="max-h-[94vh] w-full overflow-y-auto rounded-t-3xl border border-white/10 bg-white shadow-2xl sm:max-w-lg sm:rounded-3xl dark:bg-slate-900">

        {/* Header */}
        <div className="relative overflow-hidden bg-slate-950 px-5 py-4 text-white sm:px-6">
          <div className="absolute -right-8 -top-10 h-28 w-28 rounded-full bg-emerald-400/10 blur-2xl" />

          <button
            type="button"
            onClick={() => setShowHotlistShare(false)}
            className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-white/10 hover:text-white"
            aria-label="Close dialog"
          >
            ✕
          </button>

          <h4
            id="share-hotlist-title"
            className="pr-10 text-base font-semibold tracking-tight"
          >
            {hotlistShareMode === 'share-url'
              ? 'Share Your Hotlist'
              : 'Email Hotlist Properties'}
          </h4>
        </div>

        {/* Content */}
        <div className="space-y-5 p-5 sm:p-6">

          {hotlistShareMode === 'share-url' ? (
            <>
              {/* Current URL */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                <div className="mb-2 flex items-center justify-between">
                  <label htmlFor="hotlist-share-url" className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    Your hotlist URL
                  </label>

                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Current
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    id="hotlist-share-url"
                    readOnly
                    value={hotlistShareUrl}
                    placeholder="Creating link…"
                    className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-600 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  />

                    <button
                      type="button"
                      disabled={!hotlistShareUrl || hotlistShareBusy}
                      onClick={async () => {
                        await navigator.clipboard.writeText(hotlistShareUrl);
                        setShareStatus('Hotlist URL copied');
                        window.setTimeout(() => setShareStatus(''), 5000);
                      }}
                      className="shrink-0 rounded-lg bg-slate-900 px-3.5 py-2.5 text-[11px] font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-slate-700 dark:hover:bg-slate-600"
                    >
                      {shareStatus === 'Hotlist URL copied' ? '✓ Copied' : 'Copy'}
                    </button>
                </div>

                {!confirmRegenerate ? (
                      <button
                        type="button"
                        disabled={hotlistShareBusy}
                        onClick={() => setConfirmRegenerate(true)}
                        className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-200 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                      >
                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v6h6M20 20v-6h-6M5.5 15a7 7 0 0011.8 2.5L20 14M4 10l2.7-3.5A7 7 0 0118.5 9" />
                        </svg>
                        Regenerate link
                      </button>
                    ) : (
                      <div className="mt-2.5 rounded-lg bg-amber-50 p-3 dark:bg-amber-500/10">
                        <p className="text-[11px] font-medium text-amber-800 dark:text-amber-200">
                          Your current link will stop working.
                        </p>

                        <div className="mt-2 flex gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmRegenerate(false)}
                            className="rounded-md px-2.5 py-1.5 text-[10px] font-semibold text-slate-500 hover:bg-white dark:hover:bg-slate-800"
                          >
                            Cancel
                          </button>

                          <button
                            type="button"
                            disabled={hotlistShareBusy}
                            onClick={async () => {
                              try {
                                setHotlistShareBusy(true);
                                setHotlistShareError('');
                                setHotlistShareUrl((await onShareHotlist?.(true)) || '');
                                setShareStatus('New private URL created');
                                setConfirmRegenerate(false);
                              } catch {
                                setHotlistShareError('Could not generate a new URL. Your existing URL is unchanged.');
                              } finally {
                                setHotlistShareBusy(false);
                              }
                            }}
                            className="rounded-md bg-amber-600 px-2.5 py-1.5 text-[10px] font-semibold text-white transition hover:bg-amber-700 disabled:opacity-50"
                          >
                            {hotlistShareBusy ? 'Generating…' : 'Yes, regenerate'}
                          </button>
                        </div>
                      </div>
                    )}
              </div>

              {/* Send by email */}
              <div>
                <div className="mb-2 flex items-center gap-3">
                  <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                  <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                    Send to client
                  </span>
                  <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                </div>

                <div className="flex items-center gap-2">
                  <input
                    id="hotlist-recipient"
                    type="email"
                    value={hotlistRecipient}
                    onChange={(e) => setHotlistRecipient(e.target.value)}
                    placeholder="Enter client email address"
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />

                  <button
                    type="button"
                    aria-label="Send hotlist by email"
                    title="Send hotlist"
                    disabled={hotlistShareBusy || !hotlistShareUrl || !hotlistRecipient.trim() || !onEmailHotlist}
                    onClick={async () => {
                      try {
                        setHotlistShareError('');
                        setHotlistShareBusy(true);

                        await onEmailHotlist?.(
                          hotlistShareUrl,
                          hotlistRecipient.trim(),
                          hotlistNote
                        );

                        setShareStatus(`Hotlist emailed to ${hotlistRecipient.trim()}`);
                        setShowHotlistShare(false);
                      } catch (error) {
                        setHotlistShareError(
                          error instanceof Error
                            ? error.message
                            : 'Could not send the hotlist.'
                        );
                      } finally {
                        setHotlistShareBusy(false);
                        window.setTimeout(() => setShareStatus(''), 5000);
                      }
                    }}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm transition-all hover:bg-emerald-700 hover:shadow-md active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {hotlistShareBusy ? (
                      <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" />
                        <path className="opacity-80" fill="currentColor" d="M21 12a9 9 0 00-9-9v3a6 6 0 016 6h3z" />
                      </svg>
                    ) : (
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M3 7l9 6 9-6M5 5h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {hotlistShareError && (
                <div role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-200">
                  {hotlistShareError}
                </div>
              )}
            </>
          ) : (
            <>
              {/* PDF Info */}
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 dark:border-slate-700 dark:bg-slate-800/60">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-[10px] font-bold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                  PDF
                </span>

                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Hotlist Inventory PDF
                  </h3>
                  <p className="mt-0.5 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
                    List-view property listings.
                  </p>
                </div>
              </div>

              {/* Email + Send */}
              <div>
                <div className="flex items-center gap-2">
                  <input
                    id="hotlist-pdf-recipient"
                    autoFocus
                    type="email"
                    value={hotlistRecipient}
                    onChange={(e) => setHotlistRecipient(e.target.value)}
                    placeholder="Enter client email address"
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />

                  <button
                    type="button"
                    aria-label="Email PDF report"
                    title="Email PDF report"
                    disabled={isSharingPdf || !hotlistRecipient.trim()}
                    onClick={async () => {
                      try {
                        setHotlistShareError('');
                        await handleSharePDFByEmail(hotlistRecipient.trim());
                        setShowHotlistShare(false);
                      } catch (error) {
                        setHotlistShareError(
                          error instanceof Error ? error.message : 'Could not email the PDF.'
                        );
                      }
                    }}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm transition-all hover:bg-emerald-700 hover:shadow-md active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {isSharingPdf ? (
                      <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" />
                        <path className="opacity-75" fill="currentColor" d="M21 12a9 9 0 00-9-9v3a6 6 0 016 6h3z" />
                      </svg>
                    ) : (
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M4 4h16v16H4V4zm0 4 8 5 8-5" />
                      </svg>
                    )}
                  </button>
                </div>

                <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                  PDF is sent as an attachment and you receive a copy.
                </p>
              </div>

              {hotlistShareError && (
                <div role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-200">
                  {hotlistShareError}
                </div>
              )}
            </>
          )}

        </div>
      </div>
    </div>,
    document.body
  )}
        {/* Top Navigation Bar */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-16 md:top-20 z-30 transition-all shadow-[0_12px_30px_rgba(15,23,42,0.06)]">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-4 flex flex-col lg:flex-row items-center justify-between gap-4">
            <div className="flex items-center w-full md:w-auto">
                <button
                    onClick={onBack}
                    className="mr-4 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-all hover:-translate-x-1"
                    aria-label="Back"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                </button>
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-serif text-slate-900 dark:text-white">{community.name} Inventory Overview </h1>
                    {highlightQuery ? <p className="mt-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Showing matches for <mark className="rounded-md bg-yellow-300 px-2 py-0.5 font-black text-slate-950 ring-1 ring-yellow-400">{highlightQuery}</mark></p> : null}
                    <p className="text-xs text-slate-500">
                      {community.id === 'hotlist'
                        ? 'Your personalized collection of saved properties'
                        : community.id === 'hotlist-price-drops'
                          ? 'Discover inventory homes with recent price reductions '
                          : 'Browse available homes, pricing, floor plans, and possession dates.'}
                    </p>
                </div>

            </div>
             <div className="flex w-full flex-1 justify-center sm:px-6">
              <div className="relative w-full max-w-xl">
                <svg className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 z-10 text-slate-500 dark:text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-4.35-4.35m1.1-5.4a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z"/>
                </svg>

                <input
                  id="inventory-detail-search"
                  type="search"
                  placeholder="Search address, community, builder, model, status, or possession..."
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  className="w-full text-ellipsis rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition-shadow placeholder:text-slate-400 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3 w-full lg:w-auto">
                {community.id === 'hotlist' && onShareHotlist && !readOnlyShared ? (
                  <div ref={hotlistActionsRef} className="relative w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => setShowHotlistActions((open) => !open)}
                      aria-haspopup="menu"
                      aria-expanded={showHotlistActions}
                      aria-label="Hotlist actions"
                      title="Share or export your hotlist"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                    >
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12s-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684 6.632 3.316m-6.632-6 6.632-3.316m0 0a3 3 0 105.368-2.684 3 3 0 00-5.368 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                        </svg>
                    </button>

                    {showHotlistActions ? (
                      <div role="menu" aria-label="Hotlist sharing options" className="absolute right-0 top-full z-50 mt-2 w-full min-w-[290px] overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_22px_60px_rgba(15,23,42,0.22)] sm:w-80 dark:border-slate-700 dark:bg-slate-900">
                        {([
                          { mode: 'share-url', label: 'Share Hotlist URL', detail: 'Copy the link or send it by email', icon: '✉', tone: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' },
                          { mode: 'email-pdf', label: 'Email Hotlist as PDF', detail: 'Send a polished PDF attachment', icon: 'PDF', tone: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300' },
                          { mode: 'export-pdf', label: 'Export PDF', detail: 'Download a client-ready report', icon: '↓', tone: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300' },
                        ] as const).map((action) => (
                          <button key={action.mode} type="button" role="menuitem" onClick={async () => {
                            setShowHotlistActions(false);
                            setHotlistShareError('');
                            if (action.mode === 'export-pdf') { setShowDownloadOptions(true); return; }
                            setHotlistShareMode(action.mode);
                            setShowHotlistShare(true);
                            if (action.mode === 'email-pdf') return;
                            try {
                              setHotlistShareBusy(true);
                              setHotlistShareUrl(await onShareHotlist(false));
                            } catch {
                              setHotlistShareError('Could not prepare your private URL. Please try again.');
                            } finally {
                              setHotlistShareBusy(false);
                            }
                          }} className="group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-slate-100 focus:bg-slate-100 focus:outline-none dark:hover:bg-slate-800 dark:focus:bg-slate-800">
                            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-black ${action.tone}`}>{action.icon}</span>
                            <span className="min-w-0 flex-1"><span className="block text-sm font-black text-slate-900 dark:text-white">{action.label}</span><span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">{action.detail}</span></span>
                            <span className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500">›</span>
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
                {!tilesOnly && <div className="flex rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 p-1" aria-label="Inventory results layout">
                  <button
                    type="button"
                    onClick={() => changeResultsLayout('list')}
                    className={`hidden md:inline-flex px-3 py-1.5 rounded-md text-xs font-bold transition ${resultsLayout === 'list' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'}`}
                  >
                    List
                  </button>
                  <button
                    type="button"
                    onClick={() => changeResultsLayout('tiles')}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition ${resultsLayout === 'tiles' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'}`}
                  >
                    Tiles
                  </button>
                  {allowMapView ? (
                    <button
                      type="button"
                      onClick={() => changeResultsLayout('map')}
                      className={`px-3 py-1.5 rounded-md text-xs font-bold transition ${resultsLayout === 'map' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'}`}
                    >
                      Map
                    </button>
                  ) : null}

                </div>}
                <button
                  onClick={() => setShowFilters(!showFilters)}
                  className={`flex-1 md:flex-none flex items-center justify-center px-4 py-2 border rounded-lg text-sm font-medium transition-all hover:shadow-md active:scale-95 ${showFilters ? 'bg-slate-100 border-slate-300 dark:bg-slate-800 dark:border-slate-500' : 'border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800'} text-slate-700 dark:text-slate-200`}
                >
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" /></svg>
                    Filters
                </button>
                {/*<button*/}
                {/*    onClick={handleSharePDFByEmail}*/}
                {/*    disabled={isSharingPdf}*/}
                {/*    className="flex-1 md:flex-none flex items-center justify-center bg-white text-slate-800 border border-slate-300 dark:bg-slate-800 dark:text-white dark:border-slate-600 px-4 py-2 rounded-lg text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition-all shadow-lg shadow-slate-900/5 active:scale-95 disabled:opacity-50 disabled:cursor-wait"*/}
                {/*>*/}
                {/*    {isSharingPdf ? (*/}
                {/*        <>*/}
                {/*           <svg className="animate-spin -ml-1 mr-2 h-3.5 w-3.5" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>*/}
                {/*           Emailing...*/}
                {/*        </>*/}
                {/*    ) : (*/}
                {/*        <>*/}
                {/*            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 012 2v-10a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>*/}
                {/*            Email PDF*/}
                {/*        </>*/}
                {/*    )}*/}
                {/*</button>*/}
                {community.id !== 'hotlist' && resultsLayout !== 'map' && <button
                    onClick={() => setShowDownloadOptions(true)}
                    className="flex-1 md:flex-none flex items-center justify-center bg-slate-900 dark:bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-slate-800 dark:hover:bg-emerald-700 transition-all shadow-lg shadow-slate-900/10 hover:shadow-slate-900/20 active:scale-95 disabled:opacity-50 disabled:cursor-wait"
                >
                    <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                    Export
                </button>}
            </div>
        </div>

        {/* Collapsible Filter Panel */}
        <div className={`transition-all duration-300 ease-in-out bg-white dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800 ${showFilters ? 'max-h-[760px] overflow-visible opacity-100' : 'max-h-0 overflow-hidden opacity-0'}`}>
            <div className="w-full px-4 sm:px-6 lg:px-8 py-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                <MultiSelectDropdown
                  label="Community"
                  placeholder="All Communities"
                  options={communityOptions}
                  values={communityFilter}
                  onChange={setCommunityFilter}
                />

                {/* Builder */}
                <MultiSelectDropdown
                  label="Builder"
                  placeholder="All Builders"
                  options={builderOptions}
                  values={builderFilter}
                  onChange={setBuilderFilter}
                />

                {/* Status */}
                <MultiSelectDropdown
                  label="Status"
                  placeholder="All Statuses"
                  options={statusOptions}
                  values={statusFilter}
                  onChange={setStatusFilter}
                />


                {/* Home Type */}
                <MultiSelectDropdown
                  label="Home Type"
                  placeholder="All Types"
                  options={homeTypeOptions}
                  values={typeFilter}
                  onChange={setTypeFilter}
                />

                {/* Model Type */}
                <MultiSelectDropdown
                  label="Model Type"
                  placeholder="All Models"
                  options={modelTypeOptions}
                  values={modelFilter}
                  onChange={setModelFilter}
                />

                {/* Style Type */}
                <MultiSelectDropdown
                  label="Style Type"
                  placeholder="All Styles"
                  options={styleTypeOptions}
                  values={styleFilter}
                  onChange={setStyleFilter}
                />

                {/* Garage Type Filter */}
                <MultiSelectDropdown
                  label="Garage Type"
                  placeholder="All Garage Types"
                  options={garageTypeOptions}
                  values={garageFilter}
                  onChange={setGarageFilter}
                />

                {/* Possession Filter */}
                <MultiSelectDropdown
                  label="Possession"
                  placeholder="All Possession Timelines"
                  options={possessionTimelineOptions}
                  values={possessionFilter}
                  onChange={setPossessionFilter}
                />

                <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Beds</label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setBedFilter([])}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${bedFilter.length === 0 ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-emerald-400'}`}
                      >
                        Any
                      </button>
                      {bedOptions.map((beds) => (
                        <button
                          key={beds}
                          type="button"
                          onClick={() => setBedFilter((prev) => prev.includes(beds) ? prev.filter((v) => v !== beds) : [...prev, beds])}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${bedFilter.includes(beds) ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-emerald-400'}`}
                        >
                          {beds}
                        </button>
                      ))}
                    </div>
                </div>

                <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Baths</label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setBathFilter([])}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${bathFilter.length === 0 ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-emerald-400'}`}
                      >
                        Any
                      </button>
                      {bathOptions.map((baths) => (
                        <button
                          key={baths}
                          type="button"
                          onClick={() => setBathFilter((prev) => prev.includes(baths) ? prev.filter((v) => v !== baths) : [...prev, baths])}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${bathFilter.includes(baths) ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-emerald-400'}`}
                        >
                          {baths}
                        </button>
                      ))}
                    </div>
                </div>

                {/* Sq Ft Range Slider */}
                <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Square Footage</label>
                    <DualRangeSlider
                        min={0}
                        max={5000}
                        step={100}
                        value={sqftRange}
                        onChange={setSqftRange}
                        formatLabel={(v) => `${v.toLocaleString()} sqft`}                    />
                </div>

                {/* Price Range Filter */}
                <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Price Range</label>
                    <div className="flex gap-2">
                        <input
                            type="number"
                            placeholder="Min $"
                            value={minPrice}
                            onChange={(e) => setMinPrice(e.target.value)}
                            className="w-1/2 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none transition-shadow"
                        />
                        <input
                            type="number"
                            placeholder="Max $"
                            value={maxPrice}
                            onChange={(e) => setMaxPrice(e.target.value)}
                            className="w-1/2 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none transition-shadow"
                        />
                    </div>
                </div>
            </div>
        </div>
      </div>

      <div className="w-full px-4 sm:px-6 lg:px-8 pt-0 pb-8 space-y-4">

          <div className="mt-4"></div>
        {/*<div className="dark:border-slate-700 py-2 animate-slide-up">*/}
        {/*</div>*/}

        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 font-semibold mr-2">Filters Applied:</span>

            {searchTerm.trim() && (
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 font-medium">
                Search: {searchTerm.trim()}
              </span>
            )}

            {communityFilter.map((communityName) => (
              <span key={`community-${communityName}`} className="px-3 py-1 rounded-full bg-sky-100 text-sky-700 font-medium">
                Community: {communityName}
              </span>
            ))}

            {builderFilter.map((builder) => (
              <span key={`builder-${builder}`} className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 font-medium">
                Builder: {builder}
              </span>
            ))}

            {statusFilter.map((status) => (
              <span key={`status-${status}`} className={propertyStatusBadgeClass(status, 'px-3 py-1 text-xs')}>
                Status: {formatPropertyStatusLabel(status)}
              </span>
            ))}

            {typeFilter.map((type) => (
              <span key={`type-${type}`} className="px-3 py-1 rounded-full bg-blue-100 text-blue-700 font-medium">
                Type: {type}
              </span>
            ))}

            {modelFilter.map((model) => (
              <span key={`model-${model}`} className="px-3 py-1 rounded-full bg-sky-100 text-sky-700 font-medium">
                Model: {model}
              </span>
            ))}

            {styleFilter.map((style) => (
              <span key={`style-${style}`} className="px-3 py-1 rounded-full bg-slate-200 text-slate-700 font-medium">
                Style: {style}
              </span>
            ))}

            {garageFilter.map((garage) => (
              <span key={`garage-${garage}`} className="px-3 py-1 rounded-full bg-cyan-100 text-cyan-700 font-medium">
                Garage: {garage}
              </span>
            ))}

            {possessionFilter.map((possession) => (
              <span key={`possession-${possession}`} className="px-3 py-1 rounded-full bg-teal-100 text-teal-700 font-medium">
                Possession: {possession}
              </span>
            ))}

            {bedFilter.map((beds) => (
              <span key={`beds-${beds}`} className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-700 font-medium">
                Beds: {beds}
              </span>
            ))}

            {bathFilter.map((baths) => (
              <span key={`baths-${baths}`} className="px-3 py-1 rounded-full bg-violet-100 text-violet-700 font-medium">
                Baths: {baths}
              </span>
            ))}

            {(sqftRange[0] > 0 || sqftRange[1] < 5000) && (
              <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-700 font-medium">
                Sqft: {sqftRange[0]} - {sqftRange[1]}
              </span>
            )}

            {(minPrice !== '' || maxPrice !== '') && (
              <span className="px-3 py-1 rounded-full bg-pink-100 text-pink-700 font-medium">
                Price: {minPrice || '0'} - {maxPrice || '∞'}
              </span>
            )}

            <button
              onClick={() => {
                setSearchTerm('');
                setCommunityFilter([]);
                setBuilderFilter([]);
                setStatusFilter([]);
                setTypeFilter([]);
                setModelFilter([]);
                setStyleFilter([]);
                setGarageFilter([]);
                setPossessionFilter([]);
                setBedFilter([]);
                setBathFilter([]);
                setSqftRange([0, 5000]);
                setMinPrice('');
                setMaxPrice('');
              }}
              className="ml-auto text-emerald-600 font-bold hover:underline"
            >
              Clear all
            </button>
          </div>
        )}

        <AnalyticsLayout
          key={resultsLayout === 'map' ? 'nearby-places' : 'analytics'}
          title={resultsLayout === 'map' ? 'Everyday places nearby' : 'Charts & market analytics'}
          sidebarLabel={resultsLayout === 'map' ? 'nearby places' : undefined}
          storageKey={resultsLayout === 'map' ? 'radar-nearby-places-collapsed' : undefined}
          sidebar={resultsLayout === 'map' ? (
            <div className="community-profile-content">
              <CommunityExplore toolbarTarget={mapToolbarTarget} onMapFilterChange={setMapAmenityFilter} compact key={community.id} community={community} inventory={inventoryData} sales={[]} section="places" placesId={`map-community-places-${community.id}`} />
            </div>
          ) : <>

        {readOnlyShared && showSharedHotlistProfessionalCard && (
          <CollapsibleChartCard title="Your real estate professional" defaultOpen={true} className="mb-5">
            <AgentCard />
          </CollapsibleChartCard>
        )}
        <CollapsibleChartCard title="Charts & market analytics" defaultOpen={true}>
        {/* Dashboard Summary Section */}
        <div className="grid grid-cols-1 gap-4">
            {/* Card 1: Key Metrics */}
            <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col justify-between transition-all hover:shadow-lg hover:-translate-y-1 animate-scale-in">
                <div>
                    <h3 className="relative text-slate-700 dark:text-slate-200 text-xs font-bold uppercase tracking-wider mb-4">Market Snapshot</h3>
                    <button type="button" onClick={() => toggleArrayFilter(setStatusFilter, 'Active')} className={`mb-1 flex w-full items-baseline gap-2 rounded-lg px-2 py-1 text-left transition hover:bg-emerald-50 focus:outline-none focus:ring-2 focus:ring-emerald-500/60 dark:hover:bg-emerald-500/10 ${statusFilter.includes('Active') ? 'bg-emerald-50 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:ring-emerald-500/30' : ''}`} aria-pressed={statusFilter.includes('Active')}>
                        <span className="text-sm text-emerald-600 font-medium">Active: </span>
                        <span className="text-1xl font-semibold font-serif text-slate-900 dark:text-white">{stats.active}</span>
                    </button>
                    <button type="button" onClick={() => toggleArrayFilter(setStatusFilter, 'Pending')} className={`mb-1 flex w-full items-baseline gap-2 rounded-lg px-2 py-1 text-left transition hover:bg-amber-50 focus:outline-none focus:ring-2 focus:ring-amber-500/60 dark:hover:bg-amber-500/10 ${statusFilter.includes('Pending') ? 'bg-amber-50 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:ring-amber-500/30' : ''}`} aria-pressed={statusFilter.includes('Pending')}>
                        <span className="text-sm text-emerald-600 font-medium">Pending: </span>
                        <span className="text-1xl font-semibold font-serif text-slate-900 dark:text-white">{stats.pending}</span>
                    </button>
                    <br/>
                    <p className="text-xs text-slate-400 mb-4">out of {stats.total} total listings</p>
                </div>
                <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Average List Price</p>
                    <p className="text-xl font-semibold text-slate-800 dark:text-slate-100">${stats.avgPrice.toLocaleString()}</p>
                </div>
            </div>

            {/* Card 2: Status Distribution */}

             {/* Card 3: Type Distribution */}
            <CollapsibleChartCard title="Property Types" className="hover:-translate-y-1 animate-scale-in delay-100">
                <StatusPieChart data={stats.typeData} activeLabels={typeFilter} onLegendClick={(label) => toggleArrayFilter(setTypeFilter, label)} />
            </CollapsibleChartCard>

            {/* Card 4: Garage Distribution */}
            <CollapsibleChartCard title="Garage Types" className="hover:-translate-y-1 animate-scale-in delay-300">
                <StatusPieChart data={stats.garageTypeData} activeLabels={garageFilter} onLegendClick={(label) => toggleArrayFilter(setGarageFilter, label)} />
            </CollapsibleChartCard>
        </div>

        {/* Analytics Section - Two Columns */}
        {/*<div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-slide-up delay-200">*/}
        {/*    /!* Scatter Plot Card *!/*/}
        {/*    <CollapsibleChartCard title="Price vs Square Footage" subtitle="Identify value outliers and sizing trends across inventory.">*/}
        {/*        <div className="mb-6 flex gap-3">*/}
        {/*            <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">*/}
        {/*                <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Active*/}
        {/*            </div>*/}
        {/*            <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">*/}
        {/*                <span className="w-2 h-2 rounded-full bg-amber-500"></span> Pending*/}
        {/*            </div>*/}
        {/*        </div>*/}
        {/*        <ScatterPlot data={stats.scatterData} />*/}
        {/*    </CollapsibleChartCard>*/}

        {/*    /!* Price Histogram Card *!/*/}
        {/*    <CollapsibleChartCard title="Price Distribution" subtitle="Frequency of homes within price ranges.">*/}
        {/*        <PriceHistogram data={stats.prices} />*/}
        {/*    </CollapsibleChartCard>*/}
        {/*</div>*/}

        </CollapsibleChartCard>

        {/* Results */}
        </>}>

          <section className={resultsLayout === 'map' ? "min-w-0 lg:h-full" : "min-w-0"} aria-label="Property results">
        <div className={resultsLayout === 'map' ? "h-full overflow-hidden bg-white dark:bg-slate-900" : "bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden animate-slide-up delay-300"}>
          {renderPaginationControls()}
          {resultsLayout === 'map' ? (
            <div className="relative h-full">
              <div ref={setMapToolbarTarget} className="absolute left-2 right-16 top-2 z-20 max-h-[35%] overflow-y-auto sm:right-20" />
              <CommunityPropertyMap plain amenityFilter={mapAmenityFilter} community={community} items={filteredInventory} mode="inventory" onPropertyLink={onPropertyLink} />
            </div>
          ) : resultsLayout === 'tiles' ? (
              <div className="bg-slate-200 dark:bg-slate-900">


<div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-3 p-3">

                {filteredInventory.length > 0 ? paginatedInventory.map((item) => (
                  <InventoryTile key={item.id} item={item} currentUser={currentUser} inquiryEmail={currentUser?.email || ''} onPropertyLink={onPropertyLink} favoriteKeySet={favoriteKeySet} onToggleFavorite={onToggleFavorite} hotlistKeySet={hotlistKeySet} onToggleHotlist={onToggleHotlist} hasNotes={notePropertyIdSet.has(item.id)} notes={notesByPropertyId[item.id] ?? []} onAddNote={addNote} onUpdateNote={updateNote} onDeleteNote={deleteNote} />
              )) : <div className="col-span-full p-8 text-center text-slate-500 dark:text-slate-400">No inventory matches your filters.</div>}
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-white dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 text-xs uppercase tracking-wider text-slate-600 dark:text-slate-400">
                            <th className="p-4 w-8">{/* Expand Toggle */}</th>
                            {/*{renderSortableHeader('Builder', 'Builder')}*/}

                            {renderSortableHeader('Status', 'status')}
                            {renderSortableHeader('Address', 'address')}
                            {renderSortableHeader('Model', 'propertyStyle')}
                            {renderSortableHeader('Type', 'type')}
                            {renderSortableHeader('Garage', 'garageType')}
                            {renderSortableHeader('Price', 'price')}
                            {renderSortableHeader('Features', 'size')}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-emerald-100/70 bg-white/70 dark:divide-slate-700 dark:bg-transparent">
                        {filteredInventory.length > 0 ? (
                            paginatedInventory.map((item, idx) => (
                                <InventoryRow
                                    key={item.id}
                                    item={item}
                                    index={idx}
                                    context={`${community.name}, AB`}
                                    defaultOpen={initialExpandedPropertyId === item.id}
                                    favoriteKeySet={favoriteKeySet}
                                    onToggleFavorite={onToggleFavorite}
                                    hotlistKeySet={hotlistKeySet}
                                    onToggleHotlist={onToggleHotlist}
                                    currentUser={currentUser}
                                    hasNotes={notePropertyIdSet.has(item.id)}
                                    notes={notesByPropertyId[item.id] ?? []}
                                    onAddNote={addNote}
                                    onUpdateNote={updateNote}
                                    onDeleteNote={deleteNote}
                                    onPropertyLink={onPropertyLink}
                                />
                            ))
                        ) : (
                            <tr>
                                <td colSpan={8} className="p-8 text-center text-slate-500 dark:text-slate-400">
                                    No inventory matches your filters.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
          )}

            {/* Footer / Pagination */}
            {resultsLayout !== 'map' && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white/90 px-5 py-3.5 text-[13px] shadow-sm dark:border-slate-700 dark:bg-slate-900/80">

                {/* Results Count */}
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                    {filteredInventory.length === 0
                      ? 0
                      : (currentPage - 1) * effectiveItemsPerPage + 1}
                    –
                    {Math.min(
                      currentPage * effectiveItemsPerPage,
                      filteredInventory.length
                    )}
                  </span>

                  <span className="text-slate-500 dark:text-slate-400">
                    of {filteredInventory.length} properties
                  </span>
                </div>

                {/* Pagination Controls */}
                <div className="flex items-center gap-2">

                  {/* Previous */}
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((page) => Math.max(1, page - 1))
                    }
                    disabled={currentPage <= 1}
                    aria-label="Previous page"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm transition-all duration-200 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  {/* Current Page */}
                  <span className="min-w-[65px] text-center text-[13px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                    {currentPage}
                    <span className="mx-1.5 font-normal text-slate-400">
                      /
                    </span>
                    {totalPages}
                  </span>

                  {/* Next */}
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((page) =>
                        Math.min(totalPages, page + 1)
                      )
                    }
                    disabled={currentPage >= totalPages}
                    aria-label="Next page"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm transition-all duration-200 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}


        </div>
          </section>
        </AnalyticsLayout>

      </div>
    </div>
  );
}
