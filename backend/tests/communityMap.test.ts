import test from "node:test";
import assert from "node:assert/strict";
import {
  validMapPoint,
  boundaryCandidates,
  communityMunicipality,
  groupMapLocations,
  distanceMeters,
  pointWithinMapBoundary,
} from "../shared/communityMap.js";
test("map locations reject missing or invalid coordinates", () => {
  for (const [lat, lng] of [
    [null, 5],
    ["", 5],
    [0, 0],
    [91, 12],
    [2, 181],
    ["bad", 2],
  ])
    assert.equal(validMapPoint(lat, lng), null);
  assert.deepEqual(validMapPoint("53.6", "-113.4"), { lat: 53.6, lng: -113.4 });
});
test("known subdivisions use parent boundaries and correct municipalities", () => {
  assert.deepEqual(boundaryCandidates("Starling South"), [
    "Starling South",
    "Starling",
  ]);
  assert.deepEqual(boundaryCandidates("Woodhaven"), ["Woodhaven", "Edgemont"]);
  assert.equal(communityMunicipality("Chérot"), "St. Albert");
  assert.equal(communityMunicipality("Cambrian"), "Sherwood Park");
  assert.deepEqual(boundaryCandidates("Keswick"), ["Keswick"]);
});
test("screen-space groups expose every listing without moving any source lot positions", () => {
  const points = [
    { id: "a", lat: 53.5, lng: -113.5 },
    { id: "b", lat: 53.5, lng: -113.5 },
    { id: "c", lat: 53.5002, lng: -113.5 },
    { id: "d", lat: 53.6, lng: -113.5 },
  ];
  const copy = JSON.stringify(points);
  const groups = groupMapLocations(points, 14);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].items.length, 3);
  assert.equal(groupMapLocations(points, 21).length, 3);
  assert.equal(JSON.stringify(points), copy);
  assert.deepEqual(groupMapLocations([...points].reverse(), 14), groups);
  assert.equal(groups.flatMap((group) => group.items).length, 4);
  assert(distanceMeters(points[0], points[3]) > 10000);
});

test("amenities are classified against polygon boundaries, holes and separate islands", () => {
  const ring = [
    { lat: 0, lng: 0 },
    { lat: 0, lng: 10 },
    { lat: 10, lng: 10 },
    { lat: 10, lng: 0 },
    { lat: 0, lng: 0 },
  ];
  const hole = [
    { lat: 4, lng: 4 },
    { lat: 4, lng: 6 },
    { lat: 6, lng: 6 },
    { lat: 6, lng: 4 },
    { lat: 4, lng: 4 },
  ];
  const island = ring.map((point) => ({
    lat: point.lat + 20,
    lng: point.lng + 20,
  }));
  const paths = [[ring, hole], [island]];
  assert.equal(pointWithinMapBoundary({ lat: 2, lng: 2 }, paths), true);
  assert.equal(pointWithinMapBoundary({ lat: 5, lng: 5 }, paths), false);
  assert.equal(pointWithinMapBoundary({ lat: 0, lng: 5 }, paths), true);
  assert.equal(pointWithinMapBoundary({ lat: 25, lng: 25 }, paths), true);
  assert.equal(pointWithinMapBoundary({ lat: 15, lng: 15 }, paths), false);
  assert.equal(pointWithinMapBoundary({ lat: 2, lng: 2 }, []), false);
});
