import { inventoryPropertyPath } from './utils/inventoryPropertyPath';
import { selectCommunityBoundary, boundaryToken } from "../backend/shared/communityBoundaries";
import { amenityAppearance } from "./amenityAppearance";
import { useGoogleMapsApi } from "./useGoogleMapsApi";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  GoogleMap,
  InfoWindow,
  Marker,
  Polygon,
} from "@react-google-maps/api";
import type { Community, InventoryItem, SalesItem } from "../types";
import {
  boundaryCandidates,
  communityMunicipality,
  distanceMeters,
  groupMapLocations,
  pointWithinMapBoundary,
  validMapPoint,
  type MapPoint,
} from "../backend/shared/communityMap";

const DEFAULT_CENTER = { lat: 53.5273777, lng: -113.4967814 };
type Item = InventoryItem | SalesItem;
type Located = Item &
  MapPoint & { accuracy: "address" | "provided" | "approximate" };
type Category = "school" | "restaurant" | "mall" | "hospital" | "recreation";
type Place = MapPoint & {
  id: string;
  name: string;
  address: string;
  category: Category;
  url?: string;
};
type Boundary = { paths: MapPoint[][][]; label: string; approximate: boolean };
const boundaryCache = new Map<string, Boundary>();
let municipalBoundaries: Promise<unknown> | null = null;
function loadMunicipalBoundaries() {
  if (!municipalBoundaries) {
    municipalBoundaries = fetch('https://data.edmonton.ca/resource/65fr-66s6.geojson?$limit=2000', { signal: AbortSignal.timeout(12000) })
      .then(response => { if (!response.ok) throw new Error('Municipal boundaries unavailable'); return response.json(); })
      .catch(error => { municipalBoundaries = null; throw error; });
  }
  return municipalBoundaries;
}
const coordinateCache = new Map<
  string,
  MapPoint & { accuracy: Located["accuracy"]; cachedAt: number }
