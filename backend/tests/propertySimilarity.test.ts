import test from "node:test";
import assert from "node:assert/strict";
import {
  scorePropertySimilarity,
  rankSimilarProperties,
  type SimilarityProperty,
} from "../services/propertySimilarity.js";
const home: SimilarityProperty = {
  id: "home",
  community: "Keswick",
  buildingType: "Detached Single Family",
  propertyClass: "Single Family",
  propertyStyle: "2 Storey",
  listPrice: 500000,
  beds: 3,
  baths: 2.5,
  size: 1500,
  garageType: "Single Attached",
  propertyBuilder: "Rohit Homes",
};
const score = (changes: Partial<SimilarityProperty>) =>
  scorePropertySimilarity(home, { ...home, id: "candidate", ...changes }).score;
test("similarity follows the requested seven weights, with exact matches scoring 100", () => {
  assert.equal(score({}), 100);
  assert.equal(score({ community: "Unknown other location" }), 80);
  assert.equal(
    score({
      buildingType: "Apartment",
      propertyClass: "Condo",
      propertyStyle: "Bungalow",
    }),
    80,
  );
  assert.equal(score({ listPrice: 700000 }), 80);
  assert.equal(score({ beds: 6, baths: 4.5 }), 85);
  assert.equal(score({ size: 2100 }), 90);
  assert.equal(score({ propertyBuilder: "Different Builder" }), 95);
  const none = { ...home, garageType: "No garage" };
  assert.equal(
    scorePropertySimilarity(none, {
      ...none,
      id: "other",
      garageType: "Triple Detached",
    }).score,
    90,
  );
});
test("nearby communities, price/area variation, fractional baths and garage aliases receive reasonable partial credit", () => {
  assert.equal(score({ community: "Arbours of Keswick" }), 100);
  assert(
    score({ community: "Glenridding Heights" }) >
      score({ community: "Erin Ridge" }),
  );
  assert(score({ listPrice: 520000 }) > score({ listPrice: 600000 }));
  assert(score({ size: 1550 }) > score({ size: 1800 }));
  assert(score({ baths: 3 }) > score({ baths: 4 }));
  assert.equal(score({ garageType: "1 car attached" }), 100);
  assert.equal(score({ propertyBuilder: "Rohit Communities" }), 100);
});
test("missing target details are excluded; missing candidate details are neutral rather than mismatches", () => {
  assert.equal(
    scorePropertySimilarity({ id: "t", beds: 3 }, { id: "c", beds: 3 }).score,
    100,
  );
  assert.equal(scorePropertySimilarity({ id: "t" }, { id: "c" }).score, 50);
  const sparse = scorePropertySimilarity(home, {
    id: "c",
    propertyBuilder: "Rohit Homes",
  });
  assert.equal(sparse.score, 53);
  assert.equal(sparse.coverage, 0.05);
  assert.equal(score({ garageType: null }), 95);
  assert(score({ listPrice: 520000 }) > sparse.score);
  assert.equal(scorePropertySimilarity(home, { id: "c" }).score, 50);
});
test("ranking excludes current home, is deterministic, and caps the result at nine", () => {
  const candidates = Array.from({ length: 12 }, (_, i) => ({
    ...home,
    id: `c${String(i).padStart(2, "0")}`,
    listPrice: 500000 + i * 1000,
  }));
  const ranked = rankSimilarProperties(home, [home, ...candidates]);
  assert.equal(ranked.length, 9);
  assert.equal(ranked[0].id, "c00");
  assert(!ranked.some((p) => p.id === home.id));
  assert(ranked.every((p, i) => i === 0 || p.score <= ranked[i - 1].score));
});

test("exact matches rank above near matches even when their display scores round to the same integer", () => {
  const ranked = rankSimilarProperties(home, [
    { ...home, id: "a", listPrice: 500001 },
    { ...home, id: "z" },
  ]);
  assert.equal(ranked[0].id, "z");
  assert.equal(ranked[0].score, ranked[1].score);
});
