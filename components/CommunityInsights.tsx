import { CHART_FILTER_KEYS, emptyChartFilters, toggleChartFilter, type ChartFilterKey } from "../backend/shared/communityChartFilters";
import { AnalyticsLayout } from "./AnalyticsLayout";
import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Home,
  Clock3,
  CheckCircle2,
  DollarSign,
  Ruler,
  Timer,
  X,
} from "lucide-react";
import { CommunityBuyerInsights } from "./CommunityBuyerInsights";
import { CommunityExplore } from "./CommunityExplore";
import { CommunityPhotos } from "./CommunityPhotos";
import { CommunityPropertyMap } from "./CommunityPropertyMap";
import type { Community, InventoryItem, SalesItem } from "../types";
const money = (value: number | null) =>
  value == null
    ? "—"
    : value.toLocaleString("en-CA", {
        style: "currency",
        currency: "CAD",
        maximumFractionDigits: 0,
      });
const soldPriceBand = (minimum: number | null, maximum: number | null) => {
  if (minimum == null || maximum == null || minimum <= 0 || maximum < minimum) return "—";
  const lower = Math.floor(minimum / 100000) * 100;
  const upper = Math.max(lower + 100, Math.ceil(maximum / 100000) * 100);
  return `$${lower.toLocaleString()}k – $${upper.toLocaleString()}k`;
};
export function CommunityInsights({
  community,
  inventory,
  sales,
  onPropertyLink,
  onBack,
  listingMode = "inventory",
}: {
  community: Community;
  inventory: InventoryItem[];
  sales: SalesItem[];
  onPropertyLink?: (id: string) => void;
  onBack?: () => void;
  listingMode?: "inventory" | "analytics";
}) {
  const [mapFilter, setMapFilter] = useState({ category: ['school', 'restaurant', 'mall', 'hospital', 'recreation'] as string[], search: '', visible: true });
  const [mapToolbarTarget, setMapToolbarTarget] = useState<HTMLDivElement | null>(null);
  const [market, setMarket] = useState<{community:string;filterKey:string;budget:{label:string;count:number}[];mix:Record<string,[string,number][]>;active:number;pending:number;sold:number;price:number|null;area:number|null;days:number|null;months:{key:string;count:number;price:number|null;perFoot:number|null;area:number|null;beds:number|null;baths:number|null;days:number|null;minPrice:number|null;maxPrice:number|null}[]} | null>(null);
  const [baseline, setBaseline] = useState<typeof market>(null);
  const [filterState,setFilterState]=useState({community:community.name,values:emptyChartFilters()});
  const filters=filterState.community===community.name?filterState.values:emptyChartFilters();
  const filterKey=JSON.stringify(filters);
  const toggleFilter=(key:ChartFilterKey,value:string)=>setFilterState(previous=>({community:community.name,values:toggleChartFilter(previous.community===community.name?previous.values:emptyChartFilters(),key,value)}));
  const clearFilters=()=>setFilterState({community:community.name,values:emptyChartFilters()});
  const appliedFilters=CHART_FILTER_KEYS.flatMap(key=>filters[key].map(value=>({key,value})));
  const filterNames:Record<ChartFilterKey,string>={months:'Month',prices:'Price',beds:'Bedrooms',floorArea:'Area',garageType:'Garage',buildingType:'Home type',propertyBuilder:'Builder'};
  const [marketError,setMarketError]=useState(false);
  const [marketRetry,setMarketRetry]=useState(0);
  const [marketLoading,setMarketLoading]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();setMarketError(false);setMarketLoading(true);
    const params=new URLSearchParams({community:community.name,filters:filterKey});
    fetch(`/api/inventory/community-market?${params}`,{signal:controller.signal})
      .then(r=>{if(!r.ok)throw new Error('Market data unavailable');return r.json();})
      .then(data=>{
        if(controller.signal.aborted)return;
        const result={...data,community:community.name,filterKey};
        setMarket(result);
        const applied=JSON.parse(filterKey);
        if(!CHART_FILTER_KEYS.some(key=>applied[key].length))setBaseline(result);
      })
      .catch(()=>{if(!controller.signal.aborted){setMarketError(true);setMarket(null);}})
      .finally(()=>{if(!controller.signal.aborted)setMarketLoading(false);});
    return ()=>controller.abort();
  },[community.name,marketRetry,filterKey]);
  const allMarket=market?.community===community.name&&market.filterKey===filterKey?market:null;
  const baseMarket=baseline?.community===community.name?baseline:null;
  const recordedMonths = allMarket?.months ?? [];
  const listingsDialog = useRef<HTMLDialogElement>(null);
  const [listingsOpen, setListingsOpen] = useState(false);
  const openListings = () => {
    listingsDialog.current?.showModal();
    setListingsOpen(true);
  };
  const listings = listingMode === "analytics" ? sales : inventory;
  const metricIcons = [Home, Clock3, CheckCircle2, DollarSign, Ruler, Timer];
  const metrics = [
    ["Active listings", baseMarket?.active ?? "—"],
    [
      "Pending listings",
      baseMarket?.pending ?? "—",
    ],
    ["Recorded sales", baseMarket?.sold ?? "—"],
    ["Median listing price", money(baseMarket?.price ?? null)],
    [
      "Median living area",
      baseMarket?.area ? `${Math.round(baseMarket.area).toLocaleString()} sq. ft.` : "—",
    ],
    ["Median days to sell", baseMarket?.days == null ? "—" : Math.round(baseMarket.days)],
  ];
  const metricHelp = [
    "Currently available homes.",
    "Homes with a pending offer.",
    "Sold homes recorded in Radar.",
    "Middle listing price of active homes.",
    "Middle living area of active homes.",
    baseMarket?.days == null
      ? "No recorded days-on-market data."
      : "Middle recorded time to sell.",
  ];
  const [activeMetric, setActiveMetric] = useState<number | null>(null);

  const metricPrefix = `community-${community.id.replace(/[^a-zA-Z0-9-]/g, "")}`;
  const sections: [string, string][] = [
    ["overview", "Overview"],
    ["market", "Market insights"],
    ["designs", "Models & interiors"],
    ["nearby", "Nearby"],
    ["listings", "Listings"],
  ];
  return (
    <section
      aria-label={`${community.name} community insights`}
className="mx-auto w-full max-w-[1450px] px-2 py-6 font-sans text-slate-900 sm:px-3 dark:text-slate-100"   >
      <button
        type="button"
        onClick={
          onBack ||
          (() => {
            window.location.href = "/inventory";
          })
        }
        className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-slate-500 transition hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-300"
      >
        <ArrowLeft size={16} />
        All communities
      </button>
      <dialog
        ref={listingsDialog}
        onClose={() => setListingsOpen(false)}
        aria-label={`Listings in ${community.name}`}
        className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl backdrop:bg-slate-950/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
      >
        <div className="sticky top-0 flex items-center justify-between gap-4 border-b border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
          <h2 className="font-serif text-xl font-bold">{community.name} listings</h2>
          <button
            type="button"
            aria-label="Close listings"
            onClick={() => listingsDialog.current?.close()}
            className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {listingsOpen && (listings.length ? (
          <ul className="divide-y divide-slate-200 dark:divide-slate-700">
            {listings.map(item => (
              <li key={item.id}>
                <button
                  type="button"
                  disabled={!onPropertyLink}
                  onClick={() => {
                    listingsDialog.current?.close();
                    onPropertyLink?.(item.id);
                  }}
                  className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <span>
                    <span className="block font-semibold">{item.address}</span>
                    <span className="text-sm text-slate-500 dark:text-slate-400">
                      {[item.status, item.buildingType, item.beds != null ? `${item.beds} beds` : null].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="font-semibold">{money(listingMode === "analytics" ? item.soldPrice ?? item.listPrice : item.listPrice)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-4 text-sm text-slate-500 dark:text-slate-400">No listings available.</p>
        ))}
      </dialog>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
              Community
            </p>
            <h1 className="mt-2 font-serif text-3xl font-bold sm:text-4xl">
              {community.name}
            </h1>
          </div>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={openListings}
            className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-500"
          >
            Explore listings ↗
          </button>
        </div>
        <nav
          aria-label="Community profile sections"
          className="sticky top-16 z-30 flex gap-2 overflow-x-auto rounded-xl border border-slate-200 bg-white/95 p-2 shadow-sm backdrop-blur md:top-20 dark:border-slate-700 dark:bg-slate-900/95"
        >
          {sections.map(([id, label]) => (
            <a
              key={id}
              href={
                id === "listings"
                  ? "#community-listings"
                  : id === "designs"
                    ? "#community-designs-section"
                    : `#community-${id}`
              }
              className="shrink-0 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-emerald-200"
            >
              {label}
            </a>
          ))}
        </nav>
        <div className="space-y-7">
          <section id="community-overview" className="scroll-mt-40">
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-3 md:grid-cols-3 xl:grid-cols-6 dark:border-slate-700 dark:bg-slate-900">
              {metrics.map(([label, value], index) => (
                <button
                  type="button"
                  key={label}
                  aria-label={`${label}: ${value}`}
                  aria-expanded={activeMetric === index}
                  onClick={() =>
                    setActiveMetric(activeMetric === index ? null : index)
                  }
                  onBlur={() => setActiveMetric(null)}
                  aria-describedby={`${metricPrefix}-${index}`}
                  className="group relative flex items-start gap-3 rounded-xl p-3 text-left transition-all duration-300 motion-safe:hover:-translate-y-1 motion-safe:hover:scale-[1.02] hover:bg-emerald-50 hover:shadow-lg dark:hover:bg-emerald-900/20 motion-safe:active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500"
                >
                  {React.createElement(metricIcons[index], {
                    className:
                      "h-5 w-5 shrink-0 text-emerald-700 transition-transform duration-300 motion-safe:group-hover:scale-125 dark:text-emerald-400",
                    "aria-hidden": true,
                  })}
                  <span className="min-w-0">
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      {label}
                    </span>
                    <span className="mt-1 block text-sm font-bold tabular-nums">
                      {value}
                    </span>
                  </span>
                  <span
                    role="tooltip"
                    id={`${metricPrefix}-${index}`}
                    className={`${activeMetric === index ? "visible opacity-100" : "invisible opacity-0"} absolute left-0 top-full z-40 mt-2 w-64 max-w-full rounded-xl bg-slate-900 p-3 text-xs leading-5 text-white shadow-xl group-hover:visible group-hover:opacity-100 group-focus:visible group-focus:opacity-100 dark:bg-slate-100 dark:text-slate-900`}
                  >
                    {metricHelp[index]}
                  </span>
                </button>
              ))}
            </div>
            <CommunityPhotos community={community} />
          </section>
          <section id="community-market" className="community-chart-section scroll-mt-40">
            <p className="mb-3 text-xs text-slate-600 dark:text-slate-300">Charts use stored community data. Chart filters do not change the listings below.</p>
            {marketError ? <p role="alert" className="mb-3 text-sm">Unable to load recorded market data. <button type="button" className="underline" onClick={()=>setMarketRetry(n=>n+1)}>Retry</button></p> : !allMarket && <p role="status" className="mb-3 text-sm">Loading recorded market data…</p>}
            {appliedFilters.length > 0 && (
              <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950" aria-label="Applied chart filters">
                <span className="text-xs font-semibold">Chart filters</span>
                {appliedFilters.map(({key,value})=>(
                  <button key={`${key}:${value}`} type="button" onClick={()=>toggleFilter(key,value)}
                    aria-label={`Remove ${filterNames[key]} filter: ${value}`}
                    className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-200">
                    {filterNames[key]}: {value}<span aria-hidden="true">×</span>
                  </button>
                ))}
                <button type="button" onClick={clearFilters} className="ml-auto text-xs font-semibold text-emerald-800 underline dark:text-emerald-200">Clear all</button>
              </div>
            )}
            <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">Select one or more bars or legend items to filter charts only. Property listings stay unchanged.</p>
            {marketLoading && <p role="status" className="mb-2 text-xs">Updating charts…</p>}
            <CommunityBuyerInsights
              chartFilters={filters}
              onChartFilterToggle={toggleFilter}
              baselineMix={baseMarket?.mix}
              baselineMonths={baseMarket?.months}
              marketBudget={allMarket?.budget ?? []}
              inventory={inventory}
              sales={sales}
              marketMonths={allMarket?.months ?? []}
              marketMix={allMarket?.mix ?? {}}
              marketStatus={marketError ? "Market data is temporarily unavailable. Use Retry above." : !allMarket ? "Loading recorded market data…" : undefined}
              onPropertyLink={onPropertyLink}
              onBrowseListings={openListings}
            />
            <div className="mt-5">
              <section
                id="community-history"
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900"
              >
                <h2 className="font-semibold">
                  Historical sales insights · {(allMarket?.months.length ?? 0)} recorded{" "}
                  {(allMarket?.months.length ?? 0) === 1 ? "month" : "months"}
                </h2>
                <p className="my-3 text-xs text-slate-600 dark:text-slate-300">
                  Recorded sales, newest first. Empty months omitted; medians exclude missing values.
                  Price bands round outward to $100k. Scroll for more.
                </p>
                <div
                  role="region"
                  aria-label="Historical monthly sales"
                  tabIndex={0}
                  className="max-h-96 overflow-auto rounded-lg border border-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-slate-700"
                  style={{ scrollbarGutter: "stable" }}
                >
                  <table className="community-sales-history-table w-full min-w-[1150px] text-left text-base tabular-nums">
                    <caption className="sr-only">Monthly recorded sales, prices, floor area, bedrooms, bathrooms in {community.name}, newest first.</caption>
                    <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      <tr>
                        {[
                          "Month",
                          "Sales",
                          "Median sold price",
                          "Median $ / sq. ft.",
                          "Median area (sq. ft.)",
                          "Median beds",
                          "Median baths",
                          "Sold price band",
                        ].map((s) => (
                          <th key={s} className="p-2 font-semibold">
                            {s}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(allMarket?.months ?? []).slice().reverse().map(({key:month,count,price,perFoot,area,beds,baths,minPrice,maxPrice}) => (
                        <tr
                          key={month}
                          className="border-b border-slate-100 even:bg-slate-50/60 hover:bg-emerald-50/50 dark:border-slate-800 dark:even:bg-slate-800/30 dark:hover:bg-emerald-950/30"
                        >
                          <td className="p-2">
                            {new Date(
                              `${month}-15T12:00:00Z`,
                            ).toLocaleDateString("en-CA", {
                              month: "short",
                              year: "numeric",
                              timeZone: "UTC",
                            })}
                          </td>
                          <td className="p-2">{count}</td>
                          <td className="p-2">
                            {money(price)}
                          </td>
                          <td className="p-2">
                            {money(perFoot)}
                          </td>
                          <td className="p-2">{area == null ? "—" : Math.round(area).toLocaleString()}</td>
                          <td className="p-2">{beds == null ? "—" : beds.toLocaleString(undefined, {maximumFractionDigits: 1})}</td>
                          <td className="p-2">{baths == null ? "—" : baths.toLocaleString(undefined, {maximumFractionDigits: 2})}</td>
                          <td className="whitespace-nowrap p-2" title={minPrice != null && maxPrice != null ? `Recorded range: ${money(minPrice)} – ${money(maxPrice)}` : undefined}>{soldPriceBand(minPrice, maxPrice)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {allMarket && !allMarket.months.length && (
                    <p className="py-5 text-sm text-slate-600 dark:text-slate-300">
                      {appliedFilters.length ? "No recorded sales match the chart filters." : "No dated sales history has been recorded for this community."}
                    </p>
                  )}
                </div>
              </section>
            </div>
          </section>
          <div id="community-designs-section" className="scroll-mt-40">
            <CommunityExplore
              community={community}
              inventory={inventory}
              sales={sales}
              section="designs"
            />
          </div>
          <section id="community-nearby" className="scroll-mt-40" aria-label="Community map and nearby places">
            <AnalyticsLayout
              key={community.id}
              title="Everyday places nearby"
              sidebarLabel="nearby places"
              storageKey="radar-community-profile-places-collapsed"
              sidebar={
                <CommunityExplore
                  key={community.id}
                  compact
                  toolbarTarget={mapToolbarTarget}
                  onMapFilterChange={setMapFilter}
                  community={community}
                  inventory={inventory}
                  sales={sales}
                  section="places"
                  placesId={`profile-community-places-${community.id}`}
                />
              }
            >
              <div className="relative min-w-0 overflow-hidden lg:h-full">
                <div ref={setMapToolbarTarget} className="absolute left-2 right-16 top-2 z-20 max-h-[35%] overflow-y-auto sm:right-20" />
                <CommunityPropertyMap
                  plain
                  amenityFilter={mapFilter}
                  community={community}
                  items={inventory.length ? inventory : sales}
                  mode={inventory.length ? "inventory" : "analytics"}
                  onPropertyLink={onPropertyLink}
                />
              </div>
            </AnalyticsLayout>
          </section>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <h2 className="font-semibold">Homes in {community.name}</h2>
            <span className="text-slate-500 dark:text-slate-400">
              Browse community listings below.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
