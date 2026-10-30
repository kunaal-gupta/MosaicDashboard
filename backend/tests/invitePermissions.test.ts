import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeInvitePermissions,
  canAccessInviteModule,
} from "../shared/invitePermissions.js";
test("legacy invitation modules inherit inventory access without overriding explicit switches", () => {
  for (const inventoryAccess of [true, false]) {
    const old = normalizeInvitePermissions({ inventoryAccess });
    for (const module of [
      "quickPossession",
      "promotionals",
      "models",
    ] as const) {
      assert.equal(canAccessInviteModule(old, module), inventoryAccess);
      assert.equal(
        canAccessInviteModule(
          {
            inventoryAccess,
            analyticsAccess: false,
            inventoryCommunities: [],
            analyticsCommunities: [],
          },
          module,
        ),
        inventoryAccess,
      );
    }
  }
  assert.equal(canAccessInviteModule(null, "models"), true);
  const p = normalizeInvitePermissions({
    inventoryAccess: true,
    quickPossessionAccess: false,
    promotionalsAccess: false,
    modelsAccess: false,
  });
  assert.equal(canAccessInviteModule(p, "models"), false);
  assert.equal(p.quickPossessionAccess, false);
  assert.equal(p.promotionalsAccess, false);
});
test("category-only invitations and community scope normalization survive serialization", () => {
  const p = normalizeInvitePermissions({
    inventoryAccess: false,
    analyticsAccess: false,
    quickPossessionAccess: true,
    promotionalsAccess: true,
    modelsAccess: true,
  });
  assert.equal(p.inventoryAccess, false);
  assert.equal(p.modelsAccess, true);
  assert.equal(p.quickPossessionAccess, true);
  assert.equal(p.promotionalsAccess, true);
  assert.deepEqual(
    normalizeInvitePermissions(JSON.parse(JSON.stringify(p))),
    p,
  );
  assert.deepEqual(
    normalizeInvitePermissions({
      inventoryAccess: true,
      inventoryCommunities: [" Keswick ", "Keswick", ""],
    }).inventoryCommunities,
    ["Keswick"],
  );
});
