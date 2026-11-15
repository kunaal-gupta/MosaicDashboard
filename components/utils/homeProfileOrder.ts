type Group = [string, number];
const rank = (name: string, dimension: string) => {
  const label = name.trim().toLowerCase();
  if (!label || label === 'unspecified') return Number.MAX_SAFE_INTEGER;
  if (dimension === 'garageType') {
    if (/no garage|none|without garage/.test(label)) return 0;
    const sizes = ['single', 'double', 'triple', 'quadruple'];
    const size = sizes.findIndex(size => new RegExp(`\\b${size}\\b`).test(label));
    if (size >= 0) return size + 1;
    const numeric = label.match(/\b(\d+)\s*(?:car|vehicle)/);
    return numeric ? Number(numeric[1]) : Number.MAX_SAFE_INTEGER - 1;
  }
  if (dimension === 'floorArea' && label.startsWith('under')) return 0;
  const numeric = label.replace(/,/g, '').match(/\d+(?:\.\d+)?/);
  return numeric ? Number(numeric[0]) : Number.MAX_SAFE_INTEGER - 1;
};

export function orderHomeProfileGroups(groups: Group[], dimension: string): Group[] {
  if (!['garageType', 'floorArea', 'beds'].includes(dimension)) return groups;
  return [...groups].sort(([a], [b]) => rank(a, dimension) - rank(b, dimension)
    || a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
}
