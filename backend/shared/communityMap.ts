export type MapPoint = { lat: number; lng: number };
export function validMapPoint(lat: unknown, lng: unknown): MapPoint | null {
  if (lat == null || lng == null || lat === "" || lng === "") return null;
  const a = Number(lat),
    b = Number(lng);
  return Number.isFinite(a) &&
    Number.isFinite(b) &&
    Math.abs(a) <= 85 &&
    Math.abs(b) <= 180 &&
    (a !== 0 || b !== 0)
    ? { lat: a, lng: b }
    : null;
}
export const boundaryCandidates = (name: string) => {
  const key = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  const aliases: Record<string, string[]> = {
    "starling south": ["Starling"],
    woodhaven: ["Edgemont"],
    chapelle: ["Chappelle"],
    "kinglet gardens": ["Kinglet"],
    kinglet: ["Kinglet Gardens"],
    "glenridding ravine": ["Glenridding Ravines"],
    "river edge": ["River's Edge", "Rivers Edge"],
    upland: ["The Uplands", "Uplands"],
    "hawks ridge": ["Hawks Ridge"],
  };
  return [name, ...(aliases[key] || [])];
};
export const communityMunicipality = (name: string) => {
  const key = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  return [
    "cherot",
    "erin ridge",
    "nouveau",
    "jensen lakes",
    "riverside",
  ].includes(key)
    ? "St. Albert"
    : ["cambrian", "hearthstone (strathcona)", "hillshire"].includes(key)
      ? "Sherwood Park"
      : "";
};
export function distanceMeters(a: MapPoint, b: MapPoint) {
  const rad = Math.PI / 180;
  const dlat = (b.lat - a.lat) * rad,
    dlng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dlat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dlng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}
/** Groups within a screen-space radius, rather than moving homes to invented lot coordinates. */
export function groupMapLocations<T extends MapPoint & { id: string }>(
  items: T[],
  zoom: number,
  radius = 36,
) {
  const scale = 256 * 2 ** zoom;
  const project = (p: MapPoint) => {
    const sin = Math.sin((p.lat * Math.PI) / 180);
    return {
      x: ((p.lng + 180) / 360) * scale,
      y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
    };
  };
  const groups: {
    id: string;
    lat: number;
    lng: number;
    items: T[];
    x: number;
    y: number;
  }[] = [];
  const cells = new Map<string, typeof groups>();
  for (const item of [...items].sort((a, b) => a.id.localeCompare(b.id))) {
    const { x, y } = project(item),
      cx = Math.floor(x / radius),
      cy = Math.floor(y / radius);
    let found: (typeof groups)[number] | undefined;
    for (let dx = -1; dx <= 1 && !found; dx++)
      for (let dy = -1; dy <= 1 && !found; dy++)
        found = cells
          .get(`${cx + dx}:${cy + dy}`)
          ?.find((group) => Math.hypot(group.x - x, group.y - y) < radius);
    if (found) {
      found.items.push(item);
    } else {
      const group = {
        id: item.id,
        lat: item.lat,
        lng: item.lng,
        items: [item],
        x,
        y,
      };
      groups.push(group);
      const key = `${cx}:${cy}`;
      cells.set(key, [...(cells.get(key) || []), group]);
    }
  }
  return groups.map(({ x: _x, y: _y, ...group }) => group);
}

/** Point-in-polygon with holes, separate polygon islands, and edge inclusion. */
export function pointWithinMapBoundary(
  point: MapPoint,
  polygons: MapPoint[][][],
): boolean {
  const ringContains = (ring: MapPoint[]) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[j],
        b = ring[i];
      const cross =
        (point.lng - a.lng) * (b.lat - a.lat) -
        (point.lat - a.lat) * (b.lng - a.lng);
      if (
        Math.abs(cross) < 1e-10 &&
        point.lat >= Math.min(a.lat, b.lat) - 1e-10 &&
        point.lat <= Math.max(a.lat, b.lat) + 1e-10 &&
        point.lng >= Math.min(a.lng, b.lng) - 1e-10 &&
        point.lng <= Math.max(a.lng, b.lng) + 1e-10
      )
        return true;
      if (
        a.lat > point.lat !== b.lat > point.lat &&
        point.lng <
          ((b.lng - a.lng) * (point.lat - a.lat)) / (b.lat - a.lat) + a.lng
      )
        inside = !inside;
    }
    return inside;
  };
  return polygons.some(
    (polygon) =>
      polygon.length > 0 &&
      ringContains(polygon[0]) &&
      !polygon.slice(1).some(ringContains),
  );
}
