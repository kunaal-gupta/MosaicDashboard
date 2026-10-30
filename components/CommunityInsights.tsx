import React, { useMemo } from "react";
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
export function CommunityInsights({
  community,
  inventory,
  sales,
  showMap = true,
  onPropertyLink,
}: {
  community: Community;
  inventory: InventoryItem[];
  sales: SalesItem[];
  showMap?: boolean;
  onPropertyLink?: (id: string) => void;
}) {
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
    "Homes currently marked Active in Radar and available within your account's access.",
    "Homes marked Pending. Contact the listing agent to confirm availability and conditions.",
    "All recorded Sold listings available to your account, including sales without a recorded date.",
    `The middle asking price among ${data.active.filter((p) => Number(p.listPrice) > 0).length} priced active homes. This is not a sold-price estimate.`,
    `The middle living area among ${data.active.filter((p) => Number(p.size) > 0).length} active homes with a recorded size.`,
    data.days == null
      ? "Days on market have not been recorded for these sales, so a median cannot be calculated."
      : "The middle recorded days on market for sold homes. Sales without a recorded value are excluded.",
  ];
  const metricPrefix = `community-${community.id.replace(/[^a-zA-Z0-9-]/g, "")}`;
  return (
    <section
      aria-label={`${community.name} community insights`}
      className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 text-slate-900 dark:text-slate-100"
    >
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700 dark:text-emerald-300">
            Community profile
          </p>
          <h1 className="mt-1 text-3xl font-bold">{community.name}</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Explore current homes, recorded market history and neighbourhood
            amenities.
          </p>
        </div>
        <a
          href="#community-listings"
          className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 hover:shadow-md motion-safe:hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600"
        >
          Explore listings & map ↓
        </a>
      </div>
      <nav
        aria-label="Community profile sections"
        className="mb-5 flex flex-wrap gap-2 text-xs font-semibold"
      >
        {[
          ["community-trends", "Market trends"],
          ["community-budget", "Find your home"],
          ["community-history", "Sales history"],
          ["community-designs", "Builders & interiors"],
          ["community-places", "Nearby places"],
          [
            showMap ? "community-neighbourhood" : "community-listings",
            "Neighbourhood map",
          ],
          ["community-listings", "All listings"],
        ].map(([id, label]) => (
          <a
            key={label}
            href={`#${id}`}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-700 transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-emerald-950"
          >
            {label}
          </a>
        ))}
      </nav>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {metrics.map(([label, value], index) => (
          <div
            key={label}
            tabIndex={0}
            aria-describedby={`${metricPrefix}-${index}`}
            className="group relative rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition duration-200 hover:border-emerald-400 hover:shadow-md motion-safe:hover:-translate-y-1 focus-visible:border-emerald-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-emerald-500"
          >
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {label}
            </p>
            <p className="mt-2 text-xl font-bold tabular-nums">{value}</p>
            <span
              aria-hidden="true"
              className="absolute right-3 top-3 text-xs text-slate-400 group-hover:text-emerald-600"
            >
              ⓘ
            </span>
            <span
              role="tooltip"
              id={`${metricPrefix}-${index}`}
              className="invisible absolute left-0 top-full z-40 mt-2 w-64 max-w-full rounded-xl bg-slate-900 p-3 text-xs font-normal leading-5 text-white shadow-xl opacity-0 transition-opacity group-hover:visible group-hover:opacity-100 group-focus:visible group-focus:opacity-100 dark:bg-slate-100 dark:text-slate-900"
            >
              {metricHelp[index]}
            </span>
          </div>
        ))}
      </div>
      <div key={community.id || community.name}>
        <CommunityBuyerInsights
          inventory={inventory}
          sales={sales}
          onPropertyLink={onPropertyLink}
        />
      </div>
      <CommunityPhotos community={community} />
      <div key={`explore-${community.id}`}>
        <CommunityExplore
          community={community}
          inventory={inventory}
          sales={sales}
        />
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-[2fr_1fr]">
        <details
          id="community-history"
          className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900"
          open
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
                      {new Date(`${month}-15T12:00:00Z`).toLocaleDateString(
                        "en-CA",
                        { month: "short", year: "numeric", timeZone: "UTC" },
                      )}
                    </td>
                    <td className="p-2">{rows.length}</td>
                    <td className="p-2">
                      {money(median(rows.map((p) => Number(p.soldPrice))))}
                    </td>
                    <td className="p-2">
                      {money(
                        median(
                          rows
                            .filter((p) => Number(p.size) > 0)
                            .map((p) => Number(p.soldPrice) / Number(p.size)),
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
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
          <h2 className="font-semibold">Homes in this community</h2>
          <dl className="mt-3 space-y-3 text-sm">
            {["propertyBuilder", "buildingType", "propertyStyle"].map((key) => {
              const values = [
                ...new Set(
                  [...inventory, ...sales]
                    .map((p) => p[key as keyof InventoryItem])
                    .filter(Boolean)
                    .map(String),
                ),
              ];
              return (
                <div key={key}>
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {key === "propertyBuilder"
                      ? "Builders"
                      : key === "buildingType"
                        ? "Building types"
                        : "Property styles"}
                  </dt>
                  <dd className="mt-1">{values.join(" · ") || "—"}</dd>
                </div>
              );
            })}
          </dl>
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            Metrics reflect listings and sales available to your account. Use
            the map for schools, dining, shopping, hospitals and recreation.
          </p>
        </div>
      </div>
      {showMap && (
        <div
          id="community-neighbourhood"
          className="mt-5 scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5 dark:border-slate-700 dark:bg-slate-900"
        >
          <h2 className="mb-4 font-semibold">Community map & nearby places</h2>
          <CommunityPropertyMap
            community={community}
            items={inventory.length ? inventory : sales}
            mode={inventory.length ? "inventory" : "analytics"}
            onPropertyLink={onPropertyLink}
          />
        </div>
      )}
    </section>
  );
}
