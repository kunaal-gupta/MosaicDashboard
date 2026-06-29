import { Community, InventoryItem } from "../../types";
import { useEffect, useMemo, useState } from "react";
import { COMMUNITIES, resolveCommunityName } from "../../constants";

export const useInventoryData = () => {

  const normalizeTransactionStatus = (value: unknown): InventoryItem['status'] => {
    const normalized = String(value ?? '').trim().toLowerCase();
    if (normalized === 'active') return 'Active';
    if (normalized === 'pending') return 'Pending';
    if (normalized === 'sold') return 'Sold';
    if (normalized === 'expired') return 'Expired';
    return 'No Activity';
  };

  // Helper Functions
  const normalizeInventory = (raw: Record<string, any[]>): Record<string, InventoryItem[]> => {
    const result: Record<string, InventoryItem[]> = {};
    Object.entries(raw).forEach(([community, items]) => {
      const canonicalCommunity = resolveCommunityName(community);
      const existing = result[canonicalCommunity] ?? [];
      const normalizedItems = items.map((r) => ({
        /* identifiers */
        id: r.id,

        /* classification */
        propertyBuilder: r.propertyBuilder ?? null,
        propertyClass: r.propertyClass ?? null,
        buildingType: r.buildingType ?? null,
        propertyStyle: r.propertyStyle ?? null,
        model: r.model ?? null,

        /* location */
        community: canonicalCommunity,
        address: r.address ?? "",
        blockLot: r.blockLot ?? null,
        legalPlan: r.legalPlan ?? null,

        /* physical */
        yearBuilt: r.yearBuilt ?? null,
        beds: r.beds !== null ? Number(r.beds) : null,
        baths: r.baths !== null ? Number(r.baths) : null,
        size: r.size !== null ? Number(r.size) : null,
        floors: r.floors !== null ? Number(r.floors) : null,
        denLevel: r.denLevel ?? null,
        zeroLotLine: r.zeroLotLine ?? null,

        /* basement / entrance */
        basement: r.basement ?? null,
        basementDevelopment: r.basementDevelopment ?? null,
        separateEntrance:
          r.separateEntrance === null ? null : Boolean(r.separateEntrance),

        /* exterior */
        garageType: r.garageType ?? null,
        landscaped: r.landscaped ?? null,

        /* occupancy */
        occupancy: r.occupancy ?? null,
        condoFees:
          r.condoFees !== null && r.condoFees !== undefined
            ? Number(r.condoFees)
            : null,
        cDom: r.cDom !== null && r.cDom !== undefined ? Number(r.cDom) : null,
        possession: r.possession ?? null,
        jrHighSchool: r.jrHighSchool ?? null,
        srHighSchool: r.srHighSchool ?? null,
        /* misc */
        flooring: r.flooring ?? null,
        appliancesIncluded:
          r.appliancesIncluded === null
            ? null
            : Boolean(r.appliancesIncluded),
        floorPlanUrl: r.floorPlanUrl ?? null,
        addedDate: r.addedDate ?? null,

        /* transaction snapshot */
        status: normalizeTransactionStatus(
          r.status ?? r.transactionStatus ?? r.lastStatus ?? r.transaction?.status
        ),
        listPrice:
          r.listPrice !== null && r.listPrice !== undefined
            ? Number(r.listPrice)
            : null,
        previousListPrice:
          r.previousListPrice !== null && r.previousListPrice !== undefined
            ? Number(r.previousListPrice)
            : null,
        soldPrice:
          r.soldPrice !== null && r.soldPrice !== undefined
            ? Number(r.soldPrice)
            : null,
        soldDate: r.soldDate ?? null,
        soldDateLabel: formatDate(r.soldDate) ?? null,
        lastTransactionUpdate: r.lastTransactionUpdate ?? null,
          dom: r.dom !== null && r.dom !== undefined ? Number(r.dom) : null,
          isOurInventory: Boolean(r.isOurInventory),
      }));
      result[canonicalCommunity] = [...existing, ...normalizedItems];
    });

    return result;
  };
  const formatPrice = (price: number) => price >= 1_000_000
    ? `$${(price / 1_000_000).toFixed(1)}M`
    : `$${Math.round(price / 1_000)}k`;
  const formatDate = (date?: string | null) => {
      if (!date) return null;
      const d = new Date(date);
      if (isNaN(d.getTime())) return null;

      return d.toLocaleDateString('en-CA', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
      });
    };

  const [inventoryData, setInventoryData] = useState<Record<string, InventoryItem[]>>({});
  const [analyticsData, setAanalyticsData] = useState<Record<string, InventoryItem[]>>({});

  // Fetch data on mount
    useEffect(() => {
      fetch("api/inventory")
        .then((res) => res.json())
        .then((data) => {
          // 1️⃣ Normalize once (all statuses)
          const normalizedAll = normalizeInventory(data);
          // 2️⃣ Build inventory-only dataset (Active + Pending)
          const inventoryOnly: Record<string, InventoryItem[]> = {};

          Object.entries(normalizedAll).forEach(([community, items]) => {
            inventoryOnly[community] = items.filter(
              (item) =>
                item.isOurInventory === true &&
                item.status !== "Sold" &&
                item.status !== "Expired"
            );
          });

          // 3️⃣ Set both states
          setInventoryData(inventoryOnly);
          setAanalyticsData(normalizedAll);
        })
        .catch(console.error);
    }, []);

  const communitiesWithInventory = useMemo<Community[]>(() => {
    return COMMUNITIES.map((c) => {
        const activeItems = (inventoryData[c.name] ?? []).filter(
          (i) => i.status === 'Active'
        );
      const inventoryCount = activeItems.length;

      const prices = activeItems
        .map((i) => i.listPrice)
        .filter((p): p is number => p !== null);

      const minPriceValue =
        prices.length > 0 ? Math.min(...prices) : null;

      const buildingTypes = Array.from(
        new Set(activeItems.map((i) => i.buildingType).filter(Boolean))
      );

      return {
        ...c,
        inventoryCount,
        minPrice: minPriceValue ? formatPrice(minPriceValue) : "—",
        type:
          buildingTypes.length === 1
            ? buildingTypes[0]
            : buildingTypes.length > 1
            ? "Mixed"
            : "—",
      };
    });
  }, [inventoryData]);

const communitiesWithAnalytics = useMemo(() => {
  return COMMUNITIES
    .map((c) => {
      const items = analyticsData[c.name] ?? [];

      const soldItems = items.filter(
        (i) =>
          i.status === 'Sold' &&
          typeof i.soldPrice === 'number' &&
          !Number.isNaN(i.soldPrice)
      );

      const soldCount = soldItems.length;
      const totalCount = items.length;

      if (totalCount === 0) return null;

      const avgSoldPrice =
        soldCount > 0
          ? soldItems.reduce((sum, i) => sum + i.soldPrice!, 0) / soldCount
          : 0;

      return {
        id: c.id,
        name: c.name,
        lat: c.lat,
        lng: c.lng,
        soldCount,
        totalCount,
        avgSoldPrice: soldCount > 0 ? formatPrice(avgSoldPrice) : null,
      };
    })
    .filter(Boolean);
}, [analyticsData]);



 return {
    inventoryData,
     analyticsData,
    communitiesWithInventory,
    communitiesWithAnalytics
  };
};
