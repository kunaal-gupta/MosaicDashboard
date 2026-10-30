import React, { useEffect, useMemo, useState } from "react";
import {
  Building2,
  MapPin,
  Search,
  Sofa,
  GraduationCap,
  Utensils,
  ShoppingBag,
  Hospital,
  Dumbbell,
} from "lucide-react";
import type { Community, InventoryItem, SalesItem } from "../types";
import type { PublicModel } from "../backend/services/modelCatalogue";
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
const placeAppearance = {
  school: {
    Icon: GraduationCap,
    tone: "bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  },
  restaurant: {
    Icon: Utensils,
    tone: "bg-orange-50 text-orange-800 dark:bg-orange-950 dark:text-orange-200",
  },
  mall: {
    Icon: ShoppingBag,
    tone: "bg-violet-50 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
  },
  hospital: {
    Icon: Hospital,
    tone: "bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-200",
  },
  recreation: {
    Icon: Dumbbell,
    tone: "bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-200",
  },
};
const select =
  "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white";
export function CommunityExplore({
  community,
  inventory,
  sales,
  section,
}: {
  community: Community;
  inventory: InventoryItem[];
  sales: SalesItem[];
  section?: "designs" | "places";
}) {
  const [models, setModels] = useState<PublicModel[]>([]),
    [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true),
    [modelError, setModelError] = useState(false),
    [placeError, setPlaceError] = useState(false),
    [revision, setRevision] = useState(0);
  const [builder, setBuilder] = useState(""),
    [type, setType] = useState(""),
    [visibleDesigns, setVisibleDesigns] = useState(3);
  const [category, setCategory] = useState(""),
    [search, setSearch] = useState(""),
    [visiblePlaces, setVisiblePlaces] = useState(12);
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
      fetch("/api/models", { signal: controller.signal })
        .then(async (r) => {
          if (!r.ok) throw Error();
          const result = await r.json();
          if (!Array.isArray(result)) throw Error();
          if (!controller.signal.aborted) setModels(result);
        })
        .catch(() => {
          if (!controller.signal.aborted) setModelError(true);
        }),
      fetch(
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
                  p.name && Number.isFinite(p.lat) && Number.isFinite(p.lng),
              ),
            );
            setUpdated(result.lastUpdated || null);
            setTruncated(Boolean(result.truncated));
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) setPlaceError(true);
        }),
    ]).then(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [community.id, revision]);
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
  return (
    <section
      aria-label="Community builders, interiors and nearby places"
      className="mt-6 space-y-5"
    >
      {section !== "places" && (
        <div id="community-designs" className={`${card} scroll-mt-24`}>
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <Building2 size={20} className="text-emerald-600" />
            Builders & home designs
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Builders and home types found in your accessible current and
            historical listings. Select a builder to explore its designs.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {builders.map((name) => {
              const rows = homes.filter((p) => p.propertyBuilder === name);
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={builder === name}
                  onClick={() => {
                    setBuilder(builder === name ? "" : name);
                    setVisibleDesigns(3);
                  }}
                  className={`rounded-xl border p-4 text-left transition hover:border-emerald-500 hover:shadow-sm ${builder === name ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950" : "border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800"}`}
                >
                  <span className="block font-semibold">{name}</span>
                  <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                    <span>
                      {rows.filter((p) => p.status === "Active").length} active
                    </span>
                    <span>
                      {rows.filter((p) => p.status === "Pending").length}{" "}
                      pending
                    </span>
                    <span>
                      {rows.filter((p) => p.status === "Sold").length} sold
                    </span>
                    <span>
                      {new Set(rows.map((p) => p.model).filter(Boolean)).size}{" "}
                      models
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          {!builders.length && (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              No builder names are recorded for these homes.
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            {types.map((name) => (
              <button
                type="button"
                key={name}
                aria-pressed={type === name}
                onClick={() => {
                  setType(type === name ? "" : name);
                  setVisibleDesigns(3);
                }}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${type === name ? "border-sky-400 bg-sky-50 text-sky-900 dark:bg-sky-950 dark:text-sky-200" : "border-slate-200 text-slate-600 hover:border-sky-400 dark:border-slate-600 dark:text-slate-300"}`}
              >
                {name} · {homes.filter((p) => p.buildingType === name).length}
              </button>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 font-semibold">
                <Sofa size={18} />
                Models & interior photo collections
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {designs.length} model galleries · Floor-plan design options may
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
                  setVisibleDesigns(3);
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
          <div className="mt-4 space-y-6">
            {designs.slice(0, visibleDesigns).map((d) => (
              <article
                key={d.key}
                aria-label={`${d.builder} ${d.model} model gallery`}
                className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700"
              >
                <ListingGallery
                  model={d.model}
                  modelHref={d.modelHref}
                  interior={d.interior}
                  builderName={d.builder}
                  address={`${d.model} model gallery`}
                  media={d.media}
                />
                <div className="p-4">
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    {d.builder}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
                    <h4 className="font-semibold">
                      <a
                        href={d.modelHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-emerald-700 hover:underline dark:hover:text-emerald-300"
                      >
                        {d.model}
                      </a>
                    </h4>
                    <a
                      href={d.modelHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 dark:border-slate-600 dark:text-emerald-300 dark:hover:bg-emerald-950"
                    >
                      View model ↗
                    </a>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {d.type} · {d.rows.length} recorded{" "}
                    {d.rows.length === 1 ? "home" : "homes"} in this model
                  </p>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {[
                      ...new Set<string>(
                        d.rows.map((p) => p.propertyStyle).filter(Boolean),
                      ),
                    ].join(" · ") || "—"}
                  </p>
                </div>
              </article>
            ))}
          </div>
          {!designs.length && (
            <p className="py-6 text-sm text-slate-500 dark:text-slate-400">
              No models are recorded for this selection.
            </p>
          )}
          {designs.length > visibleDesigns && (
            <button
              type="button"
              onClick={() => setVisibleDesigns((n) => n + 3)}
              className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800"
            >
              Show more model galleries ({designs.length - visibleDesigns}{" "}
              remaining)
            </button>
          )}
        </div>
      )}
      {section !== "designs" && (
        <div id="community-places" className={`${card} scroll-mt-24`}>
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
            <button
              type="button"
              onClick={() => setRevision((n) => n + 1)}
              className="text-xs font-semibold text-emerald-700 underline dark:text-emerald-300"
            >
              Reload saved places
            </button>
          </div>
          <div className="my-4 flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={!category}
              onClick={() => {
                setCategory("");
                setVisiblePlaces(12);
              }}
              className={`${select} ${!category ? "ring-1 ring-emerald-500" : ""}`}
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
                  setVisiblePlaces(12);
                }}
                className={`${select} ${category === key ? "ring-1 ring-emerald-500" : ""}`}
              >
                {label} · {places.filter((p) => p.category === key).length}
              </button>
            ))}
          </div>
          <label className="relative block max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              aria-label="Search nearby places"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisiblePlaces(12);
              }}
              placeholder="Search a place or address"
              className={`${select} w-full pl-9`}
            />
          </label>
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
          <div className="mt-5 space-y-4">
            {categories
              .filter(([key]) => !category || category === key)
              .map(([key, label]) => {
                const rows = filteredPlaces.filter((p) => p.category === key);
                if (search && !rows.length) return null;
                const { Icon, tone } = placeAppearance[key];
                return (
                  <section
                    key={key}
                    aria-label={`${label} nearby`}
                    className="rounded-2xl border border-slate-100 bg-white p-5 sm:p-6 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <div className="mb-5 flex items-center gap-3">
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${tone}`}
                      >
                        <Icon size={21} />
                      </span>
                      <div>
                        <h3 className="font-semibold">
                          {label} nearby{" "}
                          <span className="ml-1 text-xs font-normal text-slate-500 dark:text-slate-400">
                            {rows.length} saved
                          </span>
                        </h3>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {key === "school"
                            ? "School assignments and eligibility should be independently verified."
                            : "Select a place for its location and directions on Google Maps."}
                        </p>
                      </div>
                    </div>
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
                          <div
                            key={field}
                            className="mb-4 border-b border-slate-100 pb-4 dark:border-slate-800"
                          >
                            <h4 className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                              {index ? "Senior high" : "Junior high"} · Listed
                              with homes
                            </h4>
                            <div className="flex flex-wrap gap-2">
                              {names.map((name) => (
                                <a
                                  key={name}
                                  href={`https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: `${name}, Alberta, Canada` })}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`rounded-full px-3 py-2 text-sm font-medium transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${index ? "bg-violet-50 text-violet-800 dark:bg-violet-950 dark:text-violet-200" : tone}`}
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
                    <div className="flex flex-wrap gap-2">
                      {rows.slice(0, visiblePlaces).map((p) => {
                        const detail = `${p.address || "Address unavailable"} · ${((p.distanceMeters ?? distanceMeters(community, p)) / 1000).toFixed(1)} km from community centre`;
                        return (
                          <a
                            key={p.id}
                            title={detail}
                            aria-label={`${p.name} · ${detail}`}
                            href={`https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: `${p.lat},${p.lng}` })}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`group relative inline-flex rounded-full px-3 py-2 text-sm font-medium transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${tone}`}
                          >
                            <span>{p.name}</span>
                            <span className="pointer-events-none invisible absolute bottom-full left-0 z-20 mb-2 w-56 max-w-[75vw] rounded-lg bg-slate-900 p-2 text-xs leading-5 text-white opacity-0 shadow-lg group-hover:visible group-hover:opacity-100 group-focus:visible group-focus:opacity-100 dark:bg-slate-100 dark:text-slate-900">
                              {detail}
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
                    {rows.length > visiblePlaces && (
                      <button
                        type="button"
                        onClick={() => setVisiblePlaces((n) => n + 12)}
                        className="mt-4 text-xs font-semibold text-emerald-700 underline dark:text-emerald-300"
                      >
                        Show more {label.toLowerCase()} (
                        {rows.length - visiblePlaces} remaining)
                      </button>
                    )}
                  </section>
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
