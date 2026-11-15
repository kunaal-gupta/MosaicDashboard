const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

type NheInventoryRow = Record<string, unknown> & {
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
    COALESCE(NULLIF(TRIM(visible_property.possession), ''), visible_property.possession_buildbase) AS possession,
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

const getSeasonStartDate = (value: string): Date | null => {
  const match = value.match(/\b(spring|summer|fall|autumn|winter)\s+(20\d{2})\b/i);
  if (!match) return null;

  const monthBySeason: Record<string, number> = {
    spring: 2,
    summer: 5,
    fall: 8,
    autumn: 8,
    winter: 11
  };
  return new Date(Number(match[2]), monthBySeason[match[1].toLowerCase()], 1);
};

export const isPossessionWithinDays = (
  possession: unknown,
  maximumDays = 90,
  referenceDate = new Date()
): boolean => {
  if (typeof possession !== 'string' || !possession.trim()) return false;

  const value = possession.trim();
  if (/^Quick Possession: Stage (?:1[5-9]|20)$/i.test(value)) return true;
  const normalized = value.toLowerCase();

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

  if (/\b(ready(?:\s+(?:for|to))?\s+possession|possession\s+ready|immediate(?:ly)?|available\s+now|move[- ]?in ready|ready\s+now)\b/.test(normalized)) {
    return true;
  }

  const possessionDate = getSeasonStartDate(value) ?? new Date(value);
  if (Number.isNaN(possessionDate.getTime())) return false;

  const endDate = new Date(referenceDate.getTime() + maximumDays * DAY_IN_MILLISECONDS);
  return possessionDate <= endDate;
};

export const isQuickPossession = (
  possession: unknown,
  referenceDate = new Date()
): boolean => {
  if (typeof possession !== 'string' || !possession.trim()) return false;

  const value = possession.trim();
  if (/^Quick Possession: Stage (?:1[5-9]|20)$/i.test(value)) return true;
  const normalized = value.toLowerCase();

  if (/quick\s+possessions?[^a-z0-9]+homes?\s+ready\s+immediately\s+or\s+within\s+6\s+months/.test(normalized)) return true;
  if (/(?:<|less than|under)\s*6\s*(?:mo|mos|month|months)\b/.test(normalized)) return true;

  const relativeMonths = normalized.match(/(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?))?\s*(?:mo|mos|month|months)\b/);
  if (relativeMonths) return Number(relativeMonths[2] || relativeMonths[1]) <= 6;

  const relativeWeeks = normalized.match(/(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?))?\s*(?:wk|wks|week|weeks)\b/);
  if (relativeWeeks) return Number(relativeWeeks[2] || relativeWeeks[1]) <= 26;

  const relativeDays = normalized.match(/(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?))?\s*(?:day|days)\b/);
  if (relativeDays) return Number(relativeDays[2] || relativeDays[1]) <= 183;

  if (normalized === 'ready' || /\b(ready(?:\s+(?:for|to))?\s+possession|possession\s+ready|immediate(?:ly)?|available\s+now|move[- ]?in ready|now)\b/.test(normalized)) return true;

  const possessionDate = getSeasonStartDate(value) ?? new Date(value);
  if (Number.isNaN(possessionDate.getTime())) return false;

  const sixMonthsFromReference = new Date(referenceDate);
  sixMonthsFromReference.setMonth(sixMonthsFromReference.getMonth() + 6);
  return possessionDate <= sixMonthsFromReference;
};

export const filterNheInventory = (
  rows: NheInventoryRow[],
  referenceDate = new Date()
) => rows.flatMap((row) => {
const status = String(row.current_status ?? '').trim().toLowerCase();  if (status !== 'active' && status !== 'pending') return [];

  const listPrice = toPositiveNumber(row.current_list_price);
  const previousListPrice = toPositiveNumber(row.previous_list_price);
  const promotionPriceDelta = listPrice !== null && previousListPrice !== null
    ? listPrice - previousListPrice
    : null;
  const isPromotion = promotionPriceDelta !== null && promotionPriceDelta < 0;
  const isRohitProperty = String(row.property_builder ?? '').trim().toLowerCase().includes('rohit');
  const isQuickPossessionUnit = isRohitProperty
    ? isQuickPossession(row.possession, referenceDate)
    : isPossessionWithinDays(row.possession, 90, referenceDate);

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
