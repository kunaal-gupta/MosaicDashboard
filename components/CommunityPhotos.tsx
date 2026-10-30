import React, { useEffect, useState } from "react";
import { useLoadScript } from "@react-google-maps/api";
import type { Community } from "../types";
import {
  communityMunicipality,
  distanceMeters,
} from "../backend/shared/communityMap";
const LIBRARIES: ("marker" | "places")[] = ["marker", "places"];
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
type CommonsPage = {
  title?: string;
  imageinfo?: {
    thumburl?: string;
    descriptionurl?: string;
    mime?: string;
    extmetadata?: Record<string, { value?: string }>;
  }[];
};
type Photo = {
  url: string;
  caption?: string;
  credits: { displayName: string; uri?: string }[];
};
export function CommunityPhotos({ community }: { community: Community }) {
  const { isLoaded } = useLoadScript({
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY,
    libraries: LIBRARIES,
  });
  const [state, setState] = useState<{
    name: string;
    photos: Photo[];
    done: boolean;
    source?: string;
  }>({ name: "", photos: [], done: false });
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    setState({ name: community.name, photos: [], done: false });
    void (async () => {
      let photos: Photo[] = [];
      let source = "Wikimedia Commons";
      // Commons provides geotagged, openly licensed photographs with author and licence metadata.
      const timeout = window.setTimeout(() => controller.abort(), 5000);
      try {
        const query = new URLSearchParams({
          action: "query",
          format: "json",
          origin: "*",
          generator: "geosearch",
          ggscoord: `${community.lat}|${community.lng}`,
          ggsradius: "1500",
          ggsnamespace: "6",
          ggslimit: "12",
          prop: "imageinfo",
          iiprop: "url|extmetadata|mime",
          iiurlwidth: "960",
        });
        const response = await fetch(
          `https://commons.wikimedia.org/w/api.php?${query}`,
          { signal: controller.signal },
        );
        if (response.ok) {
          const result = await response.json();
          const plain = (value: string) =>
            new DOMParser()
              .parseFromString(value, "text/html")
              .body.textContent?.trim() || "";
          photos = Object.values(result.query?.pages || {})
            .flatMap((page: CommonsPage) => {
              const info = page.imageinfo?.[0];
              const meta = info?.extmetadata;
              const licence = plain(meta?.LicenseShortName?.value || "");
              if (
                !info?.thumburl ||
                !meta?.Artist?.value ||
                !/^image\/(jpeg|png|webp)$/i.test(info.mime || "image/jpeg") ||
                !/CC[ -]BY|CC0|public domain/i.test(licence)
              )
                return [];
              if (!/^https:\/\/upload\.wikimedia\.org\//.test(info.thumburl))
                return [];
              return [
                {
                  url: info.thumburl,
                  caption: `Near ${community.name} · ${plain(page.title || "")
                    .replace(/^File:/, "")
                    .replace(/_/g, " ")}`,
                  credits: [
                    {
                      displayName: plain(meta.Artist.value),
                      uri: info.descriptionurl,
                    },
                    {
                      displayName: licence,
                      uri: meta.LicenseUrl?.value || info.descriptionurl,
                    },
                  ],
                },
              ];
            })
            .slice(0, 4);
        }
      } catch {
        /* No suitable Commons coverage is normal for newer communities. */
      } finally {
        window.clearTimeout(timeout);
      }
      if (!photos.length && isLoaded && !cancelled)
        try {
          source = "Google Places";
          const { Place } = (await google.maps.importLibrary(
            "places",
          )) as google.maps.PlacesLibrary;
          const response = await Place.searchByText({
            textQuery: `${community.name} neighbourhood ${communityMunicipality(community.name) || "Edmonton"} Alberta Canada`,
            fields: ["displayName", "location", "photos"],
            maxResultCount: 3,
            locationBias: { lat: community.lat, lng: community.lng },
          });
          const place = response.places?.find(
            (p) =>
              normalize(p.displayName || "").includes(
                normalize(community.name),
              ) &&
              p.location &&
              distanceMeters(
                { lat: community.lat, lng: community.lng },
                { lat: p.location.lat(), lng: p.location.lng() },
              ) < 8000,
          );
          photos = (place?.photos || []).slice(0, 4).map((photo) => ({
            url: photo.getURI({ maxWidth: 960, maxHeight: 600 }),
            credits: photo.authorAttributions.map((a) => ({
              displayName: a.displayName,
              uri: a.uri,
            })),
          }));
        } catch {
          /* Optional photos must not block listings or maps. */
        }
      if (!cancelled)
        setState({ name: community.name, photos, done: true, source });
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [isLoaded, community.name, community.lat, community.lng]);
  const current = state.name === community.name ? state.photos : [];
  if (!current.length) return null;
  return (
    <section aria-label="Community photos" className="my-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">Around {community.name}</h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {state.source}
        </span>
      </div>
      {
        <div
          className={`grid gap-3 ${current.length === 1 ? "grid-cols-1" : current.length === 2 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4"}`}
        >
          {current.map((photo, i) => (
            <figure
              key={photo.url}
              className="overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800"
            >
              <img
                src={photo.url}
                alt={`${community.name} neighbourhood · photo ${i + 1}`}
                className={`w-full object-cover ${current.length === 1 ? "h-64 sm:h-72" : "aspect-[16/10]"}`}
                loading="lazy"
                onError={() =>
                  setState((previous) => ({
                    ...previous,
                    photos: previous.photos.filter((p) => p.url !== photo.url),
                  }))
                }
              />
              <figcaption className="px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
                {photo.caption && (
                  <span className="mb-1 block">{photo.caption}</span>
                )}
                {photo.credits.map((credit, index) => (
                  <React.Fragment key={index}>
                    {index > 0 ? " · " : ""}
                    {credit.uri && /^https:\/\//.test(credit.uri) ? (
                      <a
                        href={credit.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline"
                      >
                        {credit.displayName}
                      </a>
                    ) : (
                      credit.displayName
                    )}
                  </React.Fragment>
                ))}
              </figcaption>
            </figure>
          ))}
        </div>
      }
    </section>
  );
}
