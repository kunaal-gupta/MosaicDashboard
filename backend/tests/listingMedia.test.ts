import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  readdir,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import {
  resolveListingMedia,
  fetchListingMedia,
  resolveModelMedia,
  ListingThumbnails,
} from "../services/listingMedia.js";

test("listing galleries match normalized model names, preserve interior order and omit unsafe paths", () => {
  const rows = [
    {
      model_type: "Florence",
      photo_paths: [
        "/uploads/floor-plans/model.jpg",
        "/uploads/floor-plans/model.jpg",
        "https://untrusted.example/image.jpg",
      ],
      interiors: [
        {
          id: "modern",
          name: "Modern",
          photo_paths: [
            "/uploads/floor-plans/one.jpg",
            "/uploads/floor-plans/two.png",
          ],
        },
        { id: "classic", name: "Classic", photo_paths: [] },
      ],
      tour_3d_url: "https://my.matterport.com/show/?m=example",
      floor_plan_url: "/uploads/model-defaults/plan.pdf",
    },
  ];
  const result = resolveListingMedia(rows, " FLÓRENCE ", " modern ");
  assert.equal(result.galleries.length, 1);
  assert.equal(result.galleries[0].title, "Modern");
  assert.deepEqual(result.galleries[0].photos, [
    "/uploads/floor-plans/one.jpg",
    "/uploads/floor-plans/two.png",
  ]);
  assert.equal(resolveModelMedia(rows, "Florence").galleries.length, 2);
  assert.deepEqual(resolveListingMedia(rows, "Florence").galleries, []);
  assert.deepEqual(
    resolveListingMedia(rows, "Florence", "Unknown").galleries,
    [],
  );
  assert.deepEqual(
    resolveListingMedia(rows, "Wrong model", "Modern").galleries,
    [],
  );
  assert.equal(result.floorPlanUrl, "/uploads/model-defaults/plan.pdf");
  assert.match(result.tourUrl!, /^https:/);
});
test("unknown or ambiguous models do not receive unrelated photos or unsafe links", () => {
  assert.deepEqual(resolveListingMedia([], "Unknown").galleries, []);
  assert.deepEqual(
    resolveListingMedia([{ model_type: "Fen" }, { model_type: " FEN " }], "Fen")
      .galleries,
    [],
  );
  const result = resolveListingMedia(
    [
      {
        model_type: "Fen",
        tour_3d_url: "javascript:alert(1)",
        floor_plan_url: "https://user:secret@example.com/plan",
      },
    ],
    "Fen",
  );
  assert.equal(result.tourUrl, undefined);
  assert.equal(result.floorPlanUrl, undefined);
});
test("thumbnails are resized WebP derivatives, cached once, and never alter originals", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "radar-thumbnail-test-"));
  try {
    const original = path.join(root, "photo.jpg");
    await sharp({
      create: { width: 2400, height: 1600, channels: 3, background: "#bcd3d0" },
    })
      .jpeg()
      .toFile(original);
    const digest = (bytes: Buffer) =>
      createHash("sha256").update(bytes).digest("hex");
    const before = digest(await readFile(original));
    const store = new ListingThumbnails(root);
    const [first, second] = await Promise.all([
      store.get("/uploads/floor-plans/photo.jpg", 480),
      store.get("/uploads/floor-plans/photo.jpg", 480),
    ]);
    assert.equal(first, second);
    const metadata = await sharp(first).metadata();
    assert.equal(metadata.format, "webp");
    assert.equal(metadata.width, 480);
    assert.equal(metadata.height, 320);
    assert.equal(digest(await readFile(original)), before);
    assert.equal(
      (await readdir(path.join(root, ".thumbnails"))).filter((name) =>
        name.endsWith(".webp"),
      ).length,
      1,
    );
    await assert.rejects(store.get("/uploads/floor-plans/../../.env", 480));
    await assert.rejects(store.get("/uploads/floor-plans/photo.jpg", 9000));
    if (process.platform !== "win32") {
      await symlink(original, path.join(root, "link.jpg"));
      await assert.rejects(store.get("/uploads/floor-plans/link.jpg", 480));
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("properties never receive other interiors or unassigned model photos", () => {
  const rows = [
    {
      model_type: "Fen",
      photo_paths: ["/uploads/floor-plans/model.jpg"],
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
    },
  ];
  assert.deepEqual(
    resolveListingMedia(rows, "fen", "CLASSIC").galleries.flatMap(
      (group) => group.photos,
    ),
    ["/uploads/floor-plans/classic.jpg"],
  );
  assert.deepEqual(resolveListingMedia(rows, "fen", "").galleries, []);
  rows[0].interiors.push({
    id: "c",
    name: " modern ",
    photo_paths: ["/uploads/floor-plans/ambiguous.jpg"],
  });
  assert.deepEqual(resolveListingMedia(rows, "fen", "Modern").galleries, []);
  rows[0].interiors[2].photo_paths = [];
  assert.deepEqual(resolveListingMedia(rows, "fen", "Modern").galleries, []);
});

test("property photos match the model first, then only its interior, including 50-photo packages", () => {
  const makeModel = (model: string) => ({
    model_type: model,
    photo_paths: [`/uploads/floor-plans/${model}-model.jpg`],
    interiors: ["Modern", "Classic"].map((name) => ({
      id: `${model}-${name}`,
      name,
      photo_paths: Array.from(
        { length: 50 },
        (_, index) => `/uploads/floor-plans/${model}-${name}-${index}.jpg`,
      ),
    })),
  });
  const rows = [makeModel("Fen"), makeModel("Birch")];
  for (const [modelIndex, model] of ["Fen", "Birch"].entries()) {
    for (const [interiorIndex, interior] of ["Modern", "Classic"].entries()) {
      const result = resolveListingMedia(
        rows,
        ` ${model.toUpperCase()} `,
        ` ${interior.toLowerCase()} `,
      );
      assert.deepEqual(
        result.galleries.flatMap((group) => group.photos),
        rows[modelIndex].interiors[interiorIndex].photo_paths,
      );
      assert.equal(result.galleries.length, 1);
      assert.equal(result.galleries[0].kind, "interior");
    }
  }
  for (const [model, interior] of [
    ["Fen", "Unknown"],
    ["Unknown", "Modern"],
    ["Fen", ""],
    ["", "Modern"],
  ]) {
    assert.deepEqual(resolveListingMedia(rows, model, interior).galleries, []);
  }
  assert.deepEqual(
    resolveListingMedia([...rows, makeModel(" fen ")], "Fen", "Modern")
      .galleries,
    [],
  );
});

test("Happy Planet Homes uses model photos including imported gallery groups without requiring an interior", () => {
  const rows = [
    {
      model_type: "Aspen",
      photo_paths: ["/uploads/floor-plans/model.jpg"],
      interiors: [
        {
          id: "modern",
          name: "Modern",
          photo_paths: ["/uploads/floor-plans/interior.jpg"],
        },
      ],
    },
  ];
  for (const interior of ["", "Modern", "Unknown"]) {
    const result = resolveListingMedia(
      rows,
      " ASPEN ",
      interior,
      " Happy Planet Homes ",
    );
    assert.deepEqual(
      result.galleries.flatMap((group) => group.photos),
      ["/uploads/floor-plans/model.jpg", "/uploads/floor-plans/interior.jpg"],
    );
  }
  assert.deepEqual(
    resolveListingMedia(rows, "Wrong", "", "Happy Planet Homes").galleries,
    [],
  );
  assert.deepEqual(
    resolveListingMedia([...rows, ...rows], "Aspen", "", "Happy Planet Homes")
      .galleries,
    [],
  );
  assert.deepEqual(
    resolveListingMedia(
      [{ ...rows[0], photo_paths: [] }],
      "Aspen",
      "",
      "Happy Planet Homes",
    ).galleries.flatMap((group) => group.photos),
    ["/uploads/floor-plans/interior.jpg"],
  );
  assert.deepEqual(
    resolveListingMedia(rows, "Aspen", "", "Rohit").galleries,
    [],
  );
  assert.deepEqual(
    resolveListingMedia(rows, "Aspen", "Modern", "Rohit").galleries.flatMap(
      (group) => group.photos,
    ),
    ["/uploads/floor-plans/interior.jpg"],
  );
});

test("cold thumbnail batches keep image processing bounded and populate reusable caches", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "radar-thumbnail-batch-"));
  try {
    const bytes = await sharp({
      create: { width: 2400, height: 1600, channels: 3, background: "#bcd3d0" },
    })
      .jpeg()
      .toBuffer();
    await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        writeFile(path.join(root, `photo-${i}.jpg`), bytes),
      ),
    );
    const store = new ListingThumbnails(root);
    let peak = 0;
    const timer = setInterval(() => {
      const count = sharp.counters();
      // Queue and process counters can overlap briefly during a libvips hand-off.
      peak = Math.max(peak, count.process);
    }, 1);
    let files: string[];
    try {
      files = await Promise.all(
        Array.from({ length: 6 }, (_, i) =>
          store.get(`/uploads/floor-plans/photo-${i}.jpg`, 960),
        ),
      );
    } finally {
      clearInterval(timer);
    }
    assert(peak <= 2, `Expected at most two processing image jobs, saw ${peak}`);
    assert.equal(files.length, 6);
    const cached = await store.get("/uploads/floor-plans/photo-0.jpg", 960);
    assert.equal(cached, files[0]);
    assert.equal((await sharp(cached).metadata()).width, 960);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});


test('listing photo lookup loads only the matched model using its primary key',async()=>{
  const calls:{sql:string;params?:unknown[]}[]=[];
  const db={query:async(sql:string,params?:unknown[])=>{calls.push({sql,params});return {rows:params?[{model_type:'Fen',interiors:[{id:'modern',name:'Modern',photo_paths:['/uploads/floor-plans/modern.jpg']}]}]:[{floor_plan_id:'fen-id',model_type:'Fen'},{floor_plan_id:'birch-id',model_type:'Birch'}]};}} as unknown as Parameters<typeof fetchListingMedia>[0];
  const result=await fetchListingMedia(db,' FÉN ','modern','Rohit');assert.equal(calls.length,2);assert(!calls[0].sql.includes('interiors'));assert.match(calls[1].sql,/WHERE floor_plan_id=\$1/);assert.deepEqual(calls[1].params,['fen-id']);assert.deepEqual(result.galleries[0].photos,['/uploads/floor-plans/modern.jpg']);
});
