import { COMMUNITY_LOCATIONS } from "../shared/communityLocations.js";
import { resolveCommunityName } from "./communityMatcher.js";
export interface SimilarityProperty {
  id: string;
  community?: string | null;
  propertyBuilder?: string | null;
  propertyClass?: string | null;
  buildingType?: string | null;
  propertyStyle?: string | null;
  listPrice?: number | string | null;
  beds?: number | string | null;
  baths?: number | string | null;
  size?: number | string | null;
  garageType?: string | null;
}
const normalize = (value: unknown) =>
  String(value ?? "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const known = (value: unknown) =>
  !["", "unknown", "unknown community", "n a", "not specified"].includes(
    normalize(value),
  );
const number = (value: unknown, positive = false): number | null => {
  if (value == null || value === "" || !Number.isFinite(Number(value)))
    return null;
  const n = Number(value);
  return positive ? (n > 0 ? n : null) : n >= 0 ? n : null;
};
const bounded = (value: number) => Math.max(0, Math.min(1, value));
const locations = new Map(
  COMMUNITY_LOCATIONS.map((c) => [normalize(c.name), c]),
);
function location(a: string, b: string): number {
  const an = normalize(resolveCommunityName(a)),
    bn = normalize(resolveCommunityName(b));
  if (an === bn) return 1;
  const x = locations.get(an),
    y = locations.get(bn);
  if (!x || !y) return 0;
  const radians = (v: number) => (v * Math.PI) / 180;
  const h =
    Math.sin(radians(y.lat - x.lat) / 2) ** 2 +
    Math.cos(radians(x.lat)) *
      Math.cos(radians(y.lat)) *
      Math.sin(radians(y.lng - x.lng) / 2) ** 2;
  const km = 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
  return 0.9 * Math.exp(-km / 10);
}
function category(value: string): string {
  const n = normalize(value);
  if (/semi|duplex/.test(n)) return "duplex";
  if (/town|row house/.test(n)) return "townhouse";
  if (/apartment|condo apartment/.test(n)) return "apartment";
  if (/detached/.test(n)) return "detached";
  if (/bungalow/.test(n)) return "bungalow";
  if (/^(2|two) (storey|story)/.test(n)) return "2 storey";
  if (/^(3|three) (storey|story)/.test(n)) return "3 storey";
  if (["condo", "condominium"].includes(n)) return "condo";
  return n;
}
function text(a: string, b: string): number {
  const x = category(a),
    y = category(b);
  if (x === y) return 1;
  const aa = new Set(x.split(" ")),
    bb = new Set(y.split(" "));
  const common = [...aa].filter((v) => bb.has(v)).length;
  return (0.6 * common) / new Set([...aa, ...bb]).size;
}
function garage(value: string) {
  const n = normalize(value);
  const capacity = /none|no garage/.test(n)
    ? 0
    : /single/.test(n)
      ? 1
      : /double/.test(n)
        ? 2
        : /triple/.test(n)
          ? 3
          : /quad/.test(n)
            ? 4
            : Number(n.match(/\b(\d) (?:car|stall)/)?.[1] ?? NaN);
  const type = /none|no garage/.test(n)
    ? "none"
    : /detached/.test(n)
      ? "detached"
      : /attached/.test(n)
        ? "attached"
        : null;
  return { capacity: Number.isFinite(capacity) ? capacity : null, type };
}
const builder = (value: string) => {
  const n = normalize(value);
  return n.includes("rohit")
    ? "rohit"
    : n.includes("happy planet") || n === "hph"
      ? "hph"
      : n;
};
export function scorePropertySimilarity(
  target: SimilarityProperty,
  candidate: SimilarityProperty,
): { score: number; coverage: number; rawScore: number } {
  let earned = 0,
    total = 0,
    observed = 0;
  const add = (
    weight: number,
    targetKnown: boolean,
    candidateKnown: boolean,
    value: () => number,
  ) => {
    if (!targetKnown) return;
    total += weight;
    if (candidateKnown) {
      earned += weight * bounded(value());
      observed += weight;
    } else earned += weight * 0.5;
  };
  const numeric = (
    key: "listPrice" | "size" | "beds" | "baths",
    weight: number,
    scale: number,
    relative: boolean,
  ) => {
    const a = number(target[key], relative),
      b = number(candidate[key], relative);
    add(
      weight,
      a != null,
      b != null,
      () => 1 - Math.abs(a! - b!) / (relative ? a! * scale : scale),
    );
  };
  add(20, known(target.community), known(candidate.community), () =>
    location(target.community!, candidate.community!),
  );
  // Redistribute within type/style and beds/baths when the viewed home omits a subfield.
  const typeFields = [
    ["buildingType", 10],
    ["propertyStyle", 7],
    ["propertyClass", 3],
  ] as const;
  const typeWeight = typeFields.reduce(
    (sum, [key, w]) => sum + (known(target[key]) ? w : 0),
    0,
  );
  for (const [key, w] of typeFields)
    add(
      typeWeight ? (w / typeWeight) * 20 : 0,
      known(target[key]),
      known(candidate[key]),
      () => text(target[key]!, candidate[key]!),
    );
  numeric("listPrice", 20, 0.4, true);
  const bedWeight =
    (number(target.beds) != null ? 8 : 0) +
    (number(target.baths) != null ? 7 : 0);
  numeric("beds", bedWeight ? (8 / bedWeight) * 15 : 0, 2.5, false);
  numeric("baths", bedWeight ? (7 / bedWeight) * 15 : 0, 2, false);
  numeric("size", 10, 0.4, true);
  const ga = known(target.garageType) ? garage(target.garageType!) : null,
    gb = known(candidate.garageType) ? garage(candidate.garageType!) : null;
  if (ga && (ga.capacity != null || ga.type)) {
    const w = (ga.capacity != null ? 6 : 0) + (ga.type ? 4 : 0);
    add(
      (6 / w) * 10,
      ga.capacity != null,
      gb?.capacity != null,
      () => 1 - Math.abs(ga.capacity! - gb!.capacity!) / 2,
    );
    add((4 / w) * 10, Boolean(ga.type), Boolean(gb?.type), () =>
      ga.type === gb!.type
        ? 1
        : ga.type === "none" || gb!.type === "none"
          ? 0
          : 0.35,
    );
  } else
    add(10, known(target.garageType), known(candidate.garageType), () =>
      text(target.garageType!, candidate.garageType!),
    );
  add(5, known(target.propertyBuilder), known(candidate.propertyBuilder), () =>
    builder(target.propertyBuilder!) === builder(candidate.propertyBuilder!)
      ? 1
      : 0,
  );
  return {
    score: total ? Math.round((earned / total) * 100) : 50,
    coverage: total ? observed / total : 0,
    rawScore: total ? (earned / total) * 100 : 50,
  };
}
export function rankSimilarProperties<T extends SimilarityProperty>(
  target: T,
  candidates: T[],
  limit = 9,
) {
  return candidates
    .filter((p) => p.id !== target.id)
    .map((property) => ({
      ...property,
      ...scorePropertySimilarity(target, property),
    }))
    .sort(
      (a, b) =>
        b.rawScore - a.rawScore ||
        b.coverage - a.coverage ||
        a.id.localeCompare(b.id),
    )
    .slice(0, limit)
    .map(({ rawScore, ...match }) => match);
}
