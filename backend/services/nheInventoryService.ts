import { isQuickPossession } from '../shared/possession.js';
export { isQuickPossession } from '../shared/possession.js';

type NheInventoryRow = Record<string, unknown> & {
  property_id?: unknown;
  possession?: unknown;
  list_price?: unknown;
  current_list_price?: unknown;
  current_status?: unknown;
  previous_list_price?: unknown;
};

export const NHE_INVENTORY_QUERY = `
  SELECT
    inventory.*,
    latest_tx.list_price AS current_list_price,
    latest_tx.status AS current_status,
    COALESCE(NULLIF(TRIM(visible_property.possession), ''), NULLIF(TRIM(visible_property.possession_buildbase), '')) AS possession,
    previous_price.list_price AS previous_list_price
  FROM buildbase_inventory_export inventory
  JOIN properties visible_property
    ON visible_property.property_id = inventory.property_id
  JOIN LATERAL (
    SELECT tx.transaction_id, tx.list_price, tx.status
    FROM transactions tx
    WHERE tx.property_id = inventory.property_id
    ORDER BY tx.updated_on DESC, tx.transaction_id DESC
    LIMIT 1
  ) latest_tx ON true
  LEFT JOIN LATERAL (
    SELECT tx.list_price
    FROM transactions tx
    WHERE tx.property_id = inventory.property_id
      AND tx.list_price IS NOT NULL
      AND tx.transaction_id <> latest_tx.transaction_id
    ORDER BY tx.updated_on ASC, tx.transaction_id ASC
    LIMIT 1
  ) previous_price ON true
  WHERE LOWER(TRIM(latest_tx.status)) IN ('active', 'pending')
    AND visible_property.is_hidden IS NOT TRUE
`;
const toPositiveNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;

  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

export const filterNheInventory = (
  rows: NheInventoryRow[]
) => rows.flatMap((row) => {
  const status = String(row.current_status ?? '').trim().toLowerCase();
  if (status !== 'active' && status !== 'pending') return [];

  const listPrice = toPositiveNumber(row.current_list_price);
  const previousListPrice = toPositiveNumber(row.previous_list_price);
  const promotionPriceDelta = listPrice !== null && previousListPrice !== null
    ? listPrice - previousListPrice
    : null;
  const isPromotion = promotionPriceDelta !== null && promotionPriceDelta < 0;
  const isQuickPossessionUnit = isQuickPossession(row.possession);

  const {
    previous_list_price: _previousListPrice,
    current_list_price: _currentListPrice,
    current_status: _currentStatus,
    ...inventory
  } = row;

  return [{
    ...inventory,
    list_price: listPrice,
    status: row.current_status,
    promotion_price_delta: isPromotion ? promotionPriceDelta : null,
    isPromotional: isPromotion,
    isQuickPossesion: isQuickPossessionUnit
  }];
});
