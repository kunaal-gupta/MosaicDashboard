import { amenityAppearance as placeAppearance } from "./amenityAppearance";
import { createPortal } from "react-dom";
import React, { useEffect, useMemo, useState, useRef } from "react";
import {
  Building2,
  MapPin,
  Search,
  Sofa,
} from "lucide-react";
import type { Community, InventoryItem, SalesItem } from "../types";
import type { PublicModel } from "../backend/services/modelCatalogue";
import { CarouselLoader } from "./CarouselLoader";
import { ListingGallery } from "./ListingGallery";
import { normalizeMediaName as normalized } from "./api/useListingGallery";
import { distanceMeters } from "../backend/shared/communityMap";
type Place = {
  id: string;
  name: string;
  category: string;
  address?: string;
  lat: number;
  lng: number;
  distanceMeters?: number;
};
const categories = [
  ["school", "Schools"],
  ["restaurant", "Restaurants"],
  ["mall", "Shopping malls"],
  ["hospital", "Hospitals"],
  ["recreation", "Recreation"],
] as const;
const card =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900";
const select =
  "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white";
function DeferredCommunityGallery({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") {
      setReady(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setReady(true);
          observer.disconnect();
        }
      },
      { rootMargin: "300px" },
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref}>
      {ready ? (
        children
      ) : (
        <div
          className="relative h-[420px] overflow-hidden rounded-2xl bg-slate-950 sm:h-[620px]"
          aria-label="Model photos load as you scroll"
        >
          <CarouselLoader />
        </div>
      )}
    </div>
  );
}
export function CommunityExplore({
  community,
  inventory,
  sales,
  section,
  placesId = "community-places",
  compact = false,
  onMapFilterChange,
  toolbarTarget,
}: {
  community: Community;
  inventory: InventoryItem[];
  sales: SalesItem[];
  section?: "designs" | "places";
  placesId?: string;
  compact?: boolean;
  toolbarTarget?: HTMLElement | null;
  onMapFilterChange?: (filter: { category: string; search: string; visible: boolean }) => void;
}) {
  const [models, setModels] = useState<PublicModel[]>([]),
    [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true),
    [modelError, setModelError] = useState(false),
    [placeError, setPlaceError] = useState(false),
    [revision, setRevision] = useState(0);
  const [builder, setBuilder] = useState(""),
    [type, setType] = useState("");
  const [selectedDesignKey, setSelectedDesignKey] = useState("");
  useEffect(() => setSelectedDesignKey(""), [community.id, builder, type]);
  const [category, setCategory] = useState(""),
    [search, setSearch] = useState("");
  const [amenitiesVisible, setAmenitiesVisible] = useState(true);
  useEffect(() => {
    onMapFilterChange?.({ category, search, visible: amenitiesVisible });
  }, [category, search, amenitiesVisible, onMapFilterChange]);
  const [updated, setUpdated] = useState<string | null>(null),
    [truncated, setTruncated] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setModels([]);
    setPlaces([]);
    setModelError(false);
    setPlaceError(false);
    void Promise.allSettled([
      section !== "places"
        ? fetch("/api/models", { signal: controller.signal })
            .then(async (r) => {
              if (!r.ok) throw Error();
              const result = await r.json();
              if (!Array.isArray(result)) throw Error();
              if (!controller.signal.aborted) setModels(result);
            })
            .catch(() => {
              if (!controller.signal.aborted) setModelError(true);
            })
        : Promise.resolve(),
      section !== "designs"
        ? fetch(
            `/api/community-amenities/${encodeURIComponent(community.id)}?radius=8000`,
            { signal: controller.signal },
          )
            .then(async (r) => {
              if (!r.ok) throw Error();
              const result = await r.json();
              if (!Array.isArray(result.places)) throw Error();
              if (!controller.signal.aborted) {
                setPlaces(
                  result.places.filter(
                    (p: Place) =>
                      p.name &&
                      Number.isFinite(p.lat) &&
                      Number.isFinite(p.lng),
                  ),
                );
                setUpdated(result.lastUpdated || null);
                setTruncated(Boolean(result.truncated));
              }
            })
            .catch(() => {
              if (!controller.signal.aborted) setPlaceError(true);
            })
        : Promise.resolve(),
    ]).then(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [community.id, revision, section]);
  const homes = useMemo<(InventoryItem | SalesItem)[]>(
    () => [
      ...new Map<string, InventoryItem | SalesItem>(
        [...sales, ...inventory].map((p) => [p.id, p]),
      ).values(),
    ],
    [inventory, sales],
  );
  const builders = useMemo(
    () =>
      [
        ...new Set<string>(
          homes
            .map((p) => p.propertyBuilder?.trim())
            .filter((s): s is string => !!s),
        ),
      ].sort((a, b) => a.localeCompare(b)),
    [homes],
  );
  const types = useMemo(
    () =>
      [
        ...new Set<string>(
          homes.map((p) => p.buildingType).filter((s): s is string => !!s),
        ),
      ].sort((a, b) => a.localeCompare(b)),
    [homes],
  );
  const designs = useMemo(() => {
    const groups = new Map<string, typeof homes>();
    for (const p of homes) {
      if (
        !p.model ||
        (builder && p.propertyBuilder !== builder) ||
        (type && p.buildingType !== type)
      )
        continue;
      const key = JSON.stringify([
        normalized(p.propertyBuilder || ""),
        normalized(p.model),
      ]);
      groups.set(key, [...(groups.get(key) || []), p]);
    }
    return [...groups]
      .map(([key, rows]) => {
        const first = rows[0];
        const candidates = models.filter(
          (m) =>
            normalized(m.name) === normalized(first.model || "") &&
            (!m.builders.length ||
              !first.propertyBuilder ||
              m.builders.some(
                (b) =>
                  normalized(b) === normalized(first.propertyBuilder || ""),
              )),
        );
        const model = candidates.length === 1 ? candidates[0] : null;
        const galleries = model
          ? [
              ...model.media.galleries,
              ...(model.interiorNames || [])
                .filter(
                  (name) =>
                    !model.media.galleries.some(
                      (g) =>
                        g.kind === "interior" &&
                        normalized(g.title) === normalized(name),
                    ),
                )
                .map((name, index) => ({
                  id: `empty-${index}`,
                  title: name,
                  kind: "interior" as const,
                  photos: [],
                })),
            ]
          : [];
        return {
          key,
          model: first.model!,
          modelHref: `/models?${new URLSearchParams({ model: model?.id || first.model! })}`,
          builder: first.propertyBuilder || "Builder unspecified",
          type: first.buildingType || model?.buildingType || "—",
          rows,
          media: model ? { ...model.media, galleries } : undefined,
          interior: model
            ? null
            : rows.find((p) => p.interiors)?.interiors || null,
        };
      })
      .sort(
        (a, b) =>
          a.builder.localeCompare(b.builder) || a.model.localeCompare(b.model),
      );
  }, [homes, models, builder, type]);
  const selectedDesign =
    designs.find((design) => design.key === selectedDesignKey) || designs[0];
  const filteredPlaces = useMemo(
    () =>
      places
        .filter(
          (p) =>
            (!category || p.category === category) &&
            (!search ||
              `${p.name} ${p.address || ""}`
                .toLowerCase()
                .includes(search.toLowerCase())),
        )
        .sort(
          (a, b) =>
            (a.distanceMeters ?? distanceMeters(community, a)) -
              (b.distanceMeters ?? distanceMeters(community, b)) ||
            a.name.localeCompare(b.name),
        ),
    [places, category, search, community],
  );
  const reloadControl = (
            <button
              type="button"
              onClick={() => setRevision((n) => n + 1)}
              className="text-xs font-semibold text-emerald-700 underline dark:text-emerald-300"
            >
              Reload saved places
            </button>
  );
  const visibilityControl = (
    <>{onMapFilterChange && (
            <label className="mt-3 flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              <input type="checkbox" checked={amenitiesVisible} onChange={event => setAmenitiesVisible(event.target.checked)} className="h-4 w-4 accent-emerald-600" />
              Show amenities on map
            </label>
          )}</>
  );
  const categoryControls = (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                aria-pressed={!category}
                onClick={() => {
                  setCategory("");
                }}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500 ${!category ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}
              >
                All places · {places.length}
              </button>
              {categories.map(([key, label]) => (
                <button
                  type="button"
                  key={key}
                  aria-pressed={category === key}
                  onClick={() => {
                    setCategory(key);
                  }}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500 ${category === key ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}
                >
                  {label} · {places.filter((p) => p.category === key).length}
                </button>
              ))}
            </div>
  );
  return (
    <section
      aria-label="Community builders, interiors and nearby places"
      className="mt-6 space-y-5"
    >
      {toolbarTarget && createPortal(
        <div className="rounded-xl border border-slate-200 bg-white/95 p-2 text-slate-800 shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-900/95 dark:text-white">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 [&_label]:mt-0 [&_label]:text-xs [&_button]:text-xs">{reloadControl}{visibilityControl}</div>
          <div className="mt-1 [&_button]:px-2 [&_button]:py-1 [&_button]:text-[11px]">{categoryControls}</div>
        </div>, toolbarTarget,
      )}
      {section !== "places" && (
        <div id="community-designs" className={`${card} scroll-mt-24`}>
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <Building2 size={20} className="text-emerald-600" />
            Builders & home designs
          </h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Builders
              </h3>
              <ul aria-label="Builders" tabIndex={0} className="max-h-80 space-y-2 overflow-y-auto overscroll-contain pr-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500">
                {builders.map((name) => {
                  const rows = homes.filter((p) => p.propertyBuilder === name);
                  return (
                    <li key={name} className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        className="pt-1 text-emerald-600"
                      >
                        •
                      </span>
                      <button
                        type="button"
                        aria-pressed={builder === name}
                        onClick={() => setBuilder(builder === name ? "" : name)}
                        className={`rounded-md px-1 py-1 text-left text-sm transition hover:text-emerald-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500 dark:hover:text-emerald-300 ${builder === name ? "font-semibold text-emerald-700 dark:text-emerald-300" : "text-slate-800 dark:text-slate-200"}`}
                      >
                        <span className="font-semibold">{name}</span>
                        <span className="mt-0.5 block text-xs font-normal text-slate-500 dark:text-slate-400">
                          {rows.filter((p) => p.status === "Active").length}{" "}
                          active ·{" "}
                          {rows.filter((p) => p.status === "Pending").length}{" "}
                          pending ·{" "}
                          {rows.filter((p) => p.status === "Sold").length} sold
                          ·{" "}
                          {
                            new Set(rows.map((p) => p.model).filter(Boolean))
                              .size
                          }{" "}
                          models
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {!builders.length && (
                <p className="text-sm text-slate-500 dark:text-slate-400">—</p>
              )}
            </div>
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Home types
              </h3>
              <ul aria-label="Home types" tabIndex={0} className="max-h-80 space-y-2 overflow-y-auto overscroll-contain pr-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500">
                {types.map((name) => (
                  <li key={name} className="flex items-start gap-2">
                    <span aria-hidden="true" className="pt-1 text-emerald-600">
                      •
                    </span>
                    <button
                      type="button"
                      aria-pressed={type === name}
                      onClick={() => setType(type === name ? "" : name)}
                      className={`rounded-md px-1 py-1 text-left text-sm transition hover:text-emerald-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500 dark:hover:text-emerald-300 ${type === name ? "font-semibold text-emerald-700 dark:text-emerald-300" : "text-slate-800 dark:text-slate-200"}`}
                    >
                      {name}
                      <span className="ml-2 text-xs font-normal text-slate-500 dark:text-slate-400">
                        {homes.filter((p) => p.buildingType === name).length}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {!types.length && (
                <p className="text-sm text-slate-500 dark:text-slate-400">—</p>
              )}
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 font-semibold">
                <Sofa size={18} />
                Models & interior photo collections
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {designs.length} floor plans · Floor-plan design options may
                include interiors not currently listed here. Confirm
                availability with your agent.
              </p>
            </div>
            {(builder || type) && (
              <button
                type="button"
                onClick={() => {
                  setBuilder("");
                  setType("");
                }}
                className="text-xs font-semibold text-emerald-700 underline dark:text-emerald-300"
              >
                Show all builders & home types
              </button>
            )}
          </div>
          {modelError && (
            <p
              role="status"
              className="mt-3 text-xs text-amber-700 dark:text-amber-300"
            >
              Design catalogue could not load. Listing-specific photo
              collections are shown where available.{" "}
              <button
                onClick={() => setRevision((n) => n + 1)}
                className="underline"
              >
                Retry
              </button>
            </p>
          )}
          {designs.length > 1 && (
            <div
              role="group"
              aria-label="Choose floor plan gallery"
              className="mt-4 flex flex-wrap gap-2"
            >
              {designs.map((design) => (
                <button
                  type="button"
                  key={design.key}
                  aria-label={`Show ${design.model} gallery by ${design.builder}`}
                  aria-pressed={selectedDesign?.key === design.key}
                  onClick={() => setSelectedDesignKey(design.key)}
                  className={`rounded-full px-4 py-2 text-left text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 ${selectedDesign?.key === design.key ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900" : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"}`}
                >
                  <span>{design.model}</span>
                  {designs.some(
                    (other) =>
                      other.key !== design.key &&
                      normalized(other.model) === normalized(design.model),
                  ) && (
                    <span className="mt-0.5 block text-[10px] font-normal opacity-75">
                      {design.builder}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
          <p role="status" className="sr-only">
            {selectedDesign
              ? `${selectedDesign.model} gallery by ${selectedDesign.builder}`
              : "No matching floor plans"}
          </p>
          <div className="mt-4">
            {selectedDesign && (
              <article
                key={selectedDesign.key}
                aria-label={`${selectedDesign.builder} ${selectedDesign.model} model gallery`}
                className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700"
              >
                <DeferredCommunityGallery>
                  <ListingGallery
                    model={selectedDesign.model}
                    modelHref={selectedDesign.modelHref}
                    interior={selectedDesign.interior}
                    builderName={selectedDesign.builder}
                    address={`${selectedDesign.model} model gallery`}
                    media={selectedDesign.media}
                  />
                </DeferredCommunityGallery>
                <div className="p-4">
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    {selectedDesign.builder}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
                    <h4 className="font-semibold">
                      <a
                        href={selectedDesign.modelHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-emerald-700 hover:underline dark:hover:text-emerald-300"
                      >
                        {selectedDesign.model}
                      </a>
                    </h4>
                    <a
                      href={selectedDesign.modelHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 dark:border-slate-600 dark:text-emerald-300 dark:hover:bg-emerald-950"
                    >
                      View model ↗
                    </a>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {selectedDesign.type} · {selectedDesign.rows.length}{" "}
                    recorded{" "}
                    {selectedDesign.rows.length === 1 ? "home" : "homes"} in
                    this model
                  </p>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {[
                      ...new Set<string>(
                        selectedDesign.rows
                          .map((p) => p.propertyStyle)
                          .filter(Boolean),
                      ),
                    ].join(" · ") || "—"}
                  </p>
                </div>
              </article>
            )}
          </div>
          {!designs.length && (
            <p className="py-6 text-sm text-slate-500 dark:text-slate-400">
              No models are recorded for this selection.
            </p>
          )}
        </div>
      )}
      {section !== "designs" && (
        <div id={placesId} className={`${card} scroll-mt-24`}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-bold">
                <MapPin size={20} className="text-sky-600" />
                Everyday places nearby
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {places.length} saved places within 8 km of the community centre
                · Straight-line distances.
              </p>
            </div>
            {!toolbarTarget && reloadControl}
          </div>
          {!toolbarTarget && visibilityControl}
          <div className="my-3 flex flex-wrap items-center justify-between gap-3">
            {!toolbarTarget && categoryControls}
            <label className="relative block min-w-[200px] max-w-sm flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                aria-label="Search nearby places"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                }}
                placeholder="Search a place or address"
                className={`${select} w-full pl-9`}
              />
            </label>
          </div>
          {loading && (
            <p
              role="status"
              className="py-4 text-sm text-slate-500 dark:text-slate-400"
            >
              Loading saved community places…
            </p>
          )}
          {placeError && (
            <p
              role="alert"
              className="py-4 text-sm text-amber-700 dark:text-amber-300"
            >
              Saved places are temporarily unavailable. Retry using Reload saved
              places; the map can still use its live places fallback.
            </p>
          )}
          <div className="mt-4 space-y-2">
            {categories
              .filter(([key]) => !category || category === key)
              .map(([key, label]) => {
                const rows = filteredPlaces.filter((p) => p.category === key);
                if (search && !rows.length) return null;
                const { Icon, tone } = placeAppearance[key];
                return (
                  <details
                    key={key}
                    aria-label={`${label} nearby`}
                    className="group rounded-xl border border-slate-200 p-3 dark:border-slate-700"
                  >
                    <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500 [&::-webkit-details-marker]:hidden">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${tone}`}
                      >
                        <Icon size={16} />
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold">
                          {label}{" "}
                          <span className="ml-1 text-xs font-normal text-slate-500 dark:text-slate-400">
                            {rows.length}
                          </span>
                        </h3>
                      </div>
                      <span aria-hidden="true" className="ml-auto text-slate-400 transition-transform group-open:rotate-180">⌄</span>
                    </summary>
                    <div className="mt-3 min-w-0">
                      {key === "school" &&
                        ["jrHighSchool", "srHighSchool"].map((field, index) => {
                          const names = [
                            ...new Set<string>(
                              homes.flatMap((p) =>
                                (
                                  p[field as "jrHighSchool" | "srHighSchool"] ||
                                  ""
                                )
                                  .split(",")
                                  .map((name) => name.trim())
                                  .filter(Boolean),
                              ),
                            ),
                          ];
                          if (!names.length) return null;
                          return (
                            <div key={field} className="mb-3">
                              <h4 className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                {index ? "Senior high" : "Junior high"} · Listed
                                with homes
                              </h4>
                              <div className="flex flex-wrap gap-1.5">
                                {names.map((name) => (
                                  <a
                                    key={name}
                                    href={`https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: `${name}, Alberta, Canada` })}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={`rounded-full px-2.5 py-1.5 text-xs font-medium transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${index ? "bg-violet-50 text-violet-800 dark:bg-violet-950 dark:text-violet-200" : tone}`}
                                  >
                                    {name}
                                  </a>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      {rows.length > 0 && key === "school" && (
                        <h4 className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          Saved nearby schools · All levels
                        </h4>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        {rows.map((p) => {
                          const detail = `${p.address || "Address unavailable"} · ${((p.distanceMeters ?? distanceMeters(community, p)) / 1000).toFixed(1)} km from community centre`;
                          return (
                            <a
                              key={p.id}
                              title={detail}
                              aria-label={`${p.name} · ${detail}`}
                              href={`https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: `${p.lat},${p.lng}` })}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`group relative inline-flex max-w-full rounded-full px-2.5 py-1.5 text-xs font-medium transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${tone}`}
                            >
                              <span className="min-w-0 break-words">
                                {p.name}
                              </span>
                            </a>
                          );
                        })}
                      </div>
                      {!rows.length && !loading && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          No saved nearby records for this category yet.
                        </p>
                      )}
                    </div>
                  </details>
                );
              })}
          </div>
          {!loading && !placeError && !filteredPlaces.length && (
            <p className="py-5 text-sm text-slate-500 dark:text-slate-400">
              No saved places match this selection. Try another category or
              search.
            </p>
          )}

          <p className="mt-4 text-xs leading-5 text-slate-500 dark:text-slate-400">
            © OpenStreetMap contributors · ODbL. Coverage is not exhaustive.
            {updated
              ? ` Last saved refresh: ${new Date(updated).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" })}.`
              : ""}
            {truncated
              ? " Response reached the saved-place display limit. Use the map for additional context."
              : ""}{" "}
            Use Google Maps links for directions and current business hours.
          </p>
        </div>
      )}
    </section>
  );
}
