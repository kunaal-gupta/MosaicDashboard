import React, { useMemo, useState, useId } from "react";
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
const median = (values: number[], allowZero = false) => {
  const sorted = values
    .filter((n) => Number.isFinite(n) && (allowZero ? n >= 0 : n > 0))
    .sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length
    ? (sorted[mid] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2
    : null;
};
export type CommunityProfileSection =
  "overview" | "market" | "designs" | "nearby" | "listings";
export function CommunityInsights({
  community,
  inventory,
  sales,
  onPropertyLink,
  activeSection,
  onSectionChange,
}: {
  community: Community;
  inventory: InventoryItem[];
  sales: SalesItem[];
  onPropertyLink?: (id: string) => void;
  activeSection?: CommunityProfileSection;
  onSectionChange?: (section: CommunityProfileSection) => void;
}) {
  const [localSection, setLocalSection] =
    useState<CommunityProfileSection>("overview");
  const tabPrefix = useId();
  const section = activeSection || localSection;
  const changeSection = (value: CommunityProfileSection) => {
    setLocalSection(value);
    onSectionChange?.(value);
  };
  const data = useMemo(() => {
    const active = inventory.filter((p) => p.status === "Active");
    const sold = sales.filter((p) => p.status === "Sold");
    const months = new Map<string, SalesItem[]>();
    for (const p of sold) {
      if (!p.soldDate) continue;
      const date = new Date(p.soldDate);
      if (!Number.isFinite(date.getTime())) continue;
      const key = date.toISOString().slice(0, 7);
      months.set(key, [...(months.get(key) || []), p]);
    }
    return {
      active,
      sold,
      months: [...months].sort(([a], [b]) => b.localeCompare(a)),
      price: median(active.map((p) => Number(p.listPrice))),
      area: median(active.map((p) => Number(p.size))),
      days: median(
        sold.filter((p) => p.dom != null).map((p) => Number(p.dom)),
        true,
      ),
    };
  }, [inventory, sales]);
  const metrics = [
    ["Active listings", data.active.length],
    [
      "Pending listings",
      inventory.filter((p) => p.status === "Pending").length,
    ],
    ["Recorded sales", data.sold.length],
    ["Median listing price", money(data.price)],
    [
      "Median living area",
      data.area ? `${Math.round(data.area).toLocaleString()} sq. ft.` : "—",
    ],
    ["Median days to sell", data.days == null ? "—" : Math.round(data.days)],
  ];
  const metricHelp = [
    "Currently available homes.",
    "Homes with a pending offer.",
    "Sold homes recorded in Radar.",
    "Middle listing price of active homes.",
    "Middle living area of active homes.",
    data.days == null
      ? "No recorded days-on-market data."
      : "Middle recorded time to sell.",
  ];
  const [activeMetric, setActiveMetric] = useState<number | null>(null);

  const metricPrefix = `community-${community.id.replace(/[^a-zA-Z0-9-]/g, "")}`;
  const tabs: [CommunityProfileSection, string][] = [
    ["overview", "Overview"],
    ["market", "Market insights"],
    ["designs", "Models & interiors"],
    ["nearby", "Nearby"],
    ["listings", "Listings"],
  ];
  return (
    <section
      aria-label={`${community.name} community insights`}
      className="mx-auto w-full max-w-[1600px] px-4 py-6 font-sans text-slate-900 sm:px-6 dark:text-slate-100"
    >
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="flex flex-wrap items-end justify-between gap-5 border-b border-slate-100 bg-slate-950 px-6 py-7 text-white sm:px-8 dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-cyan-200">
              Discover the neighbourhood
            </p>
            <h1 className="mt-1.5 text-3xl font-bold tracking-tight sm:text-4xl lg:text-[2.65rem]">
              {community.name}
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
              Homes, designs and local life. Explore one section at a time.
            </p>
          </div>
          <button
            type="button"
            onClick={() => changeSection("listings")}
            className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-cyan-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
          >
            Explore listings ↗
          </button>
        </div>
        <div
          role="tablist"
          aria-label="Community profile sections"
          className="flex overflow-x-auto border-b border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-900"
        >
          {tabs.map(([id, label], index) => (
            <button
              key={id}
              id={`${tabPrefix}-${id}`}
              type="button"
              role="tab"
              aria-selected={section === id}
              aria-controls={`${tabPrefix}-panel`}
              tabIndex={section === id ? 0 : -1}
              onClick={() => changeSection(id)}
              onKeyDown={(e) => {
                if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key))
                  return;
                e.preventDefault();
                const next =
                  e.key === "Home"
                    ? 0
                    : e.key === "End"
                      ? tabs.length - 1
                      : (index +
                          (e.key === "ArrowRight" ? 1 : tabs.length - 1)) %
                        tabs.length;
                changeSection(tabs[next][0]);
                document
                  .getElementById(`${tabPrefix}-${tabs[next][0]}`)
                  ?.focus();
              }}
              className={`shrink-0 whitespace-nowrap border-b-2 px-4 py-4 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-emerald-500 ${section === id ? "border-emerald-600 text-emerald-800 dark:border-emerald-400 dark:text-emerald-200" : "border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div
          id={`${tabPrefix}-panel`}
          role="tabpanel"
          aria-labelledby={`${tabPrefix}-${section}`}
          className="p-4 sm:p-6"
        >
          {section === "overview" && (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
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
                    className="group relative text-left motion-safe:active:scale-[0.98] motion-safe:hover:-translate-y-0.5 active:bg-emerald-50 dark:active:bg-emerald-950 rounded-xl border border-slate-200 bg-slate-50 p-4 transition hover:border-emerald-400 hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {label}
                    </p>
                    <p className="mt-2 text-xl font-bold tabular-nums">
                      {value}
                    </p>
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
              <div className="mt-6 grid gap-3 md:grid-cols-3">
                {(
                  [
                    [
                      "market",
                      "Understand the market",
                      "Explore recorded prices, sales activity and home mix.",
                    ],
                    [
                      "designs",
                      "Find your home design",
                      "Compare builders, models and interior galleries.",
                    ],
                    [
                      "nearby",
                      "Get to know the area",
                      "See schools, everyday places and the neighbourhood map.",
                    ],
                  ] as [CommunityProfileSection, string, string][]
                ).map(([id, title, description]) => (
                  <button
                    type="button"
                    key={id}
                    onClick={() => changeSection(id)}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-left transition hover:border-emerald-400 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
                  >
                    <span className="flex items-center justify-between text-sm font-semibold">
                      {title}
                      <span aria-hidden="true">↗</span>
                    </span>
                    <span className="mt-2 block text-xs leading-5 text-slate-500 dark:text-slate-300">
                      {description}
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-5 text-xs leading-5 text-slate-500 dark:text-slate-400">
                Figures reflect the homes and recorded sales available to your
                account. They do not represent the entire market.
              </p>
            </>
          )}
          {section === "market" && (
            <>
              <CommunityBuyerInsights
                inventory={inventory}
                sales={sales}
                onPropertyLink={onPropertyLink}
                onBrowseListings={() => {
                  changeSection("listings");
                  requestAnimationFrame(() =>
                    document
                      .getElementById("community-listings")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" }),
                  );
                }}
              />
              <div className="mt-5">
                {" "}
                <details
                  id="community-history"
                  className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900"
                >
                  <summary className="cursor-pointer font-semibold">
                    Historical sales insights · {data.months.length} recorded{" "}
                    {data.months.length === 1 ? "month" : "months"}
                  </summary>
                  <p className="my-3 text-xs text-slate-600 dark:text-slate-300">
                    Recorded Radar sales only. Months without recorded sales are
                    omitted; these figures do not represent the entire market.
                  </p>
                  <div className="max-h-64 overflow-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="sticky top-0 bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        <tr>
                          {[
                            "Month",
                            "Sales",
                            "Median sold price",
                            "Median $ / sq. ft.",
                          ].map((s) => (
                            <th key={s} className="p-2 font-semibold">
                              {s}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {data.months.map(([month, rows]) => (
                          <tr
                            key={month}
                            className="border-b border-slate-100 dark:border-slate-800"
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
                            <td className="p-2">{rows.length}</td>
                            <td className="p-2">
                              {money(
                                median(rows.map((p) => Number(p.soldPrice))),
                              )}
                            </td>
                            <td className="p-2">
                              {money(
                                median(
                                  rows
                                    .filter((p) => Number(p.size) > 0)
                                    .map(
                                      (p) =>
                                        Number(p.soldPrice) / Number(p.size),
                                    ),
                                ),
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {!data.months.length && (
                      <p className="py-5 text-sm text-slate-600 dark:text-slate-300">
                        No dated sales history is available within your access.
                      </p>
                    )}
                  </div>
                </details>
              </div>
            </>
          )}
          {section === "designs" && (
            <CommunityExplore
              community={community}
              inventory={inventory}
              sales={sales}
              section="designs"
            />
          )}
          {section === "nearby" && (
            <>
              <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
                <CommunityPropertyMap
                  community={community}
                  items={inventory.length ? inventory : sales}
                  mode={inventory.length ? "inventory" : "analytics"}
                  onPropertyLink={onPropertyLink}
                />
              </div>
              <CommunityExplore
                community={community}
                inventory={inventory}
                sales={sales}
                section="places"
              />
            </>
          )}
          {section === "listings" && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <h2 className="font-semibold">Homes in {community.name}</h2>
              <span className="text-slate-500 dark:text-slate-400">
                Switch between list, tiles and map below.
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
