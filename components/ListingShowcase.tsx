import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Bath,
  BedDouble,
  Building2,
  CalendarDays,
  Check,
  FileText,
  GraduationCap,
  Heart,
  Home,
  MapPin,
  MessageCircle,
  Play,
  Ruler,
  Share2,
  ShieldCheck,
  Star
} from 'lucide-react';
import type { InventoryItem } from '../types';
import { ListingGallery } from './ListingGallery';
import { useListingGallery } from './api/useListingGallery';
import { formatPropertyStatusLabel, propertyStatusBadgeClass } from './utils/propertyStatusStyles';

const booleanLabel = (value: unknown) =>
  value == null || value === ''
    ? 'Not specified'
    : ['true', 'yes', '1', 'y'].includes(String(value).toLowerCase())
      ? 'Yes'
      : ['false', 'no', '0', 'n'].includes(String(value).toLowerCase())
        ? 'No'
        : String(value);
const cleanType = (value: string | null | undefined) =>
  value?.replace(/\bdetatched\b/gi, 'Detached') || '';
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
}: {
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
}) {
  const { data: media } = useListingGallery(item.model);
  const [shareStatus, setShareStatus] = useState('');
  const [footerVisible, setFooterVisible] = useState(false);
  useEffect(() => {
    const footer = document.querySelector('footer');
    if (!footer) return;
    const observer = new IntersectionObserver((entries) =>
      setFooterVisible(entries[0].isIntersecting)
    );
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.address}, ${item.community}, Alberta`)}`;
  const price = item.listPrice
    ? `$${Number(item.listPrice).toLocaleString('en-CA')}`
    : 'Price on request';
  const perFoot =
    item.listPrice && item.size ? Math.round(Number(item.listPrice) / Number(item.size)) : null;
  const floorPlan = floorPlanUrl || media?.floorPlanUrl;
  const details = [
    ['Home type', [cleanType(item.buildingType), item.propertyStyle].filter(Boolean).join(' · ')],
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
    [
      'Condo fees',
      item.condoFees != null ? `$${Number(item.condoFees).toLocaleString('en-CA')} / month` : null
    ],
    ['Appliances included', booleanLabel(item.appliancesIncluded)]
  ];
  const facts = [
    { label: 'Bedrooms', value: item.beds ?? '—', Icon: BedDouble },
    { label: 'Bathrooms', value: item.baths ?? '—', Icon: Bath },
    {
      label: 'Living space',
      value: item.size ? `${Number(item.size).toLocaleString()} sq. ft.` : '—',
      Icon: Ruler
    },
    { label: 'Garage', value: garage, Icon: Home }
  ];
  const features = [
    ['Side entrance', item.separateEntrance],
    ['Landscaped', item.landscaped],
    ['Zero lot line', item.zeroLotLine],
    ['Appliances included', item.appliancesIncluded]
  ].filter(([, value]) => booleanLabel(value) === 'Yes');
  const lastUpdated = item.lastTransactionUpdate ? new Date(item.lastTransactionUpdate) : null;
  const share = async () => {
    try {
      if (navigator.share)
        await navigator.share({ title: `${item.address} | Radar`, url: window.location.href });
      else {
        await navigator.clipboard.writeText(window.location.href);
        setShareStatus('Listing link copied');
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        setShareStatus('Copy the listing URL from your address bar to share it.');
    }
  };
  return (
    <div className="min-h-screen bg-[#f7f8fa] pb-24 text-slate-950 dark:bg-slate-950 dark:text-white sm:pb-12">
      <div className="border-b border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-lg px-1 py-2 text-xs font-semibold text-slate-600 transition hover:text-emerald-700 dark:text-slate-300"
          >
            <ArrowLeft size={16} /> Back to listings
          </button>
          <nav
            aria-label="Breadcrumb"
            className="hidden min-w-0 items-center gap-2 text-xs text-slate-400 md:flex"
          >
            <span>Inventory</span>
            <span>/</span>
            <span>{item.community}</span>
            <span>/</span>
            <span className="max-w-60 truncate text-slate-600 dark:text-slate-300">
              {item.address}
            </span>
          </nav>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={share}
              aria-label="Share listing"
              className="rounded-full border border-slate-200 p-2.5 text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              <Share2 size={16} />
            </button>
            {onToggleFavorite && (
              <button
                type="button"
                onClick={onToggleFavorite}
                aria-label={isFavorite ? 'Remove from saved properties' : 'Save property'}
                aria-pressed={isFavorite}
                className={`rounded-full border p-2.5 transition ${isFavorite ? 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-900 dark:bg-rose-950' : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'}`}
              >
                <Heart size={16} className={isFavorite ? 'fill-current' : ''} />
              </button>
            )}
            {onToggleHotlist && (
              <button
                type="button"
                onClick={onToggleHotlist}
                aria-pressed={isHotlisted}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-2.5 text-xs font-semibold ${isHotlisted ? 'border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-900 dark:bg-orange-950 dark:text-orange-300' : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'}`}
              >
                <Star size={15} className={isHotlisted ? 'fill-current' : ''} />
                <span className="hidden sm:inline">
                  {isHotlisted ? 'In hotlist' : 'Add to hotlist'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
      <main className="mx-auto max-w-7xl px-4 pt-5 sm:px-8 sm:pt-7">
        <header className="mb-6 grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={propertyStatusBadgeClass(item.status, 'px-3 py-1 text-[10px]')}>
                {formatPropertyStatusLabel(item.status)}
              </span>
              {classBadge}
              {item.propertyBuilder && (
                <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[10px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                  {item.propertyBuilder}
                </span>
              )}
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-emerald-700 dark:text-emerald-400">
              <MapPin size={14} /> {item.community}, Alberta
            </p>
            <h1 className="mt-2 text-[1.8rem] font-bold leading-tight tracking-tight sm:text-4xl">
              {item.address}
            </h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {[item.model, cleanType(item.buildingType), item.propertyStyle]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <div className="hidden pb-1 text-right sm:block">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
              Offered at
            </p>
            <p className="mt-1.5 text-3xl font-bold tracking-tight">{price}</p>
            {perFoot && (
              <p className="mt-1 text-xs text-slate-400">${perFoot.toLocaleString()} / sq. ft.</p>
            )}
          </div>
        </header>
        <ListingGallery
          key={item.id}
          model={item.model}
          interior={item.interiors}
          address={item.address}
        />
        {shareStatus && (
          <p
            role="status"
            className="mt-3 text-sm font-medium text-emerald-700 dark:text-emerald-300"
          >
            {shareStatus}
          </p>
        )}
        <div className="mt-7 grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-9">
          <div className="min-w-0 space-y-6">
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-4 sm:gap-0 sm:p-5">
              {facts.map(({ label, value, Icon }) => (
                <div key={label} className="flex items-start gap-3 py-1 sm:px-3 sm:first:pl-0">
                  <Icon
                    size={20}
                    strokeWidth={1.6}
                    className="mt-1 shrink-0 text-emerald-700 dark:text-emerald-400"
                  />
                  <div className="min-w-0">
                    <p className="text-[10px] text-slate-500">{label}</p>
                    <p className="mt-1 text-sm font-semibold leading-5">{value}</p>
                  </div>
                </div>
              ))}
            </div>

            <nav
              aria-label="Listing sections"
              className="flex gap-6 border-b border-slate-200 pb-3 text-xs font-semibold text-slate-500 dark:border-slate-800"
            >
              <a href="#home-overview" className="text-emerald-700 dark:text-emerald-400">
                Overview
              </a>
              <a href="#home-details" className="hover:text-emerald-700">
                Home details
              </a>
              <a href="#home-location" className="hover:text-emerald-700">
                Community & location
              </a>
            </nav>
            <section
              id="home-overview"
              className="scroll-mt-24 rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-7"
            >
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
                Make yourself at home
              </p>
              <h2 className="mt-2 text-xl font-semibold tracking-tight">
                Discover {item.model || 'this home'} in {item.community}
              </h2>
              <p className="mt-4 text-sm leading-7 text-slate-500 dark:text-slate-400">
                {item.size
                  ? `Offering ${Number(item.size).toLocaleString()} sq. ft. of living space`
                  : 'Explore the layout and features of this home'}
                {item.beds ? ` with ${item.beds} bedrooms` : ''}
                {item.baths ? ` and ${item.baths} bathrooms` : ''}.
                {item.garageType ? ` Parking includes a ${garage.toLowerCase()} garage.` : ''}
                {item.possession ? ` Possession is listed as ${item.possession}.` : ''} Browse the
                model photography above, then connect with a real estate professional to confirm the
                finishes and availability of this specific property.
              </p>
              {!!features.length && (
                <div className="mt-5 flex flex-wrap gap-2">
                  {features.map(([label]) => (
                    <span
                      key={String(label)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300"
                    >
                      <Check size={13} />
                      {String(label)}
                    </span>
                  ))}
                </div>
              )}
            </section>
            <section
              id="home-details"
              className="scroll-mt-24 rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-7"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-semibold tracking-tight">The details that matter</h2>
                <Building2 size={22} className="text-emerald-600" />
              </div>
              <dl className="mt-5 grid gap-x-8 sm:grid-cols-2">
                {details.map(([label, value]) => (
                  <div
                    key={String(label)}
                    className="flex items-start justify-between gap-4 border-b border-slate-100 py-3.5 last:border-0 dark:border-slate-800"
                  >
                    <dt className="shrink-0 text-xs leading-5 text-slate-500">{label}</dt>
                    <dd className="max-w-[65%] text-right text-xs font-semibold leading-5">
                      {value == null || value === '' ? 'Not specified' : value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
            <section id="home-location" className="scroll-mt-24 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                <span className="inline-flex rounded-xl bg-sky-50 p-2.5 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300">
                  <GraduationCap size={22} />
                </span>
                <h2 className="mt-4 text-lg font-semibold">Schools nearby</h2>
                <dl className="mt-4 space-y-4">
                  {[
                    ['Junior high', item.jrHighSchool],
                    ['Senior high', item.srHighSchool]
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                        {label}
                      </dt>
                      <dd className="mt-1.5 text-xs leading-6 text-slate-700 dark:text-slate-300">
                        {value || 'Ask about schools in this community.'}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="flex flex-col items-start rounded-2xl bg-emerald-950 p-6 text-white">
                <span className="inline-flex rounded-xl bg-white/10 p-2.5 text-emerald-300">
                  <MapPin size={22} />
                </span>
                <h2 className="mt-4 text-lg font-semibold">Around {item.community}</h2>
                <p className="mt-3 flex-1 text-xs leading-6 text-emerald-100/70">
                  Take a closer look at the address, nearby amenities and the surrounding
                  neighbourhood before your visit.
                </p>
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex items-center gap-2 border-b border-emerald-300/30 pb-1 text-xs font-semibold text-emerald-200"
                >
                  Explore on Google Maps <ArrowUpRight size={15} />
                </a>
              </div>
            </section>
            <details className="rounded-2xl border border-slate-200/80 bg-white p-5 text-xs dark:border-slate-800 dark:bg-slate-900">
              <summary className="cursor-pointer font-semibold text-slate-600 dark:text-slate-300">
                Listing information & reference
              </summary>
              <dl className="mt-4 space-y-3 text-slate-500">
                <div className="flex flex-wrap justify-between gap-2">
                  <dt>Property ID</dt>
                  <dd className="break-all font-mono text-[10px]">{item.id}</dd>
                </div>
                {lastUpdated && !Number.isNaN(lastUpdated.getTime()) && (
                  <div className="flex justify-between gap-3">
                    <dt>Last recorded update</dt>
                    <dd>
                      {lastUpdated.toLocaleDateString('en-CA', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric'
                      })}
                    </dd>
                  </div>
                )}
                {item.dom != null && (
                  <div className="flex justify-between">
                    <dt>Days on market</dt>
                    <dd>{item.dom}</dd>
                  </div>
                )}
              </dl>
              <p className="mt-4 text-[11px] leading-6 text-slate-400">
                Information reflects the latest recorded inventory update. Confirm pricing,
                availability, specifications and school boundaries before purchase.
              </p>
            </details>
          </div>
          <aside className="space-y-4 lg:sticky lg:top-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/[0.04] dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                    Offered at
                  </p>
                  <p className="mt-2 text-3xl font-bold tracking-tight">{price}</p>
                </div>
                {priceHistory}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {priceChange}
                {perFoot && (
                  <span className="text-xs text-slate-400">
                    ${perFoot.toLocaleString()} / sq. ft.
                  </span>
                )}
              </div>
              <div className="my-6 border-t border-slate-100 dark:border-slate-800" />
              <div className="flex items-start gap-3">
                <CalendarDays size={19} className="mt-0.5 shrink-0 text-emerald-600" />
                <div>
                  <p className="text-[10px] text-slate-400">Possession</p>
                  <p className="mt-1 text-sm font-semibold">
                    {item.possession || 'Contact for availability'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onInquiry}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-emerald-600/15 transition hover:bg-emerald-800"
              >
                <MessageCircle size={17} /> Schedule a viewing
              </button>
              {floorPlan && (
                <a
                  href={floorPlan}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-xs font-semibold transition hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <FileText size={16} /> View floor plan <ArrowUpRight size={13} />
                </a>
              )}
              {media?.tourUrl && (
                <a
                  href={media.tourUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-xs font-semibold transition hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <Play size={15} /> Explore the 3D tour <ArrowUpRight size={13} />
                </a>
              )}
              <p className="mt-4 text-center text-[10px] leading-5 text-slate-400">
                Ask about availability, incentives and the finishes in this home.
              </p>
            </div>
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/40">
              <ShieldCheck
                size={20}
                className="mt-0.5 shrink-0 text-emerald-700 dark:text-emerald-300"
              />
              <p className="text-[11px] leading-6 text-emerald-900/75 dark:text-emerald-200/75">
                Model photos illustrate available designs. Your real estate professional can confirm
                what is included at this address.
              </p>
            </div>
          </aside>
        </div>
      </main>
      <div
        style={{
          display: footerVisible ? 'none' : undefined,
          paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))'
        }}
        className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 border-t border-slate-200 bg-white/95 px-5 py-3 backdrop-blur dark:border-slate-700 dark:bg-slate-900/95 lg:hidden"
      >
        <div>
          <p className="text-[10px] text-slate-400">
            {formatPropertyStatusLabel(item.status)} · {item.community}
          </p>
          <p className="mt-0.5 text-lg font-bold">{price}</p>
        </div>
        <button
          type="button"
          onClick={onInquiry}
          className="rounded-xl bg-emerald-700 px-5 py-3 text-xs font-semibold text-white"
        >
          Request details
        </button>
      </div>
    </div>
  );
}
