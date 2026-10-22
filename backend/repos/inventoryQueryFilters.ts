export type InventorySection = 'inventory' | 'analytics';

const ANALYTICS_RECENCY_FILTER = `AND (t.sold_date IS NULL
      OR t.sold_date >= (
        SELECT LEAST(
          CURRENT_DATE - INTERVAL '90 days',
          COALESCE(MIN(recent_month.sold_month), CURRENT_DATE - INTERVAL '90 days')
        )
        FROM (
          SELECT DISTINCT date_trunc('month', latest_analytics.sold_date) AS sold_month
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
            AND latest_analytics.sold_date IS NOT NULL
          ORDER BY sold_month DESC
          LIMIT 3
        ) recent_month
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
