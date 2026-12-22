import React from "react";
import type { PublicModel } from "../backend/services/modelCatalogue";
import { normalizeMediaName } from "./api/useListingGallery";

export type ModelFilters = Record<string, string>;
export const modelInteriors = (model: PublicModel): string[] =>
  model.interiorNames ??
  model.media.galleries
    .filter((group) => group.kind === "interior")
    .map((group) => group.title);
export function builderGroup(name: string): string {
  const normalized = normalizeMediaName(name);
  return normalized.includes("rohit")
    ? "rohit"
    : normalized.includes("happy planet") || normalized === "hph"
      ? "hph"
      : "other";
}
export const modelBuilderGroups = (model: PublicModel): string[] => [
  ...new Set(
    (model.builders?.length ? model.builders : [""]).map(builderGroup),
  ),
];
export const modelBuilderLabel = (model: PublicModel) =>
  model.builders?.join(" · ") || "Builder unassigned";
const fields = [
  ["name", "Model type"],
  ["garage", "Garage"],
  ["propertyClass", "Property class"],
  ["buildingType", "Building type"],
  ["propertyStyle", "Property style"],
  ["flooring", "Flooring"],
  ["basement", "Basement"],
  ["denLevel", "Den level"],
  ["interior", "Interior"],
  ["sideEntry", "Side entry"],
  ["landscaped", "Landscaped"],
  ["zeroLotLine", "Zero lot line"],
] as const;
function values(model: PublicModel, field: string): string[] {
  if (field === "interior") return modelInteriors(model);
  const value = model[field as keyof PublicModel];
  if (typeof value === "boolean") return [value ? "Yes" : "No"];
  if (typeof value !== "string" || !value.trim()) return [];
  return field === "flooring"
    ? value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    : [value.trim()];
}
export function matchesModelFilters(
  model: PublicModel,
  filters: ModelFilters,
): boolean {
  for (const [field] of fields) {
    const chosen = filters[field];
    if (!chosen) continue;
    const available = values(model, field);
    if (
      chosen === "__missing"
        ? available.length > 0
        : !available.some((value) => normalizeMediaName(value) === chosen)
    )
      return false;
  }
  for (const [key, field, direction] of [
    ["minBeds", "beds", "min"],
    ["minBaths", "baths", "min"],
    ["minArea", "size", "min"],
    ["maxArea", "size", "max"],
    ["minPrice", "startingPrice", "min"],
    ["maxPrice", "startingPrice", "max"],
    ["minFees", "condoFees", "min"],
    ["maxFees", "condoFees", "max"],
  ] as const) {
    if (!filters[key]) continue;
    const value = model[field];
    // Missing values never pass a requested numeric bound; zero fees remain valid.
    if (value == null || (field === "startingPrice" && value <= 0))
      return false;
    if (
      direction === "min"
        ? value < Number(filters[key])
        : value > Number(filters[key])
    )
      return false;
  }
  return true;
}
const input =
  "w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";
export function ModelCatalogueFilters({
  models,
  filters,
  onChange,
}: {
  models: PublicModel[];
  filters: ModelFilters;
  onChange: (filters: ModelFilters) => void;
}) {
  const update = (key: string, value: string) =>
    onChange({ ...filters, [key]: value });
  const active = Object.values(filters).filter(Boolean).length;
  return (
    <details className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900 sm:p-5">
      <summary className="cursor-pointer text-sm font-semibold text-slate-800 dark:text-slate-100">
        Detailed filters{active > 0 ? ` (${active} active)` : ""}
      </summary>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {fields.map(([field, label]) => {
          const options = new Map<string, string>();
          models
            .flatMap((model) => values(model, field))
            .forEach((value) => options.set(normalizeMediaName(value), value));
          return (
            <label
              key={field}
              className="space-y-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              <span>{label}</span>
              <select
                aria-label={`Filter ${label.toLowerCase()}`}
                className={input}
                value={filters[field] || ""}
                onChange={(event) => update(field, event.target.value)}
              >
                <option value="">Any</option>
                {[...options]
                  .sort((a, b) => a[1].localeCompare(b[1]))
                  .map(([value, name]) => (
                    <option key={value} value={value}>
                      {name}
                    </option>
                  ))}
                <option value="__missing">
                  {field === "interior"
                    ? "No interiors recorded"
                    : "Not specified"}
                </option>
              </select>
            </label>
          );
        })}
        {[
          ["minBeds", "Minimum bedrooms", "1"],
          ["minBaths", "Minimum bathrooms", "0.5"],
          ["minArea", "Minimum area (sq. ft.)", "1"],
          ["maxArea", "Maximum area (sq. ft.)", "1"],
          ["minPrice", "Minimum starting price ($)", "1"],
          ["maxPrice", "Maximum starting price ($)", "1"],
          ["minFees", "Minimum condo fees ($/month)", "0.01"],
          ["maxFees", "Maximum condo fees ($/month)", "0.01"],
        ].map(([key, label, step]) => (
          <label
            key={key}
            className="space-y-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            <span>{label}</span>
            <input
              type="number"
              min="0"
              step={step}
              aria-label={label}
              placeholder="Any"
              className={input}
              value={filters[key] || ""}
              onChange={(event) => update(key, event.target.value)}
            />
          </label>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Filters use recorded floor-plan specifications. Models missing a value
          are excluded when a numeric limit is set.
        </p>
        <button
          type="button"
          onClick={() => onChange({})}
          disabled={!active}
          className="rounded-lg px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-40 dark:text-emerald-300 dark:hover:bg-emerald-950"
        >
          Clear detailed filters
        </button>
      </div>
    </details>
  );
}
