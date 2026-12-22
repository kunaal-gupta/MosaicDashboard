import React from "react";
import { Bath, BedDouble, Heart, Ruler } from "lucide-react";
import type { InventoryItem, SalesItem } from "../types";
import { ListingGallery } from "./ListingGallery";
import {
  formatPropertyStatusLabel,
  propertyStatusBadgeClass,
} from "./utils/propertyStatusStyles";
const price = (value: unknown) =>
  Number(value) > 0
    ? Number(value).toLocaleString("en-CA", {
        style: "currency",
        currency: "CAD",
        maximumFractionDigits: 0,
      })
    : "Ask for details";
export function MapSearchPropertyTile({
  item,
  community,
  analytics,
  onOpen,
  onFavorite,
  isFavorite,
  extra,
}: {
  item: InventoryItem | SalesItem;
  community: string;
  analytics?: boolean;
  onOpen: () => void;
  onFavorite: () => void;
  isFavorite: boolean;
  extra?: React.ReactNode;
}) {
  return (
    <article
      aria-label={`Property ${item.address}`}
      onClick={onOpen}
      className={`${analytics ? "grid grid-cols-1 gap-2" : "grid grid-cols-[160px_minmax(0,1fr)] sm:grid-cols-[176px_minmax(0,1fr)] gap-3"} cursor-pointer rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-900`}
    >
      <div className="min-w-0">
        {!analytics && (
          <ListingGallery
            compact
            inset
            builderName={item.propertyBuilder}
            model={item.model}
            interior={item.interiors}
            address={item.address}
            onPhotoClick={onOpen}
          />
        )}
        <div
          className={`${analytics ? "" : "mt-2"} flex items-center justify-between gap-1`}
        >
          <span
            className={propertyStatusBadgeClass(
              item.status,
              "px-2 py-1 text-[10px]",
            )}
          >
            {formatPropertyStatusLabel(item.status)}
          </span>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onFavorite();
            }}
            aria-label={`${isFavorite ? "Remove" : "Add"} ${item.address} ${isFavorite ? "from" : "to"} favorites`}
            className="rounded-full p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950"
          >
            <Heart className={`h-4 w-4 ${isFavorite ? "fill-current" : ""}`} />
          </button>
        </div>
      </div>
      <div className="min-w-0">
        <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
          {community}
        </p>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onOpen();
          }}
          className="mt-1 line-clamp-2 text-left text-sm font-bold leading-5 text-slate-900 hover:text-emerald-700 dark:text-white"
        >
          {item.address}
        </button>
        <p className="mt-1 truncate text-[11px] text-slate-600 dark:text-slate-300">
          {[item.buildingType || item.model, item.propertyClass]
            .filter(Boolean)
            .join(" · ") || "Home details"}
        </p>
        <p className="mt-1.5 text-base font-bold leading-5 text-slate-900 dark:text-white">
          {price(analytics ? (item as SalesItem).soldPrice : item.listPrice)}
        </p>
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1">
            <BedDouble aria-hidden="true" className="h-3 w-3" />
            {item.beds ?? "—"}
          </span>
          <span className="inline-flex items-center gap-1">
            <Bath aria-hidden="true" className="h-3 w-3" />
            {item.baths ?? "—"}
          </span>
          <span className="inline-flex items-center gap-1">
            <Ruler aria-hidden="true" className="h-3 w-3" />
            {item.size ? Number(item.size).toLocaleString() : "—"} sq. ft.
          </span>
        </div>
        {extra && <div className="mt-1.5">{extra}</div>}
      </div>
    </article>
  );
}
