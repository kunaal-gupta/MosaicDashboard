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
type Photo = { url: string; credits: { displayName: string; uri?: string }[] };
export function CommunityPhotos({ community }: { community: Community }) {
  const { isLoaded, loadError } = useLoadScript({
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY,
    libraries: LIBRARIES,
  });
  const [state, setState] = useState<{
    name: string;
    photos: Photo[];
    done: boolean;
  }>({ name: "", photos: [], done: false });
  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;
    setState({ name: community.name, photos: [], done: false });
    void (async () => {
      let photos: Photo[] = [];
      try {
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
      if (!cancelled) setState({ name: community.name, photos, done: true });
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, community.name, community.lat, community.lng]);
  const current = state.name === community.name ? state.photos : [];
  return (
    <section aria-label="Community photos" className="my-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">Around {community.name}</h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Google Places
        </span>
      </div>
      {current.length ? (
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
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
              <figcaption className="px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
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
      ) : (
        <p className="rounded-xl border border-slate-200 px-4 py-5 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
          {!loadError && (!state.done || state.name !== community.name)
            ? "Finding community photos…"
            : "Community photos are not available from Google Places. Explore available home photos in the listings below."}
        </p>
      )}
    </section>
  );
}
