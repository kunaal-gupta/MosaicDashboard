import {Community, InventoryItem} from "@/types.ts";
import { useEffect, useMemo, useState } from 'react';
import {COMMUNITIES} from '@/constants';

export const useInventoryData = () => {
    const formatPrice = (price: number) =>
      price >= 1_000_000
        ? `$${(price / 1_000_000).toFixed(1)}M`
        : `$${Math.round(price / 1_000)}k`;


    const [inventoryData, setInventoryData] = useState<Record<string, InventoryItem[]>>({});

    const normalizeInventory = (
        raw: Record<string, any[]>
    ): Record<string, InventoryItem[]> => {
        const result: Record<string, InventoryItem[]> = {};

        Object.entries(raw).forEach(([community, items]) => {
            result[community] = items.map(r => ({
                id: r.id,

                propertyBuilder: r.propertybuilder ?? null,
                community: community,
                address: r.address ?? '',

                beds: Number(r.beds ?? 0),
                baths: Number(r.baths ?? 0),
                size: Number(r.size ?? 0),

                model: r.model ?? null,
                buildingType: r.buildingtype,
                floors: r.floors ? Number(r.floors) : null,
                basement: r.basement ?? null,

                separateEntrance: Boolean(r.separateentrance),

                landscaped:
                    r.landscaped === null
                        ? null
                        : r.landscaped
                            ? 'Yes'
                            : 'No',

                garageType: r.garagetype,
                possession: r.possession ?? null,
                denLevel: r.denlevel ?? null,

                status: r.status,

                listPrice: Number(r.listprice ?? 0),
                soldPrice: r.soldprice ? Number(r.soldprice) : null
            }));
        });
        console.log("Normalized Inventory Data:", result);
        return result;
    };


      useEffect(() => {
    fetch("http://localhost:3001/api/inventory")
      .then(res => res.json())
      .then(data => {
        const normalized = normalizeInventory(data);
        setInventoryData(normalized);
      })
      .catch(console.error);

  }, []);

    const communitiesWithInventory = useMemo<Community[]>(() => {
      return COMMUNITIES.map(c => {
        const items = inventoryData[c.id] ?? [];

        const inventoryCount = items.length;

        const minPriceValue =
          items.length > 0
            ? Math.min(...items.map(i => i.listPrice))
            : null;

        const buildingTypes = Array.from(
          new Set(items.map(i => i.buildingType).filter(Boolean))
        );

        return {
          ...c,
          inventoryCount,
          minPrice: minPriceValue ? formatPrice(minPriceValue) : '—',
          type:
            buildingTypes.length === 1
              ? buildingTypes[0]
              : buildingTypes.length > 1
                ? 'Mixed'
                : '—',
        };
      });
    }, [inventoryData]);

      return {
        inventoryData,
        communitiesWithInventory,
      };

}
