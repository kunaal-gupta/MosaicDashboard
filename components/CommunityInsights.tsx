import React, { useMemo, useState } from "react";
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
const median = (values: number[]) => {
  const sorted = values
    .filter((n) => Number.isFinite(n) && n > 0)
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
  const [mapOpen, setMapOpen] = useState(false);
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
      days: median(sold.map((p) => Number(p.dom))),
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
  return (
    <section
      aria-label={`${community.name} community insights`}
      className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 text-slate-900 dark:text-slate-100"
    >
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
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
          className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white"
        >
          Explore listings & map ↓
        </a>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {metrics.map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"
          >
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {label}
            </p>
            <p className="mt-2 text-xl font-bold tabular-nums">{value}</p>
          </div>
        ))}
      </div>
      <CommunityPhotos community={community} />
      <div className="mt-5 grid gap-4 lg:grid-cols-[2fr_1fr]">
        <details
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
                  inventory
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
        <details
          className="mt-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"
          onToggle={(event) => setMapOpen(event.currentTarget.open)}
        >
          <summary className="cursor-pointer font-semibold">
            Community map & nearby places
          </summary>
          {mapOpen && (
            <div className="mt-4">
              <CommunityPropertyMap
                community={community}
                items={inventory}
                mode="inventory"
                onPropertyLink={onPropertyLink}
              />
            </div>
          )}
        </details>
      )}
    </section>
  );
}
