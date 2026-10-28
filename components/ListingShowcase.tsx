import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bath,
  BedDouble,
  Building2,
  CalendarDays,
  Check,
  ChevronRight,
  Copy,
  FileText,
  GraduationCap,
  Heart,
  Home,
  Info,
  MapPin,
  MessageCircle,
  Play,
  Ruler,
  Share2,
  ShieldCheck,
  Sparkles,
  Star
} from 'lucide-react';
import type { InventoryItem } from '../types';
import { ListingGallery } from './ListingGallery';
import { ListingMediaViewer } from './ListingMediaViewer';
import { listingAddress } from './utils/listingAddress';
import { useListingGallery } from './api/useListingGallery';
import { formatPropertyStatusLabel, propertyStatusBadgeClass } from './utils/propertyStatusStyles';

type ListingShowcaseProps = {
  item: InventoryItem;
  garage: string;
  floorPlanUrl: string;
  priceHistory: React.ReactNode;
  priceChange: React.ReactNode;
  classBadge: React.ReactNode;
  isFavorite: boolean;
  isHotlisted: boolean;
  onBack: () => void;
  onInquiry: () => void;
  onToggleFavorite?: () => void;
  onToggleHotlist?: () => void;
};

const isFilled = (value: unknown) =>
  value !== null && value !== undefined && String(value).trim() !== '';

const display = (value: unknown, fallback = 'Not specified') =>
  isFilled(value) ? String(value) : fallback;

const booleanLabel = (value: unknown) => {
  if (!isFilled(value)) return 'Not specified';
  const normalized = String(value).trim().toLowerCase();
  if (['true', 'yes', '1', 'y'].includes(normalized)) return 'Yes';
  if (['false', 'no', '0', 'n'].includes(normalized)) return 'No';
  return String(value);
};

const cleanType = (value: string | null | undefined) =>
  value?.replace(/\bdetatched\b/gi, 'Detached').trim() || '';

const toNumber = (value: unknown): number | null => {
  if (!isFilled(value)) return null;
  const numeric = Number(String(value).replace(/[$,\s]/g, ''));
  return Number.isFinite(numeric) ? numeric : null;
};

const money = (value: number) =>
  new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency: 'CAD',
    maximumFractionDigits: 0
  }).format(value);

const number = (value: number) => new Intl.NumberFormat('en-CA').format(value);

const surface =
  'rounded-[22px] border border-slate-200/80 bg-white shadow-[0_5px_30px_-20px_rgba(15,23,42,0.16)] dark:border-slate-800 dark:bg-slate-900';

const sectionTitle = 'text-[21px] font-semibold tracking-[-0.035em] text-slate-950 dark:text-white sm:text-2xl';

const iconButton =
  'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';