>();
const CATEGORIES: {
  key: Category;
  label: string;
  color: string;
  types: string[];
  path: string;
}[] = [
  {
    key: "school",
    label: "Schools",
    color: "#2563eb",
    types: ["school"],
    path: "m2 9 10-5 10 5-10 5z M6 11v6c4 3 8 3 12 0v-6 M22 9v8",
  },
  {
    key: "restaurant",
    label: "Restaurants",
    color: "#c2410c",
    types: ["restaurant"],
    path: "M5 3v7m3-7v7M2 3v7c0 3 6 3 6 0M5 12v9M17 3c-4 4-4 9 0 9h2M19 3v18",
  },
  {
    key: "mall",
    label: "Shopping malls",
    color: "#7c3aed",
    types: ["shopping_mall"],
    path: "M4 8h16l1 13H3z M8 8V6a4 4 0 0 1 8 0v2",
  },
  {
    key: "hospital",
    label: "Hospitals",
    color: "#dc2626",
    types: ["hospital"],
    path: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
  },
  {
    key: "recreation",
    label: "Recreation centres",
    color: "#0e7490",
    types: ["community_center", "sports_complex", "swimming_pool"],
    path: "M12 3v.1M5 8h14M12 6v8m0 0-5 7m5-7 5 7",
  },
];
const HOME_PATH = "m3 11 9-8 9 8M5 10v11h14V10M9 21v-7h6v7";
const iconUrl = (color: string, path: string) =>
  `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="40" viewBox="0 0 34 40"><path d="M17 39 7 29A16 16 0 1 1 27 29Z" fill="${color}" stroke="white" stroke-width="2"/><g transform="translate(7 5) scale(.83)" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path
      .split(" M")
      .map((part, index) => `<path d="${index ? "M" : ""}${part}"/>`)
      .join("")}</g></svg>`,
  )}`;
const HOME_ICON = iconUrl("#047857", HOME_PATH);
const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const money = (value: unknown) =>
  Number.isFinite(Number(value)) && Number(value) > 0
    ? new Intl.NumberFormat("en-CA", {
        style: "currency",
        currency: "CAD",
        maximumFractionDigits: 0,
      }).format(Number(value))
    : "Ask for details";
const withTimeout = <T,>(promise: Promise<T>, ms = 10000) =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Request timed out")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
const toPaths = (geometry: any): MapPoint[][][] => {
  const polygons =
    geometry?.type === "Polygon"
      ? [geometry.coordinates]
      : geometry?.type === "MultiPolygon"
        ? geometry.coordinates
        : [];
  return polygons
    .map((polygon: number[][][]) =>
      polygon
        .map((ring) =>
          ring
            .map(([lng, lat]) => validMapPoint(lat, lng))
            .filter((point): point is MapPoint => Boolean(point)),
        )
        .filter((ring: MapPoint[]) => ring.length >= 4),
    )
    .filter((polygon: MapPoint[][]) => polygon.length);
};

export function CommunityPropertyMap({
  community,
  items,
  mode,
  onPropertyLink,
  amenityFilter,
  plain = false,
}: {
  community: Community;
  items: Item[];
  mode: "inventory" | "analytics";
  onPropertyLink?: (id: string) => void;
  plain?: boolean;
  amenityFilter?: { category: string[]; search: string; visible: boolean };
}) {
  const { isLoaded, loadError } = useGoogleMapsApi();
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [zoom, setZoom] = useState(14);
  const [boundary, setBoundary] = useState<Boundary | null>(null);
  const [boundaryDone, setBoundaryDone] = useState("");
  const [locations, setLocations] = useState<Located[]>([]);
  const [geocoding, setGeocoding] = useState(false);
  const [places, setPlaces] = useState<Place[]>([]);
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [amenitySource, setAmenitySource] = useState<{
    name: string;
    limit: number;
    updated?: string;
    stale?: boolean;
  }>({ name: "Google Places", limit: 20 });
  const [failedCategories, setFailedCategories] = useState<Category[]>([]);
  const [shown, setShown] = useState<Set<Category>>(
    () => new Set(CATEGORIES.map((item) => item.key)),
  );
  const [selection, setSelection] = useState<{
    type: "property" | "group" | "place";
    id: string;
  } | null>(null);
  const [includeNearby, setIncludeNearby] = useState(true);
  const [legendOpen, setLegendOpen] = useState(false);
  const [groupPage, setGroupPage] = useState(0);
  const fitted = useRef("");
  const name = String(community.name || "").trim();
  const center = useMemo(
    () => validMapPoint(community.lat, community.lng) || DEFAULT_CENTER,
    [community.lat, community.lng],
  );
  const groups = useMemo(
    () => groupMapLocations(locations, zoom, 42),
    [locations, zoom],
  );
  // Match stored coverage: nearby amenities are available within 8 km, while the viewport stays focused on the outline.
  const radius = 8000;
  const hasOutline = Boolean(boundary?.paths.length);
  const insideLabel =
    boundary?.approximate || boundary?.label.includes("parent neighbourhood")
      ? "Inside shown area"
      : "Inside community";
  const insidePlaces = useMemo(
    () =>
      boundary
        ? places.filter((place) =>
            pointWithinMapBoundary(place, boundary.paths),
          )
        : [],
    [places, boundary],
  );
  const nearbyPlaces = useMemo(
    () =>
      boundary
        ? places.filter(
            (place) => !pointWithinMapBoundary(place, boundary.paths),
          )
        : places,
    [places, boundary],
  );
  const displayPlaces = useMemo(
    () => [
      ...insidePlaces,
      ...(includeNearby || !hasOutline
        ? CATEGORIES.flatMap((category) =>
            nearbyPlaces
              .filter((place) => place.category === category.key)
              .sort(
                (a, b) => distanceMeters(center, a) - distanceMeters(center, b),
              )
              .slice(0, 20),
          )
        : []),
    ],
    [insidePlaces, nearbyPlaces, includeNearby, hasOutline, center],
  );
  const selectedProperty =
    selection?.type === "property"
      ? locations.find((item) => item.id === selection.id)
      : undefined;
  const selectedGroup =
    selection?.type === "group"
      ? groups.find((group) => group.id === selection.id)
      : undefined;
  useEffect(
    () => setGroupPage(0),
    [selectedGroup?.id, selectedGroup?.items.length],
  );
  const matchesAmenityFilter = (place: Place) => amenityFilter
    ? amenityFilter.visible && amenityFilter.category.includes(place.category)
      && `${place.name} ${place.address || ""}`.toLowerCase().includes(amenityFilter.search.trim().toLowerCase())
    : shown.has(place.category);
  const selectedPlace =
    selection?.type === "place"
      ? displayPlaces.find(
          (place) => place.id === selection.id && matchesAmenityFilter(place),
        )
      : undefined;
  useEffect(() => {
    setSelection(null);
    setPlaces([]);
    setIncludeNearby(true);
    setGroupPage(0);
    setLegendOpen(window.matchMedia("(min-width:640px)").matches);
    fitted.current = "";
  }, [name]);

  useEffect(() => {
    if (!isLoaded) return;
    const controller = new AbortController();
    let cancelled = false;
    setBoundary(null);
    setBoundaryDone("");
    const load = async () => {
      const cached = boundaryCache.get(name);
      if (cached) {
        setBoundary(cached);
        setBoundaryDone(name);
        return;
      }
      let result: Boundary | null = null;
      if (!communityMunicipality(name)) {
        try {
          const data = await loadMunicipalBoundaries();
          const match = selectCommunityBoundary(data, name, center);
          if (match) result = {
            paths: match.paths,
            label: match.parent ? `${match.name} parent neighbourhood · City of Edmonton` : 'City of Edmonton neighbourhood boundary',
            approximate: false,
          };
        } catch { /* Continue with other mapped polygon sources and geocoder extent. */ }
      }
      // Edmonton's dataset does not cover St. Albert. Prefer an actual mapped polygon.
      if (!result && !cancelled) {
        try {
          const query = new URLSearchParams({q:[normalize(name) === 'cherot' ? 'Chérot' : name, communityMunicipality(name) || 'Edmonton', 'Alberta', 'Canada'].join(', '),format:'geojson',polygon_geojson:'1',limit:'5'});
          const response = await withTimeout(fetch(`https://nominatim.openstreetmap.org/search?${query}`, {signal:controller.signal}), 6000);
          if (response.ok) {
            const data = await response.json();
            for (const feature of data.features || []) {
              const paths = toPaths(feature.geometry);
              const points = paths.flat(2);
              if (!boundaryCandidates(name).some(candidate => boundaryToken((feature.properties?.display_name || '').split(',')[0]) === boundaryToken(candidate)) || !points.length || !points.every(point=>distanceMeters(center, point)<10000)) continue;
              result = {paths, label:`${name} neighbourhood outline · © OpenStreetMap contributors · ODbL`, approximate:false};
              break;
            }
          }
        } catch { /* Fall back to the explicitly labelled Google area extent. */ }
      }
      if (!result && !cancelled) {
        try {
          const response = await withTimeout(
            new google.maps.Geocoder().geocode({
              address: [normalize(name) === "cherot" ? "Chérot" : name, communityMunicipality(name), "Alberta", "Canada"]
                .filter(Boolean)
                .join(", "),
              region: "CA",
              bounds: {
                north: center.lat + 0.08,
                south: center.lat - 0.08,
                east: center.lng + 0.12,
                west: center.lng - 0.12,
              },
            }),
          );
          const found = response.results.find(
            (item) =>
              boundaryCandidates(name).some(candidate => boundaryToken(item.formatted_address).includes(boundaryToken(candidate))) &&
              distanceMeters(center, {
                lat: item.geometry.location.lat(),
                lng: item.geometry.location.lng(),
              }) < 10000,
          );
          const viewport = found?.geometry.viewport;
          if (viewport) {
            const ne = viewport.getNorthEast(),
              sw = viewport.getSouthWest();
            const a = { lat: ne.lat(), lng: ne.lng() },
              b = { lat: sw.lat(), lng: sw.lng() };
            if (distanceMeters(a, b) < 12000) {
              result = {
                paths: [
                  [
                    [
                      b,
                      { lat: b.lat, lng: a.lng },
                      a,
                      { lat: a.lat, lng: b.lng },
                      b,
                    ],
                  ],
                ],
                label:
                  "Approximate area extent · Google Maps (not a surveyed boundary)",
                approximate: true,
              };
            }
          }
        } catch {
          /* Display the explicit unavailable state, never fabricate a boundary. */
        }
      }
      if (!cancelled) {
        if (result) boundaryCache.set(name, result);
        setBoundary(result);
        setBoundaryDone(name);
      }
    };
    void load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [isLoaded, name, center]);

  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;
    setLocations([]);
    setGeocoding(true);
    setSelection(null);
    const geocoder = new google.maps.Geocoder();
    const results: Located[] = [];
    let cursor = 0;
    const locate = async (item: Item): Promise<Located> => {
      const fields = item as Item & {
        lat?: unknown;
        lng?: unknown;
        latitude?: unknown;
        longitude?: unknown;
        city?: string;
      };
      const stored = validMapPoint(
        fields.lat ?? fields.latitude,
        fields.lng ?? fields.longitude,
      );
      if (
        stored &&
        distanceMeters(stored, center) >= 30 &&
        distanceMeters(stored, center) < 15000
      )
        return {
          ...item,
          ...stored,
          accuracy: "provided",
        };
      const fallback =
        stored && distanceMeters(stored, center) < 15000 ? stored : center;
      const address = String(item.address || "").trim();
      if (!address) return { ...item, ...fallback, accuracy: "approximate" };
      const query = [
        address,
        fields.city || communityMunicipality(name),
        "Alberta",
        "Canada",
      ]
        .filter(Boolean)
        .join(", ");
      const key = `radar-map-geocode-v4:${name}:${query.toLowerCase()}`;
      try {
        const cached =
          coordinateCache.get(key) ||
          JSON.parse(localStorage.getItem(key) || "null");
        if (
          cached &&
          validMapPoint(cached.lat, cached.lng) &&
          ["address", "approximate"].includes(cached.accuracy) &&
          Date.now() - Number(cached.cachedAt) <
            (cached.accuracy === "approximate"
              ? 15 * 60_000
              : 30 * 24 * 60 * 60_000) &&
          distanceMeters(center, cached) < 15000
        )
          return { ...item, ...cached };
      } catch {
        /* Storage is optional. */
      }
      try {
        const response = await withTimeout(
          geocoder.geocode({
            address: query,
            region: "CA",
            bounds: {
              north: center.lat + 0.08,
              south: center.lat - 0.08,
              east: center.lng + 0.12,
              west: center.lng - 0.12,
            },
            componentRestrictions: { country: "CA", administrativeArea: "AB" },
          }),
        );
        const candidates = response.results.filter(
          (result) =>
            distanceMeters(center, {
              lat: result.geometry.location.lat(),
              lng: result.geometry.location.lng(),
            }) < 15000,
        );
        const found =
          candidates.find(
            (result) =>
              !result.partial_match &&
              result.types.some((type) =>
                ["street_address", "premise", "subpremise"].includes(type),
              ),
          ) || candidates[0];
        if (found) {
          const location = found.geometry.location;
          const precise =
            !found.partial_match &&
            found.types.some((type) =>
              ["street_address", "premise", "subpremise"].includes(type),
            ) &&
            ["ROOFTOP", "RANGE_INTERPOLATED"].includes(
              String(found.geometry.location_type),
            );
          const position = {
            lat: location.lat(),
            lng: location.lng(),
            cachedAt: Date.now(),
            accuracy: (precise
              ? "address"
              : "approximate") as Located["accuracy"],
          };
          coordinateCache.set(key, position);
          try {
            localStorage.setItem(key, JSON.stringify(position));
          } catch {}
          return { ...item, ...position };
        }
      } catch {
        /* Construction addresses may not yet be present in Google's address index. */
      }
      return { ...item, ...fallback, accuracy: "approximate" };
    };
    const worker = async () => {
      while (cursor < items.length && !cancelled) {
        const item = items[cursor++];
        const result = await locate(item);
        if (!cancelled) {
          results.push(result);
          setLocations([...results]);
        }
      }
    };
    void Promise.all(
      Array.from({ length: Math.min(3, items.length) }, worker),
    ).finally(() => {
      if (!cancelled) setGeocoding(false);
    });
    return () => {
      cancelled = true;
    };
  }, [isLoaded, items, center, name]);

  useEffect(() => {
    if (!isLoaded || boundaryDone !== name) return;
    let cancelled = false;
    setPlaces([]);
    setFailedCategories([]);
    setLoadingPlaces(true);
    const load = async () => {
      try {
        try {
          const response = await withTimeout(
            fetch(
              `/api/community-amenities/${encodeURIComponent(community.id)}?radius=${Math.floor(radius)}`,
              { cache: "no-cache" },
            ),
            3000,
          );
          if (response.ok) {
            const saved = await response.json();
            const cached: Place[] = Array.isArray(saved.places)
              ? saved.places.flatMap((item: any) => {
                  const point = validMapPoint(item.lat, item.lng);
                  return point &&
                    CATEGORIES.some(
                      (category) => category.key === item.category,
                    )
                    ? [
                        {
                          id: item.id,
                          name: item.name,
                          address: item.address || "",
                          category: item.category,
                          ...point,
                          url: `https://www.google.com/maps/search/?api=1&query=${point.lat},${point.lng}`,
                        },
                      ]
                    : [];
                })
              : [];
            if (saved.lastUpdated && cached.length) {
              if (!cancelled) {
                setPlaces(cached);
                setAmenitySource({
                  name: "OpenStreetMap",
                  limit: 5000,
                  updated: saved.lastUpdated,
                  stale: saved.stale,
                });
              }
              return;
            }
          }
        } catch {
          /* Existing live Places search remains available if saved data cannot load. */
        }
        if (!cancelled) setAmenitySource({ name: "Google Places", limit: 20 });

        const { Place, SearchNearbyRankPreference } =
          (await google.maps.importLibrary(
            "places",
          )) as google.maps.PlacesLibrary;
        const results = await Promise.all(
          CATEGORIES.map(async (category) => {
            try {
              const response = await withTimeout(
                Place.searchNearby({
                  fields: [
                    "id",
                    "displayName",
                    "location",
                    "formattedAddress",
                    "googleMapsURI",
                  ],
                  locationRestriction: { center, radius },
                  includedPrimaryTypes: category.types,
                  maxResultCount: 20,
                  rankPreference: SearchNearbyRankPreference.DISTANCE,
                }),
              );
              return {
                category: category.key,
                failed: false,
                places: response.places.flatMap((place, index): Place[] =>
                  place.location
                    ? [
                        {
                          id: place.id || `${category.key}-${index}`,
                          name: place.displayName || category.label,
                          address: place.formattedAddress || "",
                          category: category.key,
                          url: place.googleMapsURI || undefined,
                          lat: place.location.lat(),
                          lng: place.location.lng(),
                        },
                      ]
                    : [],
                ),
              };
            } catch {
              return {
                category: category.key,
                failed: true,
                places: [] as Place[],
              };
            }
          }),
        );
        if (!cancelled) {
          const unique = new Map<string, Place>();
          for (const result of results)
            for (const place of result.places)
              if (!unique.has(place.id)) unique.set(place.id, place);
          setPlaces([...unique.values()]);
          setFailedCategories(
            results
              .filter((result) => result.failed)
              .map((result) => result.category),
          );
        }
      } catch {
        if (!cancelled)
          setFailedCategories(CATEGORIES.map((category) => category.key));
      } finally {
        if (!cancelled) setLoadingPlaces(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, boundaryDone, name, center, radius]);

  useEffect(() => {
    const position = google.maps.ControlPosition?.BOTTOM_RIGHT;
    if (
      !map ||
      amenitySource.name !== "OpenStreetMap" ||
      position === undefined ||
      !map.controls?.[position]
    )
      return;
    const controls = map.controls[position];
    const attribution = document.createElement("a");
    attribution.href = "https://www.openstreetmap.org/copyright";
    attribution.target = "_blank";
    attribution.rel = "noopener noreferrer";
    attribution.textContent = "© OpenStreetMap contributors";
    Object.assign(attribution.style, {
      background: "white",
      color: "#334155",
      fontSize: "11px",
      padding: "3px 6px",
      margin: "0 8px 4px",
      textDecoration: "underline",
    });
    controls.push(attribution);
    return () => {
      for (let index = controls.getLength() - 1; index >= 0; index--)
        if (controls.getAt(index) === attribution) controls.removeAt(index);
    };
  }, [map, amenitySource.name]);

  const fitCommunity = (includeNearby = false) => {
    if (!map) return;
    const bounds = new google.maps.LatLngBounds();
    const points = [
      ...(boundary?.paths.length ? boundary.paths.flat(2) : locations),
      ...(includeNearby
        ? [
            ...insidePlaces,
            ...CATEGORIES.flatMap((category) =>
              nearbyPlaces
                .filter((place) => place.category === category.key)
                .sort(
                  (a, b) =>
                    distanceMeters(center, a) - distanceMeters(center, b),
                )
                .slice(0, 20),
            ),
          ].filter(matchesAmenityFilter)
        : []),
    ];
    if (points.length) {
      points.forEach((point) => bounds.extend(point));
      map.fitBounds(bounds, { top: 36, right: 36, bottom: 36, left: 36 });
      const listener = google.maps.event.addListenerOnce(map, "idle", () => {
        if (!boundary?.paths.length && (map.getZoom() || 14) > 17)
          map.setZoom(17);
        listener.remove();
      });
    } else {
      map.setCenter(center);
      map.setZoom(14);
    }
  };
  useEffect(() => {
    if (map && !geocoding && boundaryDone === name && fitted.current !== name) {
      fitted.current = name;
      fitCommunity();
    }
  }, [map, geocoding, boundaryDone, name, locations, boundary]);

  if (loadError)
    return (
      <div
        role="alert"
        className="flex h-[clamp(220px,calc(100svh-26rem),440px)] items-center justify-center rounded-2xl bg-slate-50 p-8 text-sm text-slate-700"
      >
        Google Maps could not load. Please try again later.
      </div>
    );
  if (!isLoaded)
    return (
      <div
        role="status"
        className="flex h-[clamp(220px,calc(100svh-26rem),440px)] animate-pulse items-center justify-center rounded-2xl bg-slate-100 text-sm text-slate-600"
      >
        Loading community map…
      </div>
    );
  const approximate = locations.filter(
    (item) => item.accuracy === "approximate",
  ).length;
  const propertyIcon = {
    url: HOME_ICON,
    scaledSize: new google.maps.Size(34, 40),
    anchor: new google.maps.Point(17, 39),
  };
  return (
    <section
      aria-label={`${name} community map`}
      className={plain ? "h-full overflow-hidden bg-white dark:bg-slate-900" : "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900"}
    >
      {!plain && <header className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 px-3 py-3 dark:border-slate-700">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {name} · Neighbourhood map
          </h3>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            {locations.length} of {items.length} homes mapped
            {approximate
              ? ` · ${approximate} approximate locations`
              : ""} ·{" "}
            {hasOutline
              ? `${insidePlaces.length} inside outline · ${nearbyPlaces.length} nearby`
              : `${places.length} nearby places`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => fitCommunity()}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-600 dark:text-slate-200"
        >
          Reset map view
        </button>
        <button
          type="button"
          onClick={() => {
            setIncludeNearby(true);
            fitCommunity(true);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-600 dark:text-slate-200"
        >
          Fit nearby places
        </button>
      </header>}
      <div className={plain ? "relative h-[60svh] lg:h-full" : "relative h-[clamp(220px,calc(100svh-26rem),440px)]"}>
        <GoogleMap
          center={center}
          zoom={14}
          mapContainerStyle={{ width: "100%", height: "100%" }}
          options={{
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: true,
            clickableIcons: false,
            gestureHandling: "greedy",
            draggable: true,
            scrollwheel: true,
            styles: [
              {
                featureType: "poi",
                elementType: "labels",
                stylers: [{ visibility: "off" }],
              },
            ],
          }}
          onLoad={setMap}
          onUnmount={() => setMap(null)}
          onZoomChanged={() => {
            if (map) setZoom(map.getZoom() || 14);
          }}
        >
          {boundary?.paths.map((paths, index) => (
            <Polygon
              key={`${name}-${index}`}
              paths={paths}
              options={{
                clickable: false,
                fillColor: "#059669",
                fillOpacity: boundary.approximate ? 0.03 : 0.07,
                strokeColor: "#047857",
                strokeWeight: boundary.approximate ? 2 : 3,
                strokeOpacity: boundary.approximate ? 0.55 : 0.95,
              }}
            />
          ))}
          {groups.map((group) => (
            <Marker
              key={group.id}
              position={group}
              title={
                group.items.length > 1
                  ? `${group.items.length} homes at this shared map location · click to see all`
                  : `${group.items[0].address}${group.items[0].accuracy === "approximate" ? " · Approximate location" : ""}`
              }
              zIndex={1000}
              icon={
                group.items.length === 1
                  ? propertyIcon
                  : {
                      path: google.maps.SymbolPath.CIRCLE,
                      scale: 19,
                      fillColor: "#047857",
                      fillOpacity: 1,
                      strokeColor: "#fff",
                      strokeWeight: 3,
                    }
              }
              label={
                group.items.length > 1
                  ? {
                      text: String(group.items.length),
                      color: "#fff",
                      fontWeight: "700",
                      fontSize: "12px",
                    }
                  : undefined
              }
              onClick={() => {
                setGroupPage(0);
                setSelection({
                  type: group.items.length > 1 ? "group" : "property",
                  id: group.items.length > 1 ? group.id : group.items[0].id,
                });
              }}
            />
          ))}
          {displayPlaces
            .filter(matchesAmenityFilter)
            .map((place) => {
              const config = CATEGORIES.find(
                (category) => category.key === place.category,
              )!;
              return (
                <Marker
                  key={place.id}
                  position={place}
                  title={`${config.label} · ${place.name} · ${boundary && pointWithinMapBoundary(place, boundary.paths) ? insideLabel : "Nearby, outside outline"}`}
                  zIndex={400}
                  icon={{
                    url: amenityAppearance[config.key].pinUrl,
                    scaledSize: new google.maps.Size(28, 34),
                    anchor: new google.maps.Point(14, 33),
                  }}
                  onClick={() => setSelection({ type: "place", id: place.id })}
                />
              );
            })}
          {selectedGroup && (
            <InfoWindow
              position={selectedGroup}
              onCloseClick={() => setSelection(null)}
            >
              <div className="w-[270px] text-slate-900">
                <h4 className="text-sm font-bold">
                  {selectedGroup.items.length} homes at this map location
                </h4>
                <p className="mt-2 text-xs text-slate-600">
                  Shared pins are grouped to keep the map readable. Approximate
                  construction locations are not confirmed lot positions.
                </p>
                <ul className="mt-3 divide-y divide-slate-100">
                  {selectedGroup.items
                    .slice(groupPage * 5, groupPage * 5 + 5)
                    .map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() =>
                            setSelection({ type: "property", id: item.id })
                          }
                          className="w-full py-2 text-left text-xs"
                        >
                          <strong className="block text-emerald-800">
                            {item.address || "Address pending"}
                          </strong>
                          <span>
                            {money(
                              mode === "analytics"
                                ? (item as SalesItem).soldPrice
                                : (item as InventoryItem).listPrice,
                            )}{" "}
                            · {item.beds ?? "—"} beds ·{" "}
                            {item.accuracy === "approximate"
                              ? "Approximate location"
                              : "Shared map location"}
                          </span>
                        </button>
                      </li>
                    ))}
                </ul>
                {selectedGroup.items.length > 5 && (
                  <div className="mt-2 flex justify-between text-xs">
                    <button
                      type="button"
                      disabled={!groupPage}
                      onClick={() => setGroupPage((value) => value - 1)}
                    >
                      Previous
                    </button>
                    <span>
                      {groupPage + 1} /{" "}
                      {Math.ceil(selectedGroup.items.length / 5)}
                    </span>
                    <button
                      type="button"
                      disabled={
                        (groupPage + 1) * 5 >= selectedGroup.items.length
                      }
                      onClick={() => setGroupPage((value) => value + 1)}
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            </InfoWindow>
          )}
          {selectedProperty && (
            <InfoWindow
              position={selectedProperty}
              onCloseClick={() => setSelection(null)}
            >
              <div className="w-[260px] text-slate-900">
                <p className="text-xs font-semibold text-emerald-800">
                  {mode === "analytics" ? "Sold home" : "Property"} ·{" "}
                  {selectedProperty.accuracy === "approximate"
                    ? "Approximate location"
                    : selectedProperty.accuracy === "provided"
                      ? "Provided coordinates"
                      : "Address matched"}
                </p>
                <h4 className="mt-2 text-sm font-bold">
                  {selectedProperty.address || "Address pending"}
                </h4>
                <p className="mt-2 text-xs text-slate-600">
                  {selectedProperty.beds ?? "—"} beds ·{" "}
                  {selectedProperty.baths ?? "—"} baths ·{" "}
                  {selectedProperty.size
                    ? `${Number(selectedProperty.size).toLocaleString()} sq. ft.`
                    : "Area unavailable"}
                </p>
                <p className="mt-3 text-lg font-bold">
                  {money(
                    mode === "analytics"
                      ? (selectedProperty as SalesItem).soldPrice
                      : (selectedProperty as InventoryItem).listPrice,
                  )}
                </p>
                {selectedProperty.accuracy === "approximate" && (
                  <p className="mt-2 text-xs text-amber-800">
                    This address is not yet precisely mapped. The pin shows an
                    approximate area, not a confirmed future lot.
                  </p>
                )}
                {onPropertyLink && (mode === "inventory" ? (
                  <a
                    href={inventoryPropertyPath(selectedProperty.id)}
                    onClick={(event) => {
                      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                      event.preventDefault();
                      onPropertyLink(selectedProperty.id);
                    }}
                    className="mt-3 inline-block rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white"
                  >
                    View property details
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => onPropertyLink(selectedProperty.id)}
                    className="mt-3 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white"
                  >
                    View property details
                  </button>
                ))}
              </div>
            </InfoWindow>
          )}
          {selectedPlace && (
            <InfoWindow
              position={selectedPlace}
              onCloseClick={() => setSelection(null)}
            >
              <div className="w-[250px] text-slate-900">
                <p className="text-xs font-semibold text-slate-600">
                  {
                    CATEGORIES.find(
                      (category) => category.key === selectedPlace.category,
                    )?.label
                  }
                </p>
                <h4 className="mt-1 text-sm font-bold">{selectedPlace.name}</h4>
                <p className="mt-1 text-xs font-semibold text-emerald-800">
                  {boundary &&
                  pointWithinMapBoundary(selectedPlace, boundary.paths)
                    ? insideLabel
                    : "Nearby, outside outline"}
                </p>
                <p className="mt-2 text-xs text-slate-600">
                  {selectedPlace.address}
                </p>
                {selectedPlace.url && (
                  <a
                    className="mt-3 inline-block text-xs font-semibold text-emerald-800"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={selectedPlace.url}
                  >
                    View on Google Maps ↗
                  </a>
                )}
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
        {!amenityFilter && <aside className="absolute bottom-6 left-3 z-10 max-h-[calc(100%-3rem)] w-[250px] max-w-[calc(100%-1.5rem)] overflow-y-auto rounded-xl border border-slate-200 bg-white/95 p-3 text-slate-900 shadow-lg backdrop-blur dark:border-slate-600 dark:bg-slate-900/95 dark:text-white">
          <button
            type="button"
            aria-expanded={legendOpen}
            onClick={() => setLegendOpen((value) => !value)}
            className="flex w-full items-center justify-between text-sm font-bold"
          >
            Map legend & nearby places
            <span aria-hidden="true">{legendOpen ? "−" : "+"}</span>
          </button>
          <div className={legendOpen ? "mt-3" : "hidden"}>
            {hasOutline && (
              <div className="mb-3 rounded-lg bg-emerald-50 p-2 text-xs text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
                <p className="font-semibold">
                  {insideLabel}: {insidePlaces.length} places
                </p>
                <button
                  type="button"
                  aria-pressed={includeNearby}
                  onClick={() => {
                    setIncludeNearby((value) => !value);
                    setSelection(null);
                  }}
                  className="mt-2 w-full rounded-md border border-emerald-200 px-2 py-1.5 text-left font-semibold dark:border-emerald-800"
                >
                  {includeNearby
                    ? "Hide nearby places"
                    : "Include nearby places"}{" "}
                  · {nearbyPlaces.length}
                </button>
              </div>
            )}

            <div className="flex items-center gap-2 text-xs font-semibold">
              <img src={HOME_ICON} alt="" className="h-7 w-6" />
              Homes · numbered circles group nearby homes
            </div>
            <p className="mt-2 text-[11px] text-slate-600 dark:text-slate-300">
              {hasOutline
                ? "Mapped places inside the outline first; optional nearest 20 outside per category."
                : `Nearby places within ~${(radius / 1000).toFixed(1)} km.`}
            </p>
            <div className="mt-2 space-y-1">
              {CATEGORIES.map((category) => (
                <button
                  type="button"
                  key={category.key}
                  aria-pressed={shown.has(category.key)}
                  onClick={() => {
                    setShown((previous) => {
                      const next = new Set(previous);
                      if (next.has(category.key)) next.delete(category.key);
                      else next.add(category.key);
                      return next;
                    });
                    setSelection(null);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 ${shown.has(category.key) ? "" : "opacity-50"}`}
                >
                  <span className="flex items-center gap-2">
                    <img
                      src={amenityAppearance[category.key].pinUrl}
                      alt=""
                      className="h-7 w-6"
                    />
                    {category.label}
                  </span>
                  <span>
                    {loadingPlaces ? (
                      "…"
                    ) : failedCategories.includes(category.key) ? (
                      "Unavailable"
                    ) : (
                      <span className="text-right">
                        {hasOutline && (
                          <strong className="block text-emerald-800 dark:text-emerald-300">
                            {
                              insidePlaces.filter(
                                (place) => place.category === category.key,
                              ).length
                            }{" "}
                            inside
                          </strong>
                        )}
                        <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                          {
                            nearbyPlaces.filter(
                              (place) => place.category === category.key,
                            ).length
                          }{" "}
                          nearby
                        </span>
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </aside>}
        {(geocoding || boundaryDone !== name || loadingPlaces) && (
          <p
            role="status"
            className="absolute left-3 top-3 z-10 rounded-lg bg-white/95 px-3 py-2 text-xs font-medium text-slate-700 shadow"
          >
            {geocoding
              ? "Locating homes…"
              : boundaryDone !== name
                ? "Loading area outline…"
                : "Finding nearby places…"}
          </p>
        )}
      </div>
      {!plain && <footer className="space-y-1 border-t border-slate-200 px-4 py-3 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300">
        <p>
          <span className="mr-2 inline-block h-2 w-5 rounded bg-emerald-700" />
          {boundary?.label ||
            (boundaryDone === name
              ? "Area boundary unavailable"
              : "Loading community outline…")}
        </p>
        {hasOutline && insidePlaces.length === 0 && !loadingPlaces && (
          <p>
            No mapped amenities were found inside this outline.{" "}
            {includeNearby
              ? nearbyPlaces.length
                ? "Nearby places are shown; use Fit nearby places to bring them into view."
                : "No nearby matches were returned; coverage may be incomplete."
              : "Enable nearby places to see surrounding options."}
          </p>
        )}
        <p>
          Home icons mark properties; numbers represent grouped homes. Zoom in
          or select a group to inspect each address.{" "}
          {approximate > 0
            ? "Approximate locations are explicitly identified."
            : ""}
        </p>
        <p>
          {amenitySource.name === "OpenStreetMap" ? (
            <>
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                © OpenStreetMap contributors
              </a>{" "}
              · Saved places
              {amenitySource.updated
                ? ` · Updated ${new Date(amenitySource.updated).toLocaleDateString()}`
                : ""}
              {amenitySource.stale ? " · Refresh overdue" : ""}. Coverage may be
              incomplete.
            </>
          ) : (
            "Nearby places supplied by Google Places."
          )}
        </p>
        {failedCategories.length > 0 && (
          <p className="text-amber-800 dark:text-amber-300">
            Some nearby-place categories could not load. Results shown may be
            incomplete; try reopening the map.
          </p>
        )}
      </footer>}
    </section>
  );
}
