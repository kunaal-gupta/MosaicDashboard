import type { InventoryItem } from '../../types';
import { getCommunityClusterName, resolveCommunityIdByName } from '../../constants';

export function listingAddress(item: Pick<InventoryItem, 'address' | 'community' | 'city' | 'province' | 'postalCode' | 'country'>): string {
  const communityId = resolveCommunityIdByName(item.community || '');
  const cluster = communityId ? getCommunityClusterName(communityId) : '';
  const communityCity = !communityId ? undefined
    : cluster.startsWith('St Albert') ? 'St. Albert'
    : cluster === 'Sherwood Park' ? 'Sherwood Park'
    : 'Edmonton';
  const parts = [
    ...(item.address || '').split(','),
    item.community,
    item.city || communityCity,
    item.province || (communityId ? 'Alberta' : undefined),
    item.postalCode,
    item.country || (communityId ? 'Canada' : undefined)
  ];
  const seen = new Set<string>();
  return parts.filter((part): part is string => {
    if (!part?.trim()) return false;
    const normalized = part.toLowerCase().replace(/[^a-z0-9]/g, '');
    const key = normalized === 'ab' ? 'alberta' : normalized;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map(part => part.trim()).join(', ');
}
