import React, { useEffect, useMemo, useState } from "react";
import { Marker, InfoWindow } from "@react-google-maps/api";
import {
  groupMapLocations,
  type MapPoint,
} from "../backend/shared/communityMap";
export const homePinDataUrl = (color = "#047857") =>
  `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="34" height="40" viewBox="0 0 34 40"><path d="M17 39 7 29A16 16 0 1 1 27 29Z" fill="${color}" stroke="white" stroke-width="2"/><path d="m9 15 8-7 8 7M11 14v12h12V14M15 26v-7h4v7" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`)}`;
type Pin = MapPoint & {
  id: string;
  communityId: string;
  address: string;
  accuracy?: string;
  listPrice?: number;
  soldPrice?: number;
};
export function GroupedSearchPins<T extends Pin>({
  items,
  zoom,
  analytics,
  onSelect,
  onPreview,
  onLeave,
}: {
  items: T[];
  zoom: number;
  analytics?: boolean;
  onSelect: (item: T) => void;
  onPreview: (id: string | null) => void;
  onLeave: () => void;
}) {
  const groups = useMemo(
    () => groupMapLocations(items, zoom, 42),
    [items, zoom],
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const group = groups.find((item) => item.id === selected);
  useEffect(()=>setPage(0),[selected,group?.items.length]);
  const color = analytics ? "#be185d" : "#047857";
  return (
    <>
      {groups.map((group) => (
        <Marker
          key={group.id}
          position={group}
          optimized
          title={
            group.items.length > 1
              ? `${group.items.length} homes at this map location`
              : `${group.items[0].address}${group.items[0].accuracy === "approximate" ? " · Approximate location" : ""}`
          }
          icon={
            group.items.length > 1
              ? {
                  path: google.maps.SymbolPath.CIRCLE,
                  scale: 19,
                  fillColor: color,
                  fillOpacity: 1,
                  strokeColor: "#fff",
                  strokeWeight: 3,
                }
              : {
                  url: homePinDataUrl(color),
                  scaledSize: new google.maps.Size(34, 40),
                  anchor: new google.maps.Point(17, 39),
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
          onMouseOver={() => {
            if (group.items.length === 1) onPreview(group.items[0].id);
          }}
          onMouseOut={onLeave}
          onClick={() => {
            if (group.items.length > 1) {
              onPreview(null);
              setSelected(group.id);
              setPage(0);
            } else onSelect(group.items[0]);
          }}
        />
      ))}
      {group && (
        <InfoWindow position={group} onCloseClick={() => setSelected(null)}>
          <div className="w-[270px] text-slate-900">
            <h4 className="text-sm font-bold">
              {group.items.length} homes at this map location
            </h4>
            <p className="mt-2 text-xs text-slate-600">
              Pins nearby or sharing an approximate location are grouped. Zoom
              in or select a home.
            </p>
            <ul className="mt-2 divide-y divide-slate-100">
              {group.items.slice(page * 5, page * 5 + 5).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(null);
                      onSelect(item);
                    }}
                    className="w-full py-2 text-left text-xs"
                  >
                    <strong className="block">{item.address}</strong>
                    <span>
                      {(analytics
                        ? item.soldPrice
                        : item.listPrice
                      )?.toLocaleString("en-CA", {
                        style: "currency",
                        currency: "CAD",
                        maximumFractionDigits: 0,
                      }) || "Ask for details"}
                      {item.accuracy === "approximate"
                        ? " · Approximate location"
                        : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {group.items.length > 5 && (
              <div className="mt-2 flex justify-between text-xs">
                <button
                  disabled={page === 0}
                  onClick={() => setPage((value) => value - 1)}
                >
                  Previous
                </button>
                <span>
                  {page + 1} / {Math.ceil(group.items.length / 5)}
                </span>
                <button
                  disabled={(page + 1) * 5 >= group.items.length}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}
