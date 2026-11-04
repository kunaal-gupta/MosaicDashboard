import React, { useMemo, useState } from "react";
import {
  Building2,
  ChartColumn,
  Home,
  SlidersHorizontal,
  TrendingUp,
} from "lucide-react";
import type { InventoryItem, SalesItem } from "../types";
const money = (value: number | null) =>
  value == null
    ? "—"
    : value.toLocaleString("en-CA", {
        style: "currency",
        currency: "CAD",
        maximumFractionDigits: 0,
      });
const median = (values: number[]) => {
  const a = values
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b);
  return a.length
    ? (a[Math.floor(a.length / 2)] + a[Math.floor((a.length - 1) / 2)]) / 2
    : null;
};
const card =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900";
const muted = "text-sm text-slate-600 dark:text-slate-300";
const bands = [
  { label: "Under $400k", min: 0, max: 400000 },
  { label: "$400–499k", min: 400000, max: 500000 },
  { label: "$500–599k", min: 500000, max: 600000 },
  { label: "$600–799k", min: 600000, max: 800000 },
  { label: "$800k+", min: 800000, max: Infinity },
];
export function CommunityBuyerInsights({
  inventory,
  sales,
  onPropertyLink,
  onBrowseListings,
  marketMonths,
  marketMix,
  marketStatus,
}: {
  marketStatus?: string;
  marketMix?: Record<string,[string,number][]>;
  marketMonths?: {key:string;count:number;price:number|null;perFoot:number|null}[];
  inventory: InventoryItem[];
  sales: SalesItem[];
  onPropertyLink?: (id: string) => void;
  onBrowseListings?: () => void;
}) {
  const [trend, setTrend] = useState<"price" | "sales">("price");
  const [period, setPeriod] = useState("all");
  const [highlightedMix, setHighlightedMix] = useState<string | null>(null);
  const [mix, setMix] = useState<"beds" | "buildingType" | "propertyBuilder">(
    "beds",
  );
  const [budget, setBudget] = useState("");
  const [bedrooms, setBedrooms] = useState("");
  const [bathrooms, setBathrooms] = useState("");
  const [minArea, setMinArea] = useState("");
  const [maxArea, setMaxArea] = useState("");
  const [garage, setGarage] = useState("");
  const [band, setBand] = useState<number | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const data = useMemo(() => {
    const available = inventory.filter(
      (p) => p.status === "Active" || p.status === "Pending",
    );
    const priced = available.filter(
      (p) => Number.isFinite(Number(p.listPrice)) && Number(p.listPrice) > 0,
    );
    const map = new Map<string, SalesItem[]>();
    for (const p of sales) {
      if (p.status !== "Sold" || !p.soldDate) continue;
      const d = new Date(p.soldDate);
      if (!Number.isFinite(d.getTime())) continue;
      const key = d.toISOString().slice(0, 7);
      map.set(key, [...(map.get(key) || []), p]);
    }
    const months = [...map]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, rows]) => ({
        key,
        label: new Date(`${key}-15T12:00:00Z`).toLocaleDateString("en-CA", {
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        }),
        count: rows.length,
        price: median(rows.map((p) => Number(p.soldPrice))),
      }));
    return {
      available,
      priced,
      months: marketMonths ? marketMonths.map(m=>({...m,label:new Date(`${m.key}-15T12:00:00Z`).toLocaleDateString("en-CA",{month:"short",year:"numeric",timeZone:"UTC"})})) : months,
      bins: bands.map((b) => ({
        ...b,
        count: priced.filter(
          (p) => Number(p.listPrice) >= b.min && Number(p.listPrice) < b.max,
        ).length,
      })),
      perFoot: median(
        priced
          .filter((p) => Number(p.size) > 0)
          .map((p) => Number(p.listPrice) / Number(p.size)),
      ),
    };
  }, [inventory, sales, marketMonths]);
  const months =
    period === "all" ? data.months : data.months.slice(-Number(period));
  const points = months.filter((m) => trend === "sales" || m.price != null);
  const maximum = Math.max(
    trend === "sales" ? 2 : 1,
    ...points.map((m) => (trend === "sales" ? m.count : Number(m.price))),
  );
  const firstTime = months.length ? Date.parse(`${months[0].key}-01`) : 0;
  const lastTime = months.length
    ? Date.parse(`${months[months.length - 1].key}-01`)
    : 0;
  const selected =
    months.find((m) => m.key === selectedMonth) || points[points.length - 1];
  const groups = useMemo(() => {
    if (marketMix) return marketMix[mix] ?? [];
    const map = new Map<string, number>();
    for (const p of data.available.length
      ? data.available
      : sales.filter((p) => p.status === "Sold")) {
      const value =
        mix === "beds"
          ? p.beds != null
            ? `${p.beds} bedrooms`
            : "Unspecified"
          : String(p[mix] || "Unspecified");
      map.set(value, (map.get(value) || 0) + 1);
    }
    return [...map].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [data.available, mix, sales, marketMix]);
  const mixTotal = groups.reduce((sum, [, count]) => sum + count, 0);
  const selectedMix = groups.find(([name]) => name === highlightedMix);
  const mixColors = [
    "#0d9488",
    "#7c3aed",
    "#0284c7",
    "#d97706",
    "#db2777",
    "#475569",
    "#65a30d",
  ];
  const garageTypes = [
    ...new Map<string,string>(
      data.available
        .filter((p) => p.garageType?.trim())
        .map((p) => [p.garageType!.trim().toLowerCase(), p.garageType!.trim()]),
    ).values(),
  ].sort((a, b) => a.localeCompare(b));
  const filterInputClass =
    "mt-1 block w-full min-w-0 rounded-lg bg-[#f7f8f9] px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-slate-800 dark:text-white";
  const maximumCount = Math.max(1, ...data.bins.map((b) => b.count));
  const filtered = data.priced
    .filter(
      (p) =>
        (!budget || Number(p.listPrice) <= Number(budget)) &&
        (!bedrooms || (p.beds != null && Number(p.beds) >= Number(bedrooms))) &&
        (!bathrooms ||
          (p.baths != null && Number(p.baths) >= Number(bathrooms))) &&
        (!minArea || (p.size != null && Number(p.size) >= Number(minArea))) &&
        (!maxArea || (p.size != null && Number(p.size) <= Number(maxArea))) &&
        (!garage || p.garageType?.trim().toLowerCase() === garage) &&
        (band == null ||
          (Number(p.listPrice) >= bands[band].min &&
            Number(p.listPrice) < bands[band].max)),
    )
    .sort((a, b) => Number(a.listPrice) - Number(b.listPrice));
  const cheapest = data.priced.length
    ? Math.min(...data.priced.map((p) => Number(p.listPrice)))
    : null;
  return (
    <section aria-label="Buyer insights" className="mt-6 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700 dark:text-emerald-300">
            Your buying picture
          </p>
          <h2 className="mt-1 text-2xl font-bold">
            Find your fit in the neighbourhood
          </h2>
          <p className={`${muted} mt-1`}>
            Compare recorded sales with the homes available today.
          </p>
        </div>
        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          {data.available.length} active and pending homes to explore
        </span>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <div id="community-trends" className={`${card} scroll-mt-24`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 font-semibold">
                <TrendingUp size={18} className="text-emerald-600" />
                Recorded market trends
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {trend === "price"
                  ? "Monthly median sold price"
                  : "Number of recorded sales by month"}
              </p>
            </div>
            <label className="text-xs text-slate-600 dark:text-slate-300">
              History{" "}
              <select
                aria-label="Sales history period"
                value={period}
                onChange={(e) => {
                  setPeriod(e.target.value);
                  setSelectedMonth(null);
                }}
                className="ml-1 rounded-lg border border-slate-200 bg-white p-1.5 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              >
                <option value="6">Latest 6 recorded months</option>
                <option value="12">Latest 12 recorded months</option>
                <option value="all">All recorded months</option>
              </select>
            </label>
          </div>
          <div className="mt-4 inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(["price", "sales"] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={trend === t}
                onClick={() => setTrend(t)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${trend === t ? "bg-white text-emerald-800 shadow-sm dark:bg-slate-700 dark:text-emerald-200" : "text-slate-600 dark:text-slate-300"}`}
              >
                {t === "price" ? "Sold price" : "Sales activity"}
              </button>
            ))}
          </div>
          {points.length ? (
            <>
              <div
                className="mt-4 flex min-h-12 items-baseline justify-between gap-3"
                aria-live="polite"
              >
                <strong className="text-2xl tabular-nums">
                  {selected
                    ? trend === "price"
                      ? money(selected.price)
                      : `${selected.count} sales`
                    : "—"}
                </strong>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {selected?.label} · {selected?.count} recorded sales
                </span>
              </div>
              <svg
                viewBox="0 0 640 215"
                className="w-full overflow-visible"
                role="img"
                aria-label={
                  trend === "price"
                    ? "Monthly median sold price chart"
                    : "Monthly recorded sales chart"
                }
              >
                <title>
                  {trend === "price"
                    ? "Monthly median sold price"
                    : "Monthly recorded sales"}
                  . Focus a bar for its value.
                </title>
                {[0, 0.5, 1].map((n) => (
                  <g key={n}>
                    <line
                      x1="65"
                      x2="620"
                      y1={170 - n * 140}
                      y2={170 - n * 140}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-700"
                      strokeDasharray="4 4"
                    />
                    <text
                      x="56"
                      y={174 - n * 140}
                      textAnchor="end"
                      fontSize="11"
                      fill="currentColor"
                      className="text-slate-500 dark:text-slate-400"
                    >
                      {trend === "price"
                        ? `$${Math.round((maximum * n) / 1000)}k`
                        : Math.round(maximum * n)}
                    </text>
                  </g>
                ))}
                {points.map((m) => {
                  const value = trend === "sales" ? m.count : Number(m.price);
                  const x =
                    lastTime === firstTime
                      ? 342
                      : 85 +
                        ((Date.parse(`${m.key}-01`) - firstTime) /
                          (lastTime - firstTime)) *
                          515;
                  const width = Math.max(
                    4,
                    Math.min(28, 400 / Math.max(1, months.length)),
                  );
                  const h = (value / maximum) * 140;
                  return (
                    <g key={m.key}>
                      <rect
                        tabIndex={0}
                        role="button"
                        aria-label={`${m.label}: ${trend === "price" ? money(m.price) : `${m.count} sales`}`}
                        onMouseEnter={() => setSelectedMonth(m.key)}
                        onFocus={() => setSelectedMonth(m.key)}
                        onClick={() => setSelectedMonth(m.key)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedMonth(m.key);
                          }
                        }}
                        x={x - width / 2}
                        y={170 - h}
                        width={width}
                        height={Math.max(2, h)}
                        rx="3"
                        className={`cursor-pointer outline-offset-4 ${selected?.key === m.key ? "fill-emerald-500" : "fill-teal-700 dark:fill-teal-500"}`}
                      >
                        <title>
                          {m.label}: {money(m.price)} · {m.count} sales
                        </title>
                      </rect>
                    </g>
                  );
                })}
                <text
                  x="65"
                  y="203"
                  fill="currentColor"
                  fontSize="11"
                  className="text-slate-500 dark:text-slate-400"
                >
                  {months[0]?.label}
                </text>
                <text
                  x="620"
                  y="203"
                  textAnchor="end"
                  fill="currentColor"
                  fontSize="11"
                  className="text-slate-500 dark:text-slate-400"
                >
                  {months.length > 1 ? months[months.length - 1]?.label : ""}
                </text>
              </svg>
            </>
          ) : (
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-center">
              <ChartColumn className="text-slate-400" size={32} />
              <p className={muted}>
                {marketStatus || `No ${trend === "price" ? "priced, dated sales" : "dated sales"} have been recorded for this community yet.`}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Current listing prices are shown in the budget chart.
              </p>
            </div>
          )}
          <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
            Based on all stored analytics sales for this community, including older
            sales and homes that have since been relisted. Repeated updates to the
            same sale count once. Missing months are not zero sales. Median changes
            may reflect a different mix of homes.
          </p>
        </div>
        <div className={card}>
          <h3 className="flex items-center gap-2 font-semibold">
            <SlidersHorizontal size={18} className="text-sky-600" />
            What does your budget buy?
          </h3>
          <p className={`${muted} mt-1`}>
            Select a price range to explore matching active and pending homes.
          </p>
          <div className="mt-5 space-y-4">
            {data.bins.map((b, i) => (
              <button
                type="button"
                key={b.label}
                aria-pressed={band === i}
                onClick={() => setBand(band === i ? null : i)}
                className={`block w-full rounded-lg p-2 text-left transition ${band === i ? "bg-sky-50 ring-1 ring-sky-300 dark:bg-sky-950 dark:ring-sky-700" : "hover:bg-slate-50 dark:hover:bg-slate-800"}`}
              >
                <span className="mb-2 flex items-center justify-between gap-2 text-xs font-semibold">
                  <span>{b.label}</span>
                  <span className="text-slate-600 dark:text-slate-300">
                    {b.count} {b.count === 1 ? "home" : "homes"}
                    {band === i ? " · Selected" : ""}
                  </span>
                </span>
                <span className="block h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <span
                    className="block h-full rounded-full bg-sky-600 dark:bg-sky-400"
                    style={{ width: `${(b.count / maximumCount) * 100}%` }}
                  />
                </span>
              </button>
            ))}
          </div>
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            {data.available.length - data.priced.length} active and pending
            homes without a listing price are excluded from budget comparisons.
          </p>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_1.35fr]">
        <div className={card}>
          <h3 className="flex items-center gap-2 font-semibold">
            <Building2 size={18} className="text-violet-600" />
            {marketMix ? "Recorded home mix" : data.available.length
              ? "Available home mix"
              : "Recorded sold home mix"}
          </h3>
          <div className="my-4 flex flex-wrap gap-2">
            {(
              [
                ["beds", "Bedrooms"],
                ["buildingType", "Home type"],
                ["propertyBuilder", "Builder"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={mix === key}
                onClick={() => {
                  setMix(key);
                  setHighlightedMix(null);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${mix === key ? "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}
              >
                {label}
              </button>
            ))}
          </div>
          {groups.length ? (
            <div className="grid items-center gap-4 sm:grid-cols-[160px_minmax(0,1fr)]">
              <div className="relative mx-auto h-40 w-40">
                <svg
                  viewBox="0 0 120 120"
                  className="h-full w-full"
                  role="group"
                  aria-label="Home mix donut chart"
                >
                  <circle
                    cx="60"
                    cy="60"
                    r="44"
                    fill="none"
                    strokeWidth="14"
                    className="stroke-slate-100 dark:stroke-slate-800"
                  />
                  {groups.map(([name, count], index) => {
                    const before = groups
                      .slice(0, index)
                      .reduce((sum, [, n]) => sum + n, 0);
                    return (
                      <circle
                        key={name}
                        role="button"
                        tabIndex={0}
                        aria-label={`${name}: ${count} ${count === 1 ? "home" : "homes"}`}
                        cx="60"
                        cy="60"
                        r="44"
                        fill="none"
                        stroke={mixColors[index % mixColors.length]}
                        strokeWidth={selectedMix?.[0] === name ? 18 : 14}
                        strokeDasharray={`${(count / mixTotal) * 276.46} 276.46`}
                        strokeDashoffset={(-before / mixTotal) * 276.46}
                        transform="rotate(-90 60 60)"
                        onMouseEnter={() => setHighlightedMix(name)}
                        onFocus={() => setHighlightedMix(name)}
                        onClick={() => setHighlightedMix(name)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setHighlightedMix(name);
                          }
                        }}
                        className="cursor-pointer transition-[stroke-width] motion-reduce:transition-none"
                      >
                        <title>
                          {name}: {count} {count === 1 ? "home" : "homes"}
                        </title>
                      </circle>
                    );
                  })}
                </svg>
                <div
                  className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center"
                  aria-live="polite"
                >
                  <strong className="text-2xl font-bold tabular-nums">
                    {selectedMix?.[1] ?? mixTotal}
                  </strong>
                  <span className="mt-1 max-w-24 text-[10px] leading-4 text-slate-500 dark:text-slate-300">
                    {selectedMix?.[0] || "Recorded homes"}
                  </span>
                </div>
              </div>
              <div className="max-h-56 space-y-1 overflow-auto pr-1">
                {groups.map(([name, count], index) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={selectedMix?.[0] === name}
                    onClick={() =>
                      setHighlightedMix(highlightedMix === name ? null : name)
                    }
                    onMouseEnter={() => setHighlightedMix(name)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left text-xs transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 dark:hover:bg-slate-800"
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor: mixColors[index % mixColors.length],
                        }}
                      />
                      <span>{name}</span>
                    </span>
                    <span className="shrink-0 tabular-nums text-slate-500 dark:text-slate-300">
                      {count} {count === 1 ? "home" : "homes"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className={muted}>
              No home attributes are available within your access yet.
            </p>
          )}

          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            {marketMix ? "All stored active, pending and sold homes in this community." : data.available.length
              ? "Active and pending listings."
              : "Recorded sales only; no active and pending homes are available within your access."}{" "}
            Unspecified attributes stay visible.
          </p>
        </div>
        <div
          id="community-budget"
          className={`${card} relative scroll-mt-24 overflow-hidden`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 font-semibold">
                <Home size={18} className="text-emerald-600" />
                Your shortlist starts here
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Lowest-priced active and pending homes matching your budget.
              </p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <label className="min-w-0 text-xs font-medium">
              Maximum listing price
              <input
                type="number"
                min="0"
                step="25000"
                inputMode="numeric"
                aria-label="Maximum listing price"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="No maximum"
                className={filterInputClass}
              />
            </label>
            <label className="min-w-0 text-xs font-medium">
              Bedrooms
              <select
                aria-label="Minimum bedrooms"
                value={bedrooms}
                onChange={(e) => setBedrooms(e.target.value)}
                className={filterInputClass}
              >
                <option value="">Any bedrooms</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}+ bedrooms
                  </option>
                ))}
              </select>
            </label>
            <label className="min-w-0 text-xs font-medium">
              Bathrooms
              <select
                aria-label="Minimum bathrooms"
                value={bathrooms}
                onChange={(e) => setBathrooms(e.target.value)}
                className={filterInputClass}
              >
                <option value="">Any bathrooms</option>
                {[1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}+ bathrooms
                  </option>
                ))}
              </select>
            </label>
            <label className="min-w-0 text-xs font-medium">
              Minimum area (sq. ft.)
              <input
                type="number"
                min="0"
                step="100"
                inputMode="numeric"
                aria-label="Minimum living area"
                value={minArea}
                onChange={(e) => setMinArea(e.target.value)}
                placeholder="No minimum"
                className={filterInputClass}
              />
            </label>
            <label className="min-w-0 text-xs font-medium">
              Maximum area (sq. ft.)
              <input
                type="number"
                min="0"
                step="100"
                inputMode="numeric"
                aria-label="Maximum living area"
                value={maxArea}
                onChange={(e) => setMaxArea(e.target.value)}
                placeholder="No maximum"
                className={filterInputClass}
              />
            </label>
            <label className="min-w-0 text-xs font-medium">
              Garage type
              <select
                aria-label="Garage type"
                value={garage}
                onChange={(e) => setGarage(e.target.value)}
                className={filterInputClass}
              >
                <option value="">Any garage</option>
                {garageTypes.map((name) => (
                  <option key={name.toLowerCase()} value={name.toLowerCase()}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="my-4 flex flex-wrap gap-x-6 gap-y-2 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
            <span>
              Starting from <strong>{money(cheapest)}</strong>
            </span>
            <span>
              Median listing $ / sq. ft. <strong>{money(data.perFoot)}</strong>
            </span>
          </div>
          <div className="mb-2 flex flex-wrap justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span aria-live="polite">
              {filtered.length} matching{" "}
              {filtered.length === 1 ? "home" : "homes"}
              {band != null ? ` · ${bands[band].label}` : ""}
            </span>
            {(budget ||
              band != null ||
              bedrooms ||
              bathrooms ||
              minArea ||
              maxArea ||
              garage) && (
              <button
                type="button"
                className="font-semibold text-emerald-700 underline dark:text-emerald-300"
                onClick={() => {
                  setBudget("");
                  setBand(null);
                  setBedrooms("");
                  setBathrooms("");
                  setMinArea("");
                  setMaxArea("");
                  setGarage("");
                }}
              >
                Clear filters
              </button>
            )}
          </div>
          <div
            aria-label="Matching property shortlist"
            role="group"
            tabIndex={0}
            className="max-h-64 overflow-y-auto overscroll-contain pr-2 divide-y divide-slate-100 dark:divide-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500"
          >
            {filtered.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={!onPropertyLink}
                onClick={() => onPropertyLink?.(p.id)}
                className="flex w-full flex-wrap items-center justify-between gap-2 py-3 text-left disabled:cursor-default enabled:hover:text-emerald-700 dark:enabled:hover:text-emerald-300"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">
                    {p.address}
                    <span
                      className={`ml-2 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${p.status === "Pending" ? "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200" : "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"}`}
                    >
                      {p.status}
                    </span>
                  </span>
                  <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                    {p.beds ?? "—"} beds · {p.baths ?? "—"} baths ·{" "}
                    {p.size ? Number(p.size).toLocaleString() : "—"} sq. ft. ·{" "}
                    {p.garageType || "—"}
                  </span>
                </span>
                <span className="text-sm font-bold">
                  {money(Number(p.listPrice))} {onPropertyLink ? "↗" : ""}
                </span>
              </button>
            ))}
            {!filtered.length && (
              <p className={`${muted} py-6`}>
                No priced active and pending homes match these filters. Try a
                wider budget.
              </p>
            )}
          </div>
          <a
            href="#community-listings"
            onClick={(event) => {
              if (onBrowseListings) {
                event.preventDefault();
                onBrowseListings();
              }
            }}
            className="mt-3 inline-flex rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            Browse all community listings ↓
          </a>
        </div>
      </div>
    </section>
  );
}
