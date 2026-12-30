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
