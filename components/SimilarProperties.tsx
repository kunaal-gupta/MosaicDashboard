import { inventoryPropertyPath } from './utils/inventoryPropertyPath';
import RohitLogo from "../assets/Rohit-Logo.png";
import HappyPlanetLogo from "../assets/HappyPlanetLogo.jpg";
import {
  formatPropertyStatusLabel,
  propertyStatusBadgeClass,
} from "./utils/propertyStatusStyles";
import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bath,
  BedDouble,
  CarFront,
  Home,
  Pause,
  Play,
  Ruler,
} from "lucide-react";
import { preloadPhotos } from "./utils/photoPreload";
import { GalleryImage, listingThumbnail } from "./ListingGallery";
import { CarouselLoader } from "./CarouselLoader";
import { useListingGallery } from "./api/useListingGallery";
import type { SimilarListing } from "../backend/services/similarProperties";
type Match = SimilarListing & { score: number; coverage: number };
const numeric = (value: unknown) =>
  value == null || value === "" || !Number.isFinite(Number(value))
    ? null
    : Number(value);
function SimilarTile({ item, visible }: { item: Match; visible: boolean }) {
  const { data, loading } = useListingGallery(
    item.model,
    item.interiors,
    item.propertyBuilder,
  );
  const photo = data?.galleries.find((group) => group.photos.length)?.photos[0];
  const price = numeric(item.listPrice);
  const builder = item.propertyBuilder?.trim().toLowerCase() || "";
  const builderLogo = builder.includes("rohit")
    ? RohitLogo
    : builder.includes("happy planet") || builder === "hph"
      ? HappyPlanetLogo
      : null;
  useEffect(
    () => (photo ? preloadPhotos([listingThumbnail(photo, 480)]) : undefined),
    [photo],
  );
  return (
    <a
      href={inventoryPropertyPath(item.id)}
      tabIndex={visible ? 0 : -1}
      className="group block h-full overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:border-emerald-400 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500 dark:border-slate-700 dark:bg-slate-900"
      aria-label={`View ${item.address}${item.community ? `, ${item.community}` : ""}`}
    >
      <div className="relative h-36 overflow-hidden bg-slate-100 dark:bg-slate-800 sm:h-40">
        {photo ? (
          <GalleryImage
            src={photo}
            width={480}
            eager={visible}
            showLoader={visible}
            alt={`${item.address} property`}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : loading ? (
          <CarouselLoader compact />
        ) : (
          <div className="flex h-full items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-300">
            <Home className="h-7 w-7" />
            Photo coming soon
          </div>
        )}
        <span
          className={propertyStatusBadgeClass(
            item.status,
            "absolute left-2 top-2 z-20 px-2.5 py-1 text-[10px]",
          )}
        >
          {formatPropertyStatusLabel(item.status)}
        </span>
        {builderLogo && (
          <span className="absolute right-2 top-2 z-20 flex h-9 w-9 items-center justify-center rounded-md bg-white/95 p-1 shadow-sm">
            <img
              src={builderLogo}
              alt={item.propertyBuilder || "Builder logo"}
              className="max-h-full max-w-full object-contain"
            />
          </span>
        )}
        {item.interiors?.trim() && (
          <span
            className="absolute bottom-2 left-2 z-20 max-w-[calc(100%-1rem)] truncate rounded-md bg-slate-950/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm"
            title={item.interiors}
          >
            {item.interiors}
          </span>
        )}
      </div>
      <div className="p-4">
        <p className="text-lg font-bold tracking-tight text-slate-950 dark:text-white">
          {price && price > 0
            ? new Intl.NumberFormat("en-CA", {
                style: "currency",
                currency: "CAD",
                maximumFractionDigits: 0,
              }).format(price)
            : "Price on request"}
        </p>
        <h3 className="mt-1 truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
          {item.address}
        </h3>
        <p className="mt-1 truncate text-xs text-slate-600 dark:text-slate-300">
          {item.community || "Community not specified"}
        </p>
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2 text-xs font-medium text-slate-700 dark:text-slate-200">
          <span className="inline-flex items-center gap-1">
            <BedDouble className="h-3.5 w-3.5" />
            {numeric(item.beds) ?? "—"} beds
          </span>
          <span className="inline-flex items-center gap-1">
            <Bath className="h-3.5 w-3.5" />
            {numeric(item.baths) ?? "—"} baths
          </span>
          <span className="inline-flex items-center gap-1">
            <Ruler className="h-3.5 w-3.5" />
            {numeric(item.size)?.toLocaleString("en-CA") ?? "—"} sq. ft.
          </span>
        </div>
        <p className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-2.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
          <CarFront className="h-4 w-4 shrink-0" />
          <span className="truncate">
            {item.garageType || "Garage not specified"}
          </span>
        </p>
      </div>
    </a>
  );
}
export function SimilarProperties({ propertyId }: { propertyId: string }) {
  const [matches, setMatches] = useState<Match[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [revision, setRevision] = useState(0);
  const [visible, setVisible] = useState(3),
    [index, setIndex] = useState(0),
    [playing, setPlaying] = useState(true),
    [hovered, setHovered] = useState(false),
    [focused, setFocused] = useState(false),
    [inView, setInView] = useState(false),
    [hidden, setHidden] = useState(false),
    [reduced, setReduced] = useState(false);
  const region = useRef<HTMLElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setMatches([]);
    setIndex(0);
    fetch(`/api/inventory/${encodeURIComponent(propertyId)}/similar`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok)
          throw new Error("Similar properties are temporarily unavailable.");
        const data = await res.json();
        if (!Array.isArray(data.matches))
          throw new Error("Similar properties are temporarily unavailable.");
        return data.matches as Match[];
      })
      .then((data) => {
        if (!controller.signal.aborted) setMatches(data);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [propertyId, revision]);
  useEffect(() => {
    const resize = () => {
      setVisible(
        window.innerWidth >= 1024 ? 3 : window.innerWidth >= 640 ? 2 : 1,
      );
      setIndex(0);
    };
    resize();
    window.addEventListener("resize", resize);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => {
      setReduced(motion.matches);
      setPlaying(!motion.matches);
    };
    change();
    motion.addEventListener("change", change);
    const visibility = () => setHidden(document.hidden);
    visibility();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("resize", resize);
      motion.removeEventListener("change", change);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  useEffect(() => {
    if (!region.current || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver((entries) =>
      setInView(entries.some((entry) => entry.isIntersecting)),
    );
    observer.observe(region.current);
    return () => observer.disconnect();
  }, []);
  const max = Math.max(0, matches.length - visible),
    moving = playing && !hovered && !focused && inView && !hidden && max > 0;
  const move = (direction: number) =>
    setIndex((current) =>
      direction > 0
        ? current >= max
          ? 0
          : current + 1
        : current <= 0
          ? max
          : current - 1,
    );
  useEffect(() => {
    if (!moving) return;
    const timer = window.setInterval(
      () => setIndex((current) => (current >= max ? 0 : current + 1)),
      5000,
    );
    return () => window.clearInterval(timer);
  }, [moving, max]);
  const control =
    "inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:border-emerald-500 hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200";
  return (
    <section
      ref={region}
      aria-label="Similar Properties"
      aria-roledescription="carousel"
      className="mt-8 border-t border-slate-200 py-7 dark:border-slate-800"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node))
          setFocused(false);
      }}
    >
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            More homes to explore
          </p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-950 dark:text-white">
            Similar Properties
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Closest active matches by location, home details and price.
          </p>
        </div>
        {!loading && !error && matches.length > 0 && (
          <div className="flex items-center gap-2">
            <span
              className="mr-1 text-xs tabular-nums text-slate-500 dark:text-slate-300"
              aria-live={moving ? "off" : "polite"}
            >
              {index + 1}–{Math.min(index + visible, matches.length)} of{" "}
              {matches.length}
            </span>
            <button
              type="button"
              aria-label={
                playing ? "Pause similar properties" : "Play similar properties"
              }
              aria-pressed={playing}
              onClick={() => {
                if (!playing) setFocused(false);
                setPlaying((value) => !value);
              }}
              className={control}
              disabled={!max}
            >
              {playing ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => move(-1)}
              disabled={!max}
              aria-label="Previous similar properties"
              className={control}
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => move(1)}
              disabled={!max}
              aria-label="Next similar properties"
              className={control}
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </header>
      {loading ? (
        <div
          role="status"
          aria-label="Loading similar properties"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {[0, 1, 2].map((n) => (
            <div
              key={n}
              className={`h-72 rounded-2xl bg-slate-100 motion-safe:animate-pulse dark:bg-slate-800 ${n === 1 ? "hidden sm:block" : n === 2 ? "hidden lg:block" : ""}`}
            />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-slate-200 p-4 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
          <p role="status">{error}</p>
          <button
            type="button"
            onClick={() => setRevision((value) => value + 1)}
            className="mt-2 font-semibold text-emerald-700 dark:text-emerald-300"
          >
            Retry similar properties
          </button>
        </div>
      ) : !matches.length ? (
        <p className="rounded-xl border border-dashed border-slate-200 p-5 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
          No other active listings are available right now.
        </p>
      ) : (
        <div className="overflow-hidden p-1 -m-1">
          <div
            className={`grid grid-flow-col gap-4 ${reduced ? "" : "transition-transform duration-500 ease-out"}`}
            style={{
              gridAutoColumns: `calc((100% - ${visible - 1}rem) / ${visible})`,
              transform: `translateX(calc(-${(index * 100) / visible}% - ${index / visible}rem))`,
            }}
          >
            {matches.map((item, position) => (
              <div
                key={item.id}
                aria-hidden={position < index || position >= index + visible}
                inert={position < index || position >= index + visible}
              >
                <SimilarTile
                  item={item}
                  visible={position >= index && position < index + visible}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
