const STREET_TYPES: Record<string, string> = {
  av: 'avenue', ave: 'avenue', blvd: 'boulevard', cir: 'circle', cl: 'close', cr: 'crescent', cres: 'crescent', crt: 'court', ct: 'court',
  dr: 'drive', ln: 'lane', lp: 'loop', pl: 'place', pt: 'point', rd: 'road', st: 'street', terr: 'terrace', wy: 'way',
};
// Compares addresses across spellings such as "34 Cheval Cl" and "34 CHEVAL CLOSE NW".
// Placeholders without a house number ("TBD") cannot identify a home.
export const addressKey = (address: string | null | undefined) => /\d/.test(address ?? '')
  ? String(address).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/)
    .filter(word => word && !['nw', 'ne', 'sw', 'se', 'unit', 'suite'].includes(word))
    .map(word => STREET_TYPES[word] ?? word).join('')
  : '';

// Finds the Radar record for a home among those sharing its lot number, given in
// order of preference. Records for another address on the lot are different homes.
export const findHomeOnLot = <T extends { address?: string | null }>(sameLot: T[], address: string): T | undefined => {
  const key = addressKey(address);
  return (key ? sameLot.find(home => addressKey(home.address) === key) : undefined) ??
    sameLot.find(home => !key || !addressKey(home.address));
};

// Different homes can share a block/lot, so older databases must stop treating the
// lot as unique. Data that met the old rule always meets this looser one.
export const PROPERTY_IDENTITY_SCHEMA = `
DO $$
DECLARE old_rule TEXT;
BEGIN
  SELECT conname INTO old_rule FROM pg_constraint
  WHERE conrelid = 'public.properties'::regclass AND contype = 'u'
    AND pg_get_constraintdef(oid) = 'UNIQUE (community, block_lot, legal_plan)';
  IF old_rule IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.properties DROP CONSTRAINT %I', old_rule);
    ALTER TABLE public.properties ADD CONSTRAINT properties_home_identity_key
      UNIQUE (community, block_lot, legal_plan, address);
  END IF;
END $$;
`;
