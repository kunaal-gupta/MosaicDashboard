const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

type NheInventoryRow = Record<string, unknown> & {
  possession?: unknown;
  list_price?: unknown;
  previous_list_price?: unknown;
};

export const NHE_INVENTORY_QUERY = `
  SELECT
    inventory.*,
    previous_price.list_price AS previous_list_price
  FROM buildbase_inventory_export inventory
  LEFT JOIN LATERAL (
    SELECT tx.list_price
    FROM transactions tx
    WHERE tx.property_id = inventory.property_id
      AND tx.list_price IS NOT NULL
      AND tx.transaction_id <> (
        SELECT latest.transaction_id
        FROM transactions latest
        WHERE latest.property_id = inventory.property_id
        ORDER BY latest.updated_on DESC, latest.transaction_id DESC
        LIMIT 1
      )
    ORDER BY tx.updated_on ASC, tx.transaction_id ASC
    LIMIT 1
  ) previous_price ON true
  WHERE LOWER(inventory.status) NOT IN ('sold', 'expired')
`;

const toPositiveNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;

  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

export const isPossessionWithinDays = (
  possession: unknown,
  maximumDays = 90,
  referenceDate = new Date()
): boolean => {
  if (typeof possession !== 'string' || !possession.trim()) return false;

  const value = possession.trim();
  const normalized = value.toLowerCase();

  if (/\b(ready(?:\s+(?:for|to))?\s+possession|possession\s+ready|immediate(?:ly)?|available\s+now|move[- ]?in ready|ready\s+now)\b/.test(normalized)) {
    return true;
  }

  const relativeDays = normalized.match(/(?:<|less than|under|within)?\s*(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?))?\s*(?:day|days)\b/);
  if (relativeDays) {
    return Number(relativeDays[2] || relativeDays[1]) <= maximumDays;
  }

  const relativeWeeks = normalized.match(/(?:<|less than|under|within)?\s*(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?))?\s*(?:wk|wks|week|weeks)\b/);
  if (relativeWeeks) {
    return Number(relativeWeeks[2] || relativeWeeks[1]) * 7 <= maximumDays;
  }

  const relativeMonths = normalized.match(/(?:<|less than|under|within)?\s*(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?))?\s*(?:mo|mos|month|months)\b/);
  if (relativeMonths) {
    return Number(relativeMonths[2] || relativeMonths[1]) * 30 <= maximumDays;
  }

  const possessionDate = new Date(value);
  if (Number.isNaN(possessionDate.getTime())) return false;

  const endDate = new Date(referenceDate.getTime() + maximumDays * DAY_IN_MILLISECONDS);
  return possessionDate <= endDate;
};

export const filterNheInventory = (
  rows: NheInventoryRow[],
  referenceDate = new Date()
) => rows.flatMap((row) => {
  const listPrice = toPositiveNumber(row.list_price);
  const previousListPrice = toPositiveNumber(row.previous_list_price);
  const promotionPriceDelta = listPrice !== null && previousListPrice !== null
    ? listPrice - previousListPrice
    : null;
  const isPromotion = promotionPriceDelta !== null && promotionPriceDelta < 0;
  const isQuickPossession = isPossessionWithinDays(row.possession, 90, referenceDate);

  if (!isPromotion && !isQuickPossession) {
    return [];
  }

  const { previous_list_price: _previousListPrice, ...inventory } = row;
  return [{
    ...inventory,
    promotion_price_delta: isPromotion ? promotionPriceDelta : null,
    isPromotional: isPromotion,
    isQuickPossesion: isQuickPossession
  }];
});
