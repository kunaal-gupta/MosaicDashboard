import test from "node:test";
import assert from "node:assert/strict";
import {
  publicModel,
  fetchPublicModels,
  fetchPublicModelCount,
} from "../services/modelCatalogue.js";
test("public model catalogue includes prices, plans and every interior without exposing admin fields", () => {
  const model = publicModel({
    floor_plan_id: "id",
    model_type: "Fen",
    beds: 3,
    baths: "2.5",
    size: "1800.00",
    starting_price: "474900.00",
    tour_3d_url: "https://example.com/tour",
    floor_plan_url: "https://example.com/plan.pdf",
    internal_notes: "private",
    interiors: [
      {
        id: "a",
        name: "Modern",
        photo_paths: ["/uploads/floor-plans/modern.jpg"],
      },
      {
        id: "b",
        name: "Classic",
        photo_paths: ["/uploads/floor-plans/classic.jpg"],
      },
    ],
  });
  assert.equal(model.startingPrice, 474900);
  assert.equal(model.baths, 2.5);
  assert.equal(model.media.galleries.length, 2);
  assert.equal(model.media.tourUrl, "https://example.com/tour");
  assert.equal(model.media.floorPlanUrl, "https://example.com/plan.pdf");
  assert.ok(!JSON.stringify(model).includes("internal_notes"));
});

test("model specifications include numeric fees and preserve false boolean values", () => {
  const model = publicModel({
    floor_plan_id: "augusta",
    model_type: "Augusta",
    beds: 4,
    baths: "3.0",
    size: "2318.00",
    starting_price: "689800.00",
    flooring: "Carpet, Vinyl Plank, Ceramic tile",
    condo_fees: "0.00",
    garage_type: "Double Attached",
    property_class: "Single Family",
    building_type: "Detached Single Family",
    property_style: "2 Storey",
    den_level: "Main",
    side_entry: true,
    landscaped: false,
    zero_lot_line: false,
    basement: "Full",
  });
  assert.equal(model.condoFees, 0);
  assert.equal(model.sideEntry, true);
  assert.equal(model.landscaped, false);
  assert.equal(model.zeroLotLine, false);
  assert.equal(model.propertyClass, "Single Family");
  assert.equal(model.denLevel, "Main");
  assert.equal(model.garage, "Double Attached");
  assert.equal(model.startingPrice, 689800);
  assert.equal(model.size, 2318);
  const missing = publicModel({ floor_plan_id: "empty", model_type: "Empty" });
  assert.equal(missing.condoFees, null);
  assert.equal(missing.sideEntry, null);
  assert.equal(missing.landscaped, null);
  assert.equal(missing.zeroLotLine, null);
});

test("model catalogue reads the complete specification and media from floor_plans", async () => {
  let sql = "";
  const row = {
    floor_plan_id: "db-model",
    model_type: "Database Model",
    beds: 5,
    baths: "3.5",
    size: "2600",
    condo_fees: "125.00",
    property_class: "Single Family",
    den_level: "Main",
    side_entry: false,
    landscaped: true,
    zero_lot_line: false,
    floor_plan_url: "https://example.com/model.pdf",
    tour_3d_url: "https://example.com/model-tour",
  };
  const db = {
    query: async (query: string) => {
      if (query.includes("public.floor_plans")) {
        sql = query;
        return { rows: [row] };
      }
      return { rows: [] };
    },
  } as unknown as Parameters<typeof fetchPublicModels>[0];
  const [model] = await fetchPublicModels(db);
  assert.match(sql, /FROM public.floor_plans/);
  for (const column of [
    "condo_fees",
    "property_class",
    "den_level",
    "side_entry",
    "landscaped",
    "zero_lot_line",
    "floor_plan_url",
    "tour_3d_url",
  ])
    assert(sql.includes(column));
  assert.equal(model.id, "db-model");
  assert.equal(model.beds, 5);
  assert.equal(model.condoFees, 125);
  assert.equal(model.landscaped, true);
  assert.equal(model.sideEntry, false);
  assert.equal(model.media.floorPlanUrl, row.floor_plan_url);
  assert.equal(model.media.tourUrl, row.tour_3d_url);
});

test("model navigation count reads only the floor-plan count without loading media", async () => {
  let sql = "";
  const db = {
    query: async (query: string) => {
      sql = query;
      return { rows: [{ count: 134 }] };
    },
  } as unknown as Parameters<typeof fetchPublicModelCount>[0];
  assert.equal(await fetchPublicModelCount(db), 134);
  assert.match(sql, /COUNT\(\*\)/);
  assert.match(sql, /public.floor_plans/);
  assert(!sql.includes("photo_paths"));
});

test("model builder groups use exact normalized model matches from all recorded properties", async () => {
  const db = {
    query: async (sql: string) => ({
      rows: sql.includes("public.floor_plans")
        ? [
            { floor_plan_id: "r", model_type: "Bergen" },
            { floor_plan_id: "h", model_type: "HPH Plan" },
            { floor_plan_id: "u", model_type: "Unassigned" },
          ]
        : [
            { model: "  BERGEN ", property_builder: "Rohit Homes" },
            { model: "Bergen", property_builder: "Rohit Homes" },
            { model: "HPH Plan", property_builder: "Happy Planet Homes" },
            { model: "Bergen Two", property_builder: "Happy Planet Homes" },
          ],
    }),
  } as unknown as Parameters<typeof fetchPublicModels>[0];
  const models = await fetchPublicModels(db);
  assert.deepEqual(models[0].builders, ["Rohit Homes"]);
  assert.deepEqual(models[1].builders, ["Happy Planet Homes"]);
  assert.deepEqual(models[2].builders, []);
});

test("interior filter names include interiors without uploaded photos", () => {
  const model = publicModel({
    floor_plan_id: "r",
    model_type: "Bergen",
    interiors: [
      { id: "a", name: "Modern", photo_paths: [] },
      { id: "b", name: "Classic", photo_paths: [] },
    ],
  });
  assert.deepEqual(model.interiorNames, ["Modern", "Classic"]);
  assert.equal(model.media.galleries.length, 0);
});
