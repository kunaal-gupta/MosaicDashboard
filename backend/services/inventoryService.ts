import { fetchActiveInventory } from '../repos/inventoryRepo.js';

export const getInventoryGroupedByCommunity = async (
  section?: 'inventory' | 'analytics'
) => {
  const rows = await fetchActiveInventory(section);
return rows.reduce<Record<string, any[]>>(
  (acc: Record<string, any[]>, item: any) => {
    if (!acc[item.community]) acc[item.community] = [];
        acc[item.community] ??= [];
        acc[item.community].push(item);
    return acc;
  }, {});
};
