export type InventorySection = 'inventory' | 'analytics';

const ANALYTICS_RECENCY_FILTER = `AND (t.sold_date IS NULL
      OR t.sold_date >= (
        SELECT CASE
          WHEN MAX(latest_analytics.sold_date) >= CURRENT_DATE - INTERVAL '90 days'
            THEN CURRENT_DATE - INTERVAL '90 days'
          WHEN MAX(latest_analytics.sold_date) IS NOT NULL
            THEN date_trunc('month', MAX(latest_analytics.sold_date)) - INTERVAL '2 months'
          ELSE CURRENT_DATE - INTERVAL '90 days'
        END
        FROM properties analytics_property
        JOIN LATERAL (
          SELECT analytics_transaction.sold_date
          FROM transactions analytics_transaction
          WHERE analytics_transaction.property_id = analytics_property.property_id
          ORDER BY analytics_transaction.updated_on DESC, analytics_transaction.transaction_id DESC
          LIMIT 1
        ) latest_analytics ON true
        WHERE analytics_property.is_hidden IS NOT TRUE
          AND analytics_property.is_our_inventory IS NOT TRUE
      ))`;

export const getInventorySectionFilters = (section?: InventorySection) => ({
  sectionFilter: section === 'inventory'
    ? 'AND p.is_our_inventory IS TRUE'
    : section === 'analytics'
      ? 'AND p.is_our_inventory IS NOT TRUE'
      : '',
  recencyFilter: section === 'analytics'
    ? ANALYTICS_RECENCY_FILTER
    : `AND (t.sold_date IS NULL
      OR t.sold_date >= CURRENT_DATE - INTERVAL '90 days')`,
});
