import { COMMUNITIES } from "../constants";
import {
  validMapPoint,
  distanceMeters,
  communityMunicipality,
} from "../backend/shared/communityMap";
type SearchItem = {
  id: string;
  address: string;
  communityId: string;
  communityName: string;
  lat?: unknown;
  lng?: unknown;
};
// Community-centre positions that need no network, so results can render at once
// while locateSearchItems refines them in the background.
export function placeSearchItems<T extends SearchItem>(items: T[]) {
  return items.flatMap((item) => {
    const community = COMMUNITIES.find((value) => value.id === item.communityId);
    if (!community) return [];
    const center = { lat: community.lat, lng: community.lng };
    const supplied = validMapPoint(item.lat, item.lng);
    const nearby = supplied && distanceMeters(supplied, center) < 15000;
    return [{
      ...item,
      ...(nearby ? supplied : center),
      accuracy: (nearby && distanceMeters(supplied, center) >= 30 ? "provided" : "approximate") as "provided" | "approximate",
    }];
  });
}
export async function locateSearchItems<T extends SearchItem>(
  items: T[],
  isCancelled: () => boolean,
): Promise<
  (T & {
    lat: number;
    lng: number;
    accuracy: "address" | "provided" | "approximate";
  })[]
> {
  const geocoder = new google.maps.Geocoder();
  let cursor = 0;
  const results: (T & {
    lat: number;
    lng: number;
    accuracy: "address" | "provided" | "approximate";
  })[] = [];
  const worker = async () => {
    while (cursor < items.length && !isCancelled()) {
      const item = items[cursor++];
      const community = COMMUNITIES.find(
        (value) => value.id === item.communityId,
      );
      if (!community) continue;
      const center = { lat: community.lat, lng: community.lng };
      const supplied = validMapPoint(item.lat, item.lng);
      if (
        supplied &&
        distanceMeters(supplied, center) >= 30 &&
        distanceMeters(supplied, center) < 15000
      ) {
        results.push({ ...item, ...supplied, accuracy: "provided" });
        continue;
      }
      const key = `radar-search-geocode-v4:${item.communityId}:${item.address.toLowerCase()}`;
      try {
        const cached = JSON.parse(localStorage.getItem(key) || "null");
        if (
          cached &&
          validMapPoint(cached.lat, cached.lng) &&
          ["address", "approximate"].includes(cached.accuracy) &&
          distanceMeters(center, cached) < 15000 &&
          Date.now() - Number(cached.at) <
            (cached.accuracy === "address" ? 30 * 86400000 : 15 * 60000)
        ) {
          results.push({ ...item, ...cached });
          continue;
        }
      } catch {}
      let point = {
        ...(supplied && distanceMeters(supplied, center) < 15000
          ? supplied
          : center),
        accuracy: "approximate" as "address" | "approximate",
      };
      try {
        const request = geocoder.geocode({
          address: [
            item.address,
            communityMunicipality(item.communityName),
            "Alberta",
            "Canada",
          ]
            .filter(Boolean)
            .join(", "),
          region: "CA",
          bounds: {
            north: center.lat + 0.08,
            south: center.lat - 0.08,
            east: center.lng + 0.12,
            west: center.lng - 0.12,
          },
          componentRestrictions: { country: "CA", administrativeArea: "AB" },
        });
        let timer: ReturnType<typeof setTimeout>;
        const timeout = new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error("Geocoding timed out")),
            10000,
          );
        });
        const response = await Promise.race([request, timeout]).finally(() =>
          clearTimeout(timer),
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
          const exact =
            !found.partial_match &&
            found.types.some((type) =>
              ["street_address", "premise", "subpremise"].includes(type),
            ) &&
            ["ROOFTOP", "RANGE_INTERPOLATED"].includes(
              String(found.geometry.location_type),
            );
          point = {
            lat: found.geometry.location.lat(),
            lng: found.geometry.location.lng(),
            accuracy: exact ? "address" : "approximate",
          };
          try {
            localStorage.setItem(
              key,
              JSON.stringify({ ...point, at: Date.now() }),
            );
          } catch {}
        }
      } catch {}
      results.push({ ...item, ...point });
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, items.length) }, worker));
  return results;
}
