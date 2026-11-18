import { inventoryPropertyPath } from './utils/inventoryPropertyPath';
import { useGuestSearch } from "./api/useAnonymousUsage";
import { InvalidUrl } from "./InvalidUrl";
import {
  ModelCatalogueFilters,
  matchesModelFilters,
  modelBuilderGroups,
  modelBuilderLabel,
  type ModelFilters,
} from "./ModelCatalogueFilters";
import { FloorPlanPdf } from "./FloorPlanPdf";
import { VirtualTour } from "./VirtualTour";
import { InventoryDetail } from "./InventoryDetail";
import { COMMUNITIES } from "../constants";
import type { InventoryItem, User, Community } from "../types";
import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Bath,
  BedDouble,
  FileText,
  Home,
  Play,
  Ruler,
  Search,
} from "lucide-react";
import type { PublicModel } from "../backend/services/modelCatalogue";
import { ListingGallery, listingThumbnail } from "./ListingGallery";
import { normalizeMediaName } from "./api/useListingGallery";
const price = (value: number | null) =>
  value && value > 0 ? `$${value.toLocaleString("en-CA")}` : "Price on request";
const inputClass =
  "rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white";
export function ModelsCatalogue({
  selectedModel,
  onSelectModel,
  inventoryItems = [],
  currentUser,
  inventoryActions,
}: {
  selectedModel?: string;
  onSelectModel: (id?: string) => void;
  inventoryItems?: InventoryItem[];
  currentUser?: User | null;
  inventoryActions?: Pick<
    React.ComponentProps<typeof InventoryDetail>,
    "favoriteKeySet" | "hotlistKeySet" | "onToggleFavorite" | "onToggleHotlist"
  >;
}) {
  const inventoryByModel = useMemo(() => {
    const groups = new Map<string, InventoryItem[]>();
    for (const item of inventoryItems) {
      const key = normalizeMediaName(item.model || "");
      const group = groups.get(key) || [];
      if (!group.some((existing) => existing.id === item.id)) group.push(item);
      groups.set(key, group);
    }
    return groups;
  }, [inventoryItems]);
  const [models, setModels] = useState<PublicModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState("");
  useGuestSearch(search);
  const [builder, setBuilder] = useState("");
  const [filters, setFilters] = useState<ModelFilters>({});
  const [sort, setSort] = useState("name");
  const [view, setView] = useState<"tiles" | "list">(() =>
    localStorage.getItem("radar-model-view") === "list" ? "list" : "tiles",
  );
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    fetch("/api/models", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || !Array.isArray(result))
          throw new Error(result?.error || "Unable to load models.");
        return result;
      })
      .then(setModels)
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision]);
  const selected = models.find(
    (model) =>
      model.id === selectedModel ||
      normalizeMediaName(model.name) ===
        normalizeMediaName(selectedModel || ""),
  );
  const filtered = useMemo(
    () =>
      models
        .filter(
          (model) =>
            (!search ||
              [
                model.name,
                model.buildingType,
                model.propertyStyle,
                ...model.media.galleries.map((group) => group.title),
                ...(model.builders || []),
              ].some((value) =>
                normalizeMediaName(value || "").includes(
                  normalizeMediaName(search),
                ),
              )) &&
            (!builder || modelBuilderGroups(model).includes(builder)) &&
            matchesModelFilters(model, filters),
        )
        .sort((a, b) =>
          sort === "price"
            ? (a.startingPrice && a.startingPrice > 0
                ? a.startingPrice
                : Infinity) -
                (b.startingPrice && b.startingPrice > 0
                  ? b.startingPrice
                  : Infinity) || a.name.localeCompare(b.name)
            : sort === "size"
              ? (b.size || 0) - (a.size || 0)
              : a.name.localeCompare(b.name),
        ),
    [models, search, builder, filters, sort],
  );
  const actions = (model: PublicModel) => (
    <div className="flex flex-wrap gap-2">
      {model.media.floorPlanUrl && (
        <a
          href={`/models?${new URLSearchParams({ model: model.id })}#model-layout`}
          onClick={(event) => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            if (selected?.id === model.id) {
              document.getElementById('model-layout')?.scrollIntoView({ behavior: 'smooth' });
            } else {
              onSelectModel(model.id);
            }
          }}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700"
        >
          <FileText size={14} /> Floor plan
        </a>
      )}
      {model.media.tourUrl && (
        <a
          href={model.media.tourUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-700 dark:border-emerald-800 dark:text-emerald-300"
        >
          <Play size={14} /> Virtual tour <ArrowUpRight size={12} />
        </a>
      )}
    </div>
  );
  if (loading)
    return (
      <div
        role="status"
        className="mx-auto max-w-7xl p-8 text-slate-600 dark:text-slate-300"
      >
        Loading home models…
      </div>
    );
  if (error)
    return (
      <div className="mx-auto max-w-xl p-8 text-slate-900 dark:text-white">
        <p role="alert">{error}</p>
        <button
          onClick={() => setRevision((value) => value + 1)}
          className="mt-4 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white"
        >
          Try again
        </button>
      </div>
    );
  if (selectedModel && !selected) return <InvalidUrl message="This model link does not match an available model. Check the link or browse the model catalogue." onBrowse={()=>onSelectModel()}/>;
  const matchingProperties = selected
    ? inventoryByModel.get(normalizeMediaName(selected.name)) || []
    : [];
  const communityContext = {
    ...COMMUNITIES[0],
    id: `model-${selected?.id}`,
    name: `${selected?.name} properties`,
  };
  const propertyCommunity: Community = {
    ...communityContext,
    inventoryCount: matchingProperties.filter(
      (item) => item.status === "Active",
    ).length,
    pendingCount: matchingProperties.filter((item) => item.status === "Pending")
      .length,
    soldCount: 0,
    type: "Single Family",
  };
  if (selected)
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-6 text-slate-900 dark:bg-slate-950 dark:text-white sm:px-8">
        <main className="mx-auto max-w-7xl">
          <button
            onClick={() => onSelectModel()}
            className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-slate-500 dark:text-slate-300"
          >
            <ArrowLeft size={16} /> All models
          </button>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Home models
              </p>
              <h1 className="mt-2 font-serif text-3xl font-bold sm:text-4xl">
                {selected.name}
              </h1>
              <p className="mt-2 text-sm text-slate-500">
                {[selected.buildingType, selected.propertyStyle]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Starting from</p>
              <p className="mt-1 font-serif text-3xl font-bold">
                {price(selected.startingPrice)}
              </p>
            </div>
          </div>
          <nav
            aria-label="Model sections"
            className="sticky top-16 z-30 mb-6 flex gap-2 overflow-x-auto rounded-xl border border-slate-200 bg-white/95 p-2 shadow-sm backdrop-blur md:top-20 dark:border-slate-700 dark:bg-slate-900/95"
          >
            {[
              ["Photos", "model-photos"],
              ["Specifications", "model-specifications"],
              ["Floor Plan", "model-layout"],
              ["Listings", "model-listings"],
            ].map(([label, id]) => (
              <a
                key={id}
                href={`#${id}`}
                className="whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-emerald-200"
              >
                {label}
              </a>
            ))}
          </nav>
          <section
            id="model-photos"
            aria-label="Model photo galleries"
            className="scroll-mt-40 space-y-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Explore the interiors</h2>
              <span className="text-sm text-slate-500">
                {
                  selected.media.galleries.filter(
                    (group) => group.kind === "interior",
                  ).length
                }{" "}
                interior options
              </span>
            </div>
            {!!selected.media.galleries.length && (
              <ListingGallery
                key={selected.id}
                model={selected.name}
                address={`${selected.name} model`}
                media={selected.media}
              />
            )}
            {!selected.media.galleries.length && (
              <p className="rounded-xl border border-dashed p-8 text-center text-sm text-slate-500">
                Photography coming soon.
              </p>
            )}
          </section>
          <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_340px]">
            <section
              id="model-specifications"
              className="scroll-mt-40 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900"
            >
              <h2 className="font-serif text-xl font-bold">
                Model specifications
              </h2>
              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                {[
                  ["Model type", selected.name],
                  [
                    "Starting price",
                    selected.startingPrice != null
                      ? price(selected.startingPrice)
                      : null,
                  ],
                  ["Bedrooms", selected.beds],
                  ["Bathrooms", selected.baths],
                  [
                    "Living area",
                    selected.size
                      ? `${selected.size.toLocaleString()} sq. ft.`
                      : null,
                  ],
                  ["Garage", selected.garage],
                  ["Flooring", selected.flooring],
                  [
                    "Condo fees",
                    selected.condoFees != null
                      ? `$${selected.condoFees.toLocaleString("en-CA")} / month`
                      : null,
                  ],
                  ["Property class", selected.propertyClass],
                  ["Building type", selected.buildingType],
                  ["Property style", selected.propertyStyle],
                  ["Den level", selected.denLevel],
                  [
                    "Side entry",
                    selected.sideEntry == null
                      ? null
                      : selected.sideEntry
                        ? "Yes"
                        : "No",
                  ],
                  [
                    "Landscaped",
                    selected.landscaped == null
                      ? null
                      : selected.landscaped
                        ? "Yes"
                        : "No",
                  ],
                  [
                    "Zero lot line",
                    selected.zeroLotLine == null
                      ? null
                      : selected.zeroLotLine
                        ? "Yes"
                        : "No",
                  ],
                  ["Basement", selected.basement],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex justify-between gap-4 border-b border-slate-100 py-3 text-sm dark:border-slate-800"
                  >
                    <dt className="text-slate-600 dark:text-slate-300">
                      {label}
                    </dt>
                    <dd className="max-w-[60%] text-right font-semibold">
                      {value ?? "Ask for details"}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
            <aside className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
              <h2 className="font-serif text-lg font-bold">
                Explore the layout
              </h2>
              <p className="mb-5 mt-2 text-sm leading-6 text-slate-500">
                Review the floor plan and take a virtual tour when available.
              </p>
              {actions(selected)}
              {!selected.media.tourUrl && !selected.media.floorPlanUrl && (
                <p className="text-sm text-slate-500">
                  Plans and tours will appear when available.
                </p>
              )}
              <p className="mt-5 text-xs leading-6 text-slate-400">
                Starting prices are for the model. Lot, upgrades, finishes and
                availability can affect final pricing. Confirm the details for
                your chosen home.
              </p>
            </aside>
          </div>
          <section
            id="model-layout"
            aria-label="Floor plan and 3D tour"
            className="mt-8 grid scroll-mt-40 grid-cols-1 items-stretch gap-6 md:grid-cols-2 [&_iframe]:!h-[min(70vh,720px)]"
          >
            {selected.media.floorPlanUrl ? (
              <FloorPlanPdf
                url={selected.media.floorPlanUrl}
                address={`${selected.name} model`}
                loadOnRequest
              />
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
                <h2 className="text-lg font-semibold">Floor plan</h2>
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                  A floor plan PDF has not been added for this model yet.
                </p>
              </div>
            )}
            {selected.media.tourUrl ? (
              <VirtualTour
                url={selected.media.tourUrl}
                address={`${selected.name} model`}
              />
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
                <h2 className="text-lg font-semibold">3D virtual tour</h2>
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                  A 3D tour has not been added for this model yet.
                </p>
              </div>
            )}
          </section>
          <section
            id="model-listings"
            aria-label="Properties for this model"
            className="mt-8 scroll-mt-40 border-t border-slate-200 pt-6 dark:border-slate-700"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-300">
                  Available inventory
                </p>
                <h2 className="mt-1 text-2xl font-bold">
                  Properties featuring {selected.name}
                </h2>
              </div>
              <span className="rounded-full bg-slate-200 px-3 py-1 text-sm font-bold dark:bg-slate-700">
                {matchingProperties.length} properties
              </span>
            </div>
            {matchingProperties.length ? (
              <InventoryDetail
                {...inventoryActions}
                community={propertyCommunity}
                inventoryData={matchingProperties}
                currentUser={currentUser}
                onBack={() => onSelectModel()}
                onPropertyLink={(id) => {
                  window.open(
                    inventoryPropertyPath(id),
                    "_blank",
                    "noopener,noreferrer",
                  );
                }}
                initialResultsLayout="tiles"
                allowMapView={false}
              />
            ) : (
              <p className="rounded-xl border border-dashed border-slate-300 p-8 text-sm text-slate-600 dark:border-slate-600 dark:text-slate-300">
                No available properties currently match this model.
              </p>
            )}
          </section>
        </main>
      </div>
    );
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-7 text-slate-900 dark:bg-slate-950 dark:text-white sm:px-8">
      <main className="mx-auto max-w-7xl">
        <header className="mb-7">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Find a layout that fits
          </p>
          <h1 className="mt-2 font-serif text-3xl font-bold sm:text-4xl">
            Explore our home models
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-500 dark:text-slate-400">
            Compare layouts, browse interior options and review starting prices.
            Open a floor plan or take a virtual tour to get a better feel for
            each model.
          </p>
        </header>
        <div
          role="group"
          aria-label="Model builders"
          className="mb-5 flex flex-wrap gap-2"
        >
          {(
            [
              ["", "All builders"],
              ["rohit", "Rohit models"],
              ["hph", "Happy Planet Homes models"],
              ["other", "Other / unassigned"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={builder === key}
              onClick={() => setBuilder(key)}
              className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${builder === key ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"}`}
            >
              {label}{" "}
              <span className="ml-1 tabular-nums">
                (
                {
                  models.filter(
                    (model) => !key || modelBuilderGroups(model).includes(key),
                  ).length
                }
                )
              </span>
            </button>
          ))}
        </div>
        <div className="mb-6 flex flex-wrap gap-3">
          <label className="relative min-w-[200px] flex-1">
            <Search
              size={17}
              className="absolute left-3 top-3.5 text-slate-400"
            />
            <input
              aria-label="Search models"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search models or interiors"
              className={`${inputClass} w-full pl-10`}
            />
          </label>
          <select
            aria-label="Sort models"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            className={inputClass}
          >
            <option value="name">Model name</option>
            <option value="price">Starting price: low to high</option>
            <option value="size">Living area: largest first</option>
          </select>
        </div>
        <ModelCatalogueFilters
          models={models}
          filters={filters}
          onChange={setFilters}
        />
        <div className="mb-4 flex items-center justify-between">
          <div
            role="group"
            aria-label="Model display view"
            className="inline-flex gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900"
          >
            {(["tiles", "list"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={view === mode}
                onClick={() => {
                  setView(mode);
                  localStorage.setItem("radar-model-view", mode);
                }}
                className={`rounded-lg px-4 py-2 text-sm font-bold ${view === mode ? "bg-emerald-700 text-white" : "text-slate-500"}`}
              >
                {mode === "tiles" ? "Tile view" : "List view"}
              </button>
            ))}
          </div>
        </div>
        <p role="status" className="mb-5 text-xs text-slate-500">
          {filtered.length} {filtered.length === 1 ? "model" : "models"}
        </p>
        {view === "list" ? (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <tr>
                  {[
                    "Model",
                    "Beds",
                    "Baths",
                    "Area (sq. ft.)",
                    "Properties",
                    "Interiors",
                    "Starting price",
                    "Explore",
                  ].map((label) => (
                    <th key={label} className="p-4">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((model) => (
                  <tr
                    key={model.id}
                    className="border-t border-slate-100 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                  >
                    <td className="p-4">
                      <button
                        className="flex items-center gap-3 text-left font-bold"
                        onClick={() => onSelectModel(model.id)}
                      >
                        <img
                          src={
                            model.media.galleries[0]?.photos[0]
                              ? listingThumbnail(
                                  model.media.galleries[0].photos[0],
                                  480,
                                )
                              : "/model-placeholder.svg"
                          }
                          alt={`${model.name} model preview${model.media.galleries[0]?.photos[0] ? "" : " — image coming soon"}`}
                          loading="lazy"
                          decoding="async"
                          onError={(event) => {
                            if (
                              !event.currentTarget.src.endsWith(
                                "/model-placeholder.svg",
                              )
                            )
                              event.currentTarget.src =
                                "/model-placeholder.svg";
                          }}
                          className="h-20 w-28 shrink-0 rounded-xl border border-slate-200 bg-slate-100 object-cover dark:border-slate-600"
                        />
                        <span>
                          {model.name}
                          <span className="mt-1 block text-xs font-normal text-slate-500">
                            {modelBuilderLabel(model)}
                            <br />
                            {[model.buildingType, model.propertyStyle]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                      </button>
                    </td>
                    <td className="p-4 font-semibold tabular-nums">
                      {model.beds ?? "—"}
                    </td>
                    <td className="p-4 font-semibold tabular-nums">
                      {model.baths ?? "—"}
                    </td>
                    <td className="whitespace-nowrap p-4 font-semibold tabular-nums">
                      {model.size?.toLocaleString("en-CA") ?? "—"}
                    </td>
                    <td className="p-4">
                      <span className="inline-flex min-w-9 items-center justify-center rounded-full bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100">
                        {inventoryByModel.get(normalizeMediaName(model.name))
                          ?.length || 0}
                      </span>
                    </td>
                    <td className="p-4">
                      {
                        model.media.galleries.filter(
                          (group) => group.kind === "interior",
                        ).length
                      }{" "}
                      options
                    </td>
                    <td className="whitespace-nowrap p-4 font-semibold">
                      {price(model.startingPrice)}
                    </td>
                    <td className="p-4">
                      <button
                        className="rounded-lg bg-emerald-700 px-4 py-2 font-bold text-white"
                        onClick={() => onSelectModel(model.id)}
                      >
                        View model
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((model) => (
              <article
                key={model.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-emerald-100/80 bg-white p-4 text-left shadow-[0_14px_35px_rgba(15,23,42,0.08)] ring-1 ring-white/70 transition-all hover:-translate-y-1 hover:shadow-[0_22px_45px_rgba(20,184,166,0.16)] dark:border-slate-700 dark:bg-slate-800 dark:ring-0"
              >
                <div className="relative">
                  <ListingGallery
                    compact
                    model={model.name}
                    address={`${model.name} model`}
                    media={model.media}
                    onPhotoClick={() => onSelectModel(model.id)}
                  />
                  <span className="pointer-events-none absolute right-0 top-0 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/95 px-3 py-1.5 text-xs font-bold text-emerald-950 shadow-sm">
                    {inventoryByModel.get(normalizeMediaName(model.name))
                      ?.length || 0}{" "}
                    {(inventoryByModel.get(normalizeMediaName(model.name))
                      ?.length || 0) === 1
                      ? "listing"
                      : "listings"}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                      {modelBuilderLabel(model)}
                    </p>
                    <h2 className="font-serif text-xl font-bold">
                      {model.name}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      {[model.buildingType, model.propertyStyle]
                        .filter(Boolean)
                        .join(" · ") || "Home model"}
                    </p>
                  </div>
                  <Home size={20} className="shrink-0 text-emerald-600" />
                </div>
                <div className="my-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200">
                  <span className="inline-flex items-center gap-1.5">
                    <BedDouble size={15} />
                    {model.beds ?? "—"} beds
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Bath size={15} />
                    {model.baths ?? "—"} baths
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Ruler size={15} />
                    {model.size?.toLocaleString() || "—"} sq. ft.
                  </span>
                </div>
                <div className="mb-4 mt-auto flex items-end justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-700">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">
                      Starting from
                    </p>
                    <p className="mt-1 font-serif text-xl font-bold">
                      {price(model.startingPrice)}
                    </p>
                  </div>
                  <p className="text-xs text-slate-400">
                    {
                      model.media.galleries.filter(
                        (group) => group.kind === "interior",
                      ).length
                    }{" "}
                    {model.media.galleries.filter(
                      (group) => group.kind === "interior",
                    ).length === 1
                      ? "interior"
                      : "interiors"}
                  </p>
                </div>
                {actions(model)}
                <button
                  onClick={() => onSelectModel(model.id)}
                  className="mt-4 w-full rounded-xl bg-emerald-800 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  Explore model
                </button>
              </article>
            ))}
          </div>
        )}
        {(search || builder || Object.values(filters).some(Boolean)) && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setBuilder("");
              setFilters({});
            }}
            className="my-5 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-emerald-700 dark:border-slate-700 dark:text-emerald-300"
          >
            Reset all filters
          </button>
        )}
        {!filtered.length && (
          <p className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
            {models.length
              ? "No models match your search and filters. Clear filters or choose another builder."
              : "Models will appear once they are added to the Radar catalogue."}
          </p>
        )}
      </main>
    </div>
  );
}
