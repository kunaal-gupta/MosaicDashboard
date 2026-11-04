import { AnalyticsLayout } from "./AnalyticsLayout";
import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Home,
  Clock3,
  CheckCircle2,
  DollarSign,
  Ruler,
  Timer,
  CarFront,
  BedDouble,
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
export function CommunityInsights({
  community,
  inventory,
  sales,
  onPropertyLink,
  onBack,
}: {
  community: Community;
  inventory: InventoryItem[];
  sales: SalesItem[];
  onPropertyLink?: (id: string) => void;
  onBack?: () => void;
}) {
  const [mapFilter, setMapFilter] = useState({ category: '', search: '', visible: true });
  const [mapToolbarTarget, setMapToolbarTarget] = useState<HTMLDivElement | null>(null);
  const [market, setMarket] = useState<{community:string;mix:Record<string,[string,number][]>;active:number;pending:number;sold:number;price:number|null;area:number|null;days:number|null;months:{key:string;count:number;price:number|null;perFoot:number|null;area:number|null;beds:number|null;baths:number|null;days:number|null;minPrice:number|null;maxPrice:number|null}[]} | null>(null);
  const [marketError,setMarketError]=useState(false);
  const [marketRetry,setMarketRetry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();setMarket(null);setMarketError(false);
    fetch(`/api/inventory/community-market?${new URLSearchParams({community:community.name})}`,{signal:controller.signal})
      .then(r=>{if(!r.ok)throw new Error('Market data unavailable');return r.json();})
      .then(data=>setMarket({...data,community:community.name}))
      .catch(()=>{if(!controller.signal.aborted)setMarketError(true);});
    return ()=>controller.abort();
  },[community.name,marketRetry]);
  const allMarket=market?.community===community.name?market:null;
  const recordedMonths = allMarket?.months ?? [];
  const homeBreakdowns = [
    { key: "garageType", label: "Garage types", Icon: CarFront },
    { key: "floorArea", label: "Floor area", Icon: Ruler },
    { key: "beds", label: "Bedrooms", Icon: BedDouble },
  ];
  const jumpTo = (section: string) =>
    document
      .getElementById(
        section === "listings" ? "community-listings" : `community-${section}`,
      )
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  const metricIcons = [Home, Clock3, CheckCircle2, DollarSign, Ruler, Timer];
  const metrics = [
    ["Active listings", allMarket?.active ?? "—"],
    [
      "Pending listings",
      allMarket?.pending ?? "—",
    ],
    ["Recorded sales", allMarket?.sold ?? "—"],
    ["Median listing price", money(allMarket?.price ?? null)],
    [
      "Median living area",
      allMarket?.area ? `${Math.round(allMarket.area).toLocaleString()} sq. ft.` : "—",
    ],
    ["Median days to sell", allMarket?.days == null ? "—" : Math.round(allMarket.days)],
  ];
  const metricHelp = [
    "Currently available homes.",
    "Homes with a pending offer.",
    "Sold homes recorded in Radar.",
    "Middle listing price of active homes.",
    "Middle living area of active homes.",
    allMarket?.days == null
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
      className="mx-auto w-full max-w-7xl px-4 py-6 font-sans text-slate-900 sm:px-6 dark:text-slate-100"
    >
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
            onClick={() => jumpTo("listings")}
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
          <section id="community-market" className="scroll-mt-40">
            <p className="mb-3 text-xs text-slate-600 dark:text-slate-300">Market metrics cover all stored, non-hidden homes in this community, across all recorded dates. Listings below reflect available Radar inventory.</p>
            {marketError ? <p role="alert" className="mb-3 text-sm">Unable to load recorded market data. <button type="button" className="underline" onClick={()=>setMarketRetry(n=>n+1)}>Retry</button></p> : !allMarket && <p role="status" className="mb-3 text-sm">Loading recorded market data…</p>}
            <CommunityBuyerInsights
              inventory={inventory}
              sales={sales}
              marketMonths={allMarket?.months ?? []}
              marketMix={allMarket?.mix ?? {}}
              marketStatus={marketError ? "Market data is temporarily unavailable. Use Retry above." : !allMarket ? "Loading recorded market data…" : undefined}
              onPropertyLink={onPropertyLink}
              onBrowseListings={() => jumpTo("listings")}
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
                  Recorded Radar sales only. Months without recorded sales are
                  omitted; these figures do not represent the entire market.
                </p>
                {allMarket && (
                  <div className="community-home-breakdowns">
                    {homeBreakdowns.map(({ key, label, Icon }) => {
                      const groups = allMarket.mix[key] || [];
                      const total = groups.reduce((sum, [, count]) => sum + count, 0);
                      return (
                        <article key={key} className="community-home-breakdown" aria-label={label}>
                          <h3><Icon size={15} aria-hidden="true" />{label}</h3>
                          <p className="community-home-breakdown-caption">{total.toLocaleString()} stored homes</p>
                          <div className="community-home-breakdown-rows" tabIndex={0} role="region" aria-label={`${label} distribution`}>
                            {groups.map(([name, count]) => (
                              <div key={name} className="community-home-breakdown-row">
                                <div><span>{name}</span><span>{count.toLocaleString()} · {total ? Math.round(count / total * 100) : 0}%</span></div>
                                <div className="community-home-breakdown-track" aria-hidden="true"><span style={{ width: `${total ? count / total * 100 : 0}%` }} /></div>
                              </div>
                            ))}
                            {!groups.length && <p className="community-home-breakdown-caption">No home data recorded.</p>}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
                <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">Home profiles include stored active, pending and sold homes across all dates. Each home counts once; missing details appear as Unspecified.</p>
                {recordedMonths.length > 0 && <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">Newest months first · Scroll down for older months and sideways for more metrics</p>}
                <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">Monthly medians exclude missing or invalid values. Price range shows the lowest and highest recorded sold prices.</p>
                <div
                  role="region"
                  aria-label="Historical monthly sales"
                  tabIndex={0}
                  className="max-h-96 overflow-auto rounded-lg border border-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-slate-700"
                  style={{ scrollbarGutter: "stable" }}
                >
                  <table className="w-full min-w-[1150px] text-left text-sm tabular-nums">
                    <caption className="sr-only">Monthly recorded sales, prices, floor area, bedrooms, bathrooms and days to sell in {community.name}, newest first.</caption>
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
                          "Median days to sell",
                          "Sold price range",
                        ].map((s) => (
                          <th key={s} className="p-2 font-semibold">
                            {s}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(allMarket?.months ?? []).slice().reverse().map(({key:month,count,price,perFoot,area,beds,baths,days,minPrice,maxPrice}) => (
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
                          <td className="p-2">{days == null ? "—" : days.toLocaleString(undefined, {maximumFractionDigits: 1})}</td>
                          <td className="whitespace-nowrap p-2">{minPrice == null || maxPrice == null ? "—" : minPrice === maxPrice ? money(minPrice) : `${money(minPrice)} – ${money(maxPrice)}`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {allMarket && !allMarket.months.length && (
                    <p className="py-5 text-sm text-slate-600 dark:text-slate-300">
                      No dated sales history has been recorded for this community.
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
              Switch between list, tiles and map below.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
