export type InventorySection = 'inventory' | 'analytics';

export const getInventorySectionFilters = (section?: InventorySection) => ({
  sectionFilter: section === 'inventory'
    ? 'AND p.is_our_inventory IS TRUE'
    : section === 'analytics'
      ? 'AND p.is_our_inventory IS NOT TRUE'
      : '',
  recencyFilter: section === 'analytics'
    ? ''
    : `AND (t.sold_date IS NULL
      OR t.sold_date >= CURRENT_DATE - INTERVAL '90 days')`,
});
