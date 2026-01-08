import { fetchActiveInventory } from '../repos/inventoryRepo.ts';

export const getInventoryGroupedByCommunity = async () => {
  const rows = await fetchActiveInventory();
  console.log("hii", rows)
  return rows.reduce<Record<string, any[]>>((acc, item) => {
    if (!acc[item.community]) acc[item.community] = [];
    acc[item.community].push(item);
    return acc;
  }, {});
};
