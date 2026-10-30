export type ModulePermissions = {
  inventoryAccess: boolean;
  analyticsAccess: boolean;
  quickPossessionAccess?: boolean;
  promotionalsAccess?: boolean;
  modelsAccess?: boolean;
  inventoryCommunities: string[];
  analyticsCommunities: string[];
};
export type InviteModule = "quickPossession" | "promotionals" | "models";
export function canAccessInviteModule(
  permissions: ModulePermissions | null | undefined,
  module: InviteModule,
): boolean {
  if (!permissions) return true;
  // Invitations issued before these module switches inherit their previous inventory access.
  return permissions[`${module}Access`] ?? permissions.inventoryAccess;
}
export function normalizeInvitePermissions(input: unknown) {
  const value = (
    input && typeof input === "object" ? input : {}
  ) as Partial<ModulePermissions>;
  const inventoryAccess = Boolean(value.inventoryAccess ?? true);
  const analyticsAccess = Boolean(value.analyticsAccess ?? false);
  const list = (items: unknown): string[] =>
    Array.isArray(items)
      ? [
          ...new Set(
            items.map((item) => String(item || "").trim()).filter(Boolean),
          ),
        ]
      : [];
  return {
    inventoryAccess,
    analyticsAccess,
    quickPossessionAccess: Boolean(
      value.quickPossessionAccess ?? inventoryAccess,
    ),
    promotionalsAccess: Boolean(value.promotionalsAccess ?? inventoryAccess),
    modelsAccess: Boolean(value.modelsAccess ?? inventoryAccess),
    inventoryCommunities: inventoryAccess
      ? list(value.inventoryCommunities)
      : [],
    analyticsCommunities: analyticsAccess
      ? list(value.analyticsCommunities)
      : [],
  };
}