export function ListingShowcase({
  item,
  garage,
  floorPlanUrl,
  priceHistory,
  priceChange,
  classBadge,
  isFavorite,
  isHotlisted,
  onBack,
  onInquiry,
  onToggleFavorite,
  onToggleHotlist
}: ListingShowcaseProps) {
  const { data: media } = useListingGallery(item.model, item.interiors, item.propertyBuilder);
  const [shareStatus, setShareStatus] = useState('');
  const [footerVisible, setFooterVisible] = useState(false);
  const [activeSection, setActiveSection] = useState('overview');
  const [detailsExpanded, setDetailsExpanded] = useState(false);

  useEffect(() => {
    const footer = document.querySelector('footer');
    if (!footer || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      setFooterVisible(Boolean(entry?.isIntersecting));
    });
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const ids = ['overview', 'details', 'location'];
    const sections = ids
      .map((id) => document.getElementById(`listing-${id}`))
      .filter((element): element is HTMLElement => Boolean(element));
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveSection(visible[0].target.id.replace('listing-', ''));
      },
      { rootMargin: '-105px 0px -55% 0px', threshold: 0 }
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [item.id]);

  useEffect(() => {
    setDetailsExpanded(false);
    setActiveSection('overview');
    setShareStatus('');
  }, [item.id]);

  useEffect(() => {
    if (!shareStatus) return;
    const timeout = window.setTimeout(() => setShareStatus(''), 4000);
    return () => window.clearTimeout(timeout);
  }, [shareStatus]);

  const listPrice = toNumber(item.listPrice);
  const squareFeet = toNumber(item.size);
  const price = listPrice !== null ? money(listPrice) : 'Price on request';
  const perFoot = listPrice !== null && squareFeet !== null && squareFeet > 0
    ? Math.round(listPrice / squareFeet)
    : null;
  const floorPlan = floorPlanUrl || media?.floorPlanUrl;
  const tourUrl = item.tour3dUrl || media?.tourUrl;
  const homeType = [cleanType(item.buildingType), item.propertyStyle].filter(Boolean).join(' · ');
  const fullAddress = listingAddress(item);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`;

  const facts = [
    { label: 'Bedrooms', value: display(item.beds, '—'), Icon: BedDouble },
    { label: 'Bathrooms', value: display(item.baths, '—'), Icon: Bath },
    { label: 'Living area', value: squareFeet !== null ? `${number(squareFeet)} sq ft` : '—', Icon: Ruler },
    { label: 'Garage', value: display(garage, '—'), Icon: Home }
  ];

  const details = useMemo(() => [
    ['Home type', homeType],
    ['Model', item.model],
    ['Builder', item.propertyBuilder],
    ['Year built', item.yearBuilt],
    ['Possession', item.possession],
    ['Garage', garage],
    ['Basement', [item.basement, item.basementDevelopment].filter(Boolean).join(' · ')],
    ['Interior package', item.interiors],
    ['Flooring', item.flooring],
    ['Landscaping', booleanLabel(item.landscaped)],
    ['Side entrance', booleanLabel(item.separateEntrance)],
    ['Zero lot line', booleanLabel(item.zeroLotLine)],
    ['Den level', item.denLevel],
    ['Occupancy', item.occupancy],
    ['Condo fees', toNumber(item.condoFees) !== null ? `${money(toNumber(item.condoFees)!)} / month` : null],
  ] as Array<[string, unknown]>, [
    homeType, item.model, item.propertyBuilder, item.yearBuilt, item.possession,
    garage, item.basement, item.basementDevelopment, item.interiors,
    item.flooring, item.landscaped, item.separateEntrance, item.zeroLotLine,
    item.denLevel, item.occupancy, item.condoFees, item.appliancesIncluded
  ]);

  const features = [
    ['Separate entrance', item.separateEntrance],
    ['Landscaped', item.landscaped],
    ['Zero lot line', item.zeroLotLine],
    ['Appliances included', item.appliancesIncluded]
  ].filter(([, value]) => booleanLabel(value) === 'Yes');

  const lastUpdated = item.lastTransactionUpdate
    ? new Date(item.lastTransactionUpdate)
    : null;
  const validUpdated = lastUpdated && !Number.isNaN(lastUpdated.getTime());

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: `${item.address} | Radar`, url: window.location.href });
        return;
      }
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(window.location.href);
      setShareStatus('Listing link copied to clipboard');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setShareStatus('Unable to copy automatically. Copy the URL from your address bar.');
    }
  };

  const jumpTo = (section: string) => {
    setActiveSection(section);
    document.getElementById(`listing-${section}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-[#f6f8f7] pb-28 text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:pb-16">
      {/* Quiet, clean navigation — no duplicate pricing or oversized header */}
      <div className="border-b border-slate-200/70 bg-white/90 dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-10">
          <button
            type="button"
            onClick={onBack}
            className="group inline-flex shrink-0 items-center gap-2 rounded-lg py-2 text-xs font-semibold text-slate-600 transition hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400 sm:text-sm"
          >
            <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-1" />
            Back to inventory
          </button>
          <div className="hidden min-w-0 items-center gap-2 text-xs text-slate-400 md:flex">
            <span>Inventory</span><ChevronRight size={13} />
            <span className="max-w-40 truncate">{item.community}</span><ChevronRight size={13} />
            <span className="max-w-48 truncate font-medium text-slate-700 dark:text-slate-200">{item.address}</span>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={share} className={iconButton} aria-label="Share this property" title="Share listing">
              <Share2 size={17} />
            </button>
            {onToggleFavorite && (
              <button
                type="button"
                onClick={onToggleFavorite}
                aria-label={isFavorite ? 'Remove from saved homes' : 'Save this home'}
                aria-pressed={isFavorite}
                title={isFavorite ? 'Remove from saved homes' : 'Save this home'}
                className={`${iconButton} ${isFavorite ? 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-400' : ''}`}
              >
                <Heart size={17} className={isFavorite ? 'fill-current' : ''} />
              </button>
            )}
            {onToggleHotlist && (
              <button
                type="button"
                onClick={onToggleHotlist}
                aria-pressed={isHotlisted}
                className={`inline-flex h-10 items-center gap-2 rounded-full border px-3.5 text-xs font-semibold transition hover:-translate-y-0.5 ${isHotlisted ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'}`}
              >
                <Star size={16} className={isHotlisted ? 'fill-current' : ''} />
                <span className="hidden sm:inline">{isHotlisted ? 'Hotlisted' : 'Hotlist'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-[1320px] px-4 pt-7 sm:px-6 sm:pt-9 lg:px-10">
        {/* Top-level hierarchy: address, location, status, then gallery */}
        <header className="mb-6 flex flex-col gap-5 lg:mb-7 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {classBadge}
              {item.propertyBuilder && (
                <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                  By {item.propertyBuilder}
                </span>
              )}
            </div>
            <h1 className="text-[29px] font-semibold leading-[1.12] tracking-[-0.045em] text-slate-950 dark:text-white sm:text-[40px] lg:text-[44px]">
              {item.address}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5"><MapPin size={15} className="text-emerald-700 dark:text-emerald-400" />{item.community}, Alberta</span>
              {homeType && <span className="hidden h-1 w-1 rounded-full bg-slate-300 sm:inline-block" />}
              {homeType && <span>{homeType}</span>}
              {item.model && <span className="rounded-md bg-slate-200/60 px-2 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">{item.model}</span>}
            </div>
          </div>
          <div className="hidden shrink-0 text-right lg:block">
            <p className="text-[11px] font-semibold uppercase tracking-[0.17em] text-slate-400">Listing price</p>
            <p className="mt-1 text-[34px] font-semibold leading-tight tracking-[-0.05em] text-slate-950 dark:text-white">{price}</p>
            {perFoot !== null && <p className="mt-1 text-xs text-slate-500">${number(perFoot)} per sq ft</p>}
          </div>
        </header>

        <div className="overflow-hidden rounded-[22px] bg-slate-200 shadow-[0_20px_60px_-40px_rgba(15,23,42,0.4)] dark:bg-slate-800">
          <ListingGallery builderName={item.propertyBuilder} key={item.id} model={item.model} interior={item.interiors} address={item.address} />
        </div>
        {shareStatus && (
          <div role="status" className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
            <Copy size={14} />{shareStatus}
          </div>
        )}

        {/* Quick facts span full page width; listing action remains anchored alongside content */}
        <div className={`mt-5 grid grid-cols-2 gap-0 overflow-hidden sm:grid-cols-4 ${surface}`}>
          {facts.map(({ label, value, Icon }, index) => (
            <div key={label} className={`flex min-w-0 items-center gap-3 px-4 py-5 sm:px-6 ${index % 2 === 0 ? 'border-r border-slate-100 dark:border-slate-800 sm:border-r' : 'sm:border-r'} ${index < 2 ? 'border-b border-slate-100 dark:border-slate-800 sm:border-b-0' : ''} ${index === 3 ? 'sm:border-r-0' : ''}`}>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                <Icon size={20} strokeWidth={1.8} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{label}</p>
                <p className="mt-0.5 break-words text-sm font-semibold leading-snug text-slate-950 dark:text-white sm:text-base">{value}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-7 grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_345px] lg:gap-9">
          <div className="min-w-0 space-y-6">
            <nav aria-label="Property sections" className="sticky top-0 z-20 -mx-4 flex gap-1 overflow-x-auto border-b border-slate-200 bg-[#f6f8f7]/95 px-4 py-2 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 sm:mx-0 sm:px-0">
              {[
                ['overview', 'Overview'],
                ['details', 'Property details'],
                ['location', 'Location & schools'],
                ...(floorPlan ? [['floor-plan', 'Floor Plan']] : []),
                ...(tourUrl ? [['3d-tour', '3D Tour']] : [])
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => jumpTo(id)}
                  aria-current={activeSection === id ? 'location' : undefined}
                  className={`relative shrink-0 rounded-lg px-4 py-3 text-xs font-semibold transition sm:text-sm ${activeSection === id ? 'bg-white text-emerald-800 shadow-sm dark:bg-slate-900 dark:text-emerald-300' : 'text-slate-500 hover:bg-white/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900'}`}
                >
                  {label}
                </button>
              ))}
            </nav>

            <section id="listing-overview" className={`${surface} scroll-mt-24 p-6 sm:p-8`}>
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.15em] text-emerald-700 dark:text-emerald-400">The home</p>
                  <h2 className={sectionTitle}>A closer look at {item.model || 'your next home'}</h2>
                </div>
                <span className="hidden rounded-xl bg-emerald-50 p-3 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 sm:inline-flex"><Sparkles size={21} /></span>
              </div>
              <p className="max-w-3xl text-sm leading-7 text-slate-600 dark:text-slate-300">
                {squareFeet !== null
                  ? `Discover ${number(squareFeet)} sq ft of living space`
                  : 'Explore the layout and specifications of this property'}
                {isFilled(item.beds) ? `, featuring ${item.beds} bedroom${Number(item.beds) === 1 ? '' : 's'}` : ''}
                {isFilled(item.baths) ? ` and ${item.baths} bathroom${Number(item.baths) === 1 ? '' : 's'}` : ''}.
                {isFilled(item.propertyBuilder) ? ` Built by ${item.propertyBuilder}.` : ''}
                {isFilled(item.possession) ? ` Listed possession: ${item.possession}.` : ''}
              </p>
              {features.length > 0 && (
                <div className="mt-6 border-t border-slate-100 pt-6 dark:border-slate-800">
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Notable features</h3>
                  <div className="flex flex-wrap gap-2">
                    {features.map(([label]) => (
                      <span key={String(label)} className="inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50/70 px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-300">
                        <Check size={14} />{String(label)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div className="mt-6 flex items-start gap-2 rounded-xl bg-slate-50 px-4 py-3 text-xs leading-6 text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
                <Info size={16} className="mt-1 shrink-0" />
                Photos may represent the model or interior package rather than the exact finished home. Confirm selections and inclusions before purchase.
              </div>
            </section>

            <section id="listing-details" className={`${surface} scroll-mt-24 p-6 sm:p-8`}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.15em] text-emerald-700 dark:text-emerald-400">Specifications</p>
                  <h2 className={sectionTitle}>Property details</h2>
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Everything you need to know about this listing.</p>
                </div>
                <span className="rounded-xl bg-slate-100 p-3 text-slate-500 dark:bg-slate-800 dark:text-slate-300"><Building2 size={21} /></span>
              </div>
              <dl className="mt-6 grid gap-x-8 sm:grid-cols-2">
                {(detailsExpanded ? details : details.slice(0, 10)).map(([label, value]) => (
                  <div key={label} className="flex min-w-0 items-baseline justify-between gap-3 border-b border-slate-100 py-3.5 dark:border-slate-800">
                    <dt className="shrink-0 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">{label}</dt>
                    <dd className="min-w-0 break-words text-right text-xs font-semibold text-slate-800 dark:text-slate-100 sm:text-sm">
                      {display(value)}
                    </dd>
                  </div>
                ))}
              </dl>
              {details.length > 10 && (
                <button
                  type="button"
                  onClick={() => setDetailsExpanded((expanded) => !expanded)}
                  aria-expanded={detailsExpanded}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {detailsExpanded ? 'Show fewer details' : `View all ${details.length} details`}
                  <ArrowRight size={15} className={detailsExpanded ? '-rotate-90 transition-transform' : 'rotate-90 transition-transform'} />
                </button>
              )}
            </section>

            <section id="listing-location" className="scroll-mt-24 space-y-4">
              <div className={`${surface} p-6 sm:p-8`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.15em] text-emerald-700 dark:text-emerald-400">Neighbourhood</p>
                    <h2 className={sectionTitle}>Explore {item.community || 'the area'}</h2>
                    <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{fullAddress}</p>
                  </div>
                  <span className="rounded-xl bg-emerald-50 p-3 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400"><MapPin size={22} /></span>
                </div>
                <div className="mt-5 flex flex-col gap-4 rounded-2xl bg-slate-50 p-5 dark:bg-slate-800/60 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 rounded-full bg-white p-2 text-emerald-700 shadow-sm dark:bg-slate-900 dark:text-emerald-400"><MapPin size={18} /></span>
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold">{item.address}</p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{item.community}, Alberta</p>
                    </div>
                  </div>
                  <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100">
                    Open Google Maps <ArrowUpRight size={15} />
                  </a>
                </div>
              </div>
              <div className={`${surface} p-6 sm:p-8`}>
                <div className="flex items-center gap-3">
                  <span className="rounded-xl bg-sky-50 p-3 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300"><GraduationCap size={21} /></span>
                  <div>
                    <h2 className="text-lg font-semibold tracking-tight">Schools in the listing data</h2>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">School assignments and eligibility should be independently verified.</p>
                  </div>
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {[
                    ['Junior high', item.jrHighSchool],
                    ['Senior high', item.srHighSchool]
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">{label}</p>
                      <p className="mt-2 text-sm font-semibold leading-6">{display(value, 'Not provided')}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <ListingMediaViewer key={item.id} idPrefix="listing" floorPlanUrl={floorPlan} tourUrl={tourUrl} address={item.address} />

            <details className={`${surface} group p-5 sm:p-6`}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                <span className="inline-flex items-center gap-2"><Info size={17} className="text-slate-400" />Listing reference & disclosures</span>
                <ChevronRight size={17} className="text-slate-400 transition-transform group-open:rotate-90" />
              </summary>
              <dl className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
                <div className="flex flex-wrap justify-between gap-2"><dt className="text-slate-500">Property ID</dt><dd className="max-w-full break-all font-mono text-[11px]">{item.id}</dd></div>
                {validUpdated && (
                  <div className="flex justify-between gap-3"><dt className="text-slate-500">Last recorded update</dt><dd>{lastUpdated.toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' })}</dd></div>
                )}
                {item.dom != null && <div className="flex justify-between gap-3"><dt className="text-slate-500">Days on market</dt><dd>{item.dom}</dd></div>}
              </dl>
              <p className="mt-4 text-xs leading-6 text-slate-500 dark:text-slate-400">Information reflects recorded inventory data. Confirm current price, listing status, specifications, inclusions, possession dates and school boundaries independently.</p>
            </details>
          </div>

          {/* High-conversion action card, without fake reviews, testimonials or availability claims */}
          <aside aria-label="Listing price and status" className="space-y-4 lg:sticky lg:top-6">
            <div className={`${surface} overflow-hidden`}>
              <div className="border-b border-slate-100 p-6 pb-5 dark:border-slate-800">
                <div className="mb-4"><span className={propertyStatusBadgeClass(item.status, 'px-3 py-1.5 text-[11px] font-semibold')}>
                {formatPropertyStatusLabel(item.status)}
              </span></div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">Listing price</p>
                <div className="mt-2 flex flex-wrap items-start justify-between gap-2">
                  <p className="text-[32px] font-semibold leading-tight tracking-[-0.05em] text-slate-950 dark:text-white">{price}</p>
                  <div className="shrink-0">{priceHistory}</div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">{priceChange}{perFoot !== null && <span className="text-xs text-slate-500">${number(perFoot)} / sq ft</span>}</div>
              </div>
              <div className="p-6 pt-5">
                <div className="flex items-start gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/70">
                  <span className="rounded-lg bg-white p-2 text-emerald-700 dark:bg-slate-900 dark:text-emerald-400"><CalendarDays size={18} /></span>
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Listed possession</p>
                    <p className="mt-1 text-sm font-semibold">{display(item.possession, 'Contact for details')}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onInquiry}
                  className="group mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-4 text-sm font-semibold text-white shadow-[0_12px_24px_-14px_rgba(4,120,87,0.75)] transition hover:-translate-y-0.5 hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
                >
                  <MessageCircle size={18} /> Request a viewing <ArrowRight size={17} className="ml-auto transition-transform group-hover:translate-x-1" />
                </button>
                {floorPlan && (
                  <a href={floorPlan} target="_blank" rel="noopener noreferrer" className="mt-3 flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 px-4 py-3.5 text-xs font-semibold transition hover:border-emerald-300 hover:bg-emerald-50/50 dark:border-slate-700 dark:hover:bg-slate-800">
                    <span className="inline-flex items-center gap-2"><FileText size={17} className="text-emerald-700 dark:text-emerald-400" /> View floor plan</span><ArrowUpRight size={16} className="text-slate-400" />
                  </a>
                )}
                {tourUrl && (
                  <a href={tourUrl} target="_blank" rel="noopener noreferrer" className="mt-3 flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 px-4 py-3.5 text-xs font-semibold transition hover:border-emerald-300 hover:bg-emerald-50/50 dark:border-slate-700 dark:hover:bg-slate-800">
                    <span className="inline-flex items-center gap-2"><Play size={17} className="text-emerald-700 dark:text-emerald-400" /> Virtual tour</span><ArrowUpRight size={16} className="text-slate-400" />
                  </a>
                )}
                <p className="mt-4 text-center text-[11px] leading-5 text-slate-400">Ask about availability, incentives and finishes.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-[20px] border border-emerald-100 bg-emerald-50/80 p-4 dark:border-emerald-950 dark:bg-emerald-950/40">
              <ShieldCheck size={20} className="mt-0.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <p className="text-xs leading-6 text-emerald-900/80 dark:text-emerald-200/80">Your real estate professional can confirm the exact inclusions, pricing and availability of this home.</p>
            </div>
          </aside>
        </div>
      </main>

      {/* Compact mobile conversion bar, removed when global footer enters view */}
      {!footerVisible && (
        <div
          className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-8px_30px_-20px_rgba(15,23,42,0.3)] backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/95 lg:hidden"
          style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
        >
          <div className="min-w-0">
            <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">{formatPropertyStatusLabel(item.status)} · {item.community}</p>
            <p className="mt-0.5 truncate text-lg font-semibold tracking-tight text-slate-950 dark:text-white">{price}</p>
          </div>
          <button type="button" onClick={onInquiry} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-xs font-semibold text-white transition hover:bg-emerald-800 sm:px-5">
            Inquire <ArrowRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
