import { Community, InventoryItem } from "../../types";
import { useCallback, useEffect, useMemo, useState } from "react";
import { COMMUNITIES, resolveCommunityName } from "../../constants";

const parseNullableNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(String(value).replace(/[$,]/g, '').trim());
  return Number.isFinite(parsed) ? parsed : null;
};

export const useInventoryData = (analyticsToken?: string | null) => {
  const formatDate = (date?: string | null) => {
    if (!date) return null;

    const d = new Date(date);
    if (isNaN(d.getTime())) return null;

    return d.toLocaleDateString("en-CA", {
      year: "numeric",
      month: "short",
      day: "2-digit",
    });
  };

  const normalizeTransactionStatus = (
    value: unknown
  ): InventoryItem["status"] => {
    const normalized = String(value ?? "").trim().toLowerCase();

    if (normalized === "active") return "Active";

    if (
      normalized === "pending" ||
      normalized === "written" ||
      normalized === "conditional" ||
      normalized === "written & conditional" ||
      normalized === "written and conditional"
    ) {
      return "Pending";
    }

    if (normalized === "sold") return "Sold";
    if (normalized === "expired") return "Expired";

    return "No Activity";
  };

  const normalizeInventory = (
    raw: Record<string, any[]>
  ): Record<string, InventoryItem[]> => {
    const result: Record<string, InventoryItem[]> = {};

    Object.entries(raw).forEach(([community, items]) => {
      const canonicalCommunity = resolveCommunityName(community);
      const existing = result[canonicalCommunity] ?? [];

      const normalizedItems = items.map((r) => ({
        id: r.id,

        propertyBuilder: r.propertyBuilder ?? null,
        propertyClass: r.propertyClass ?? null,
        buildingType: r.buildingType ?? null,
        propertyStyle: r.propertyStyle ?? null,
        model: r.model ?? null,
        listingNotes: typeof r.listingNotes === 'string' ? r.listingNotes : null,

        community: canonicalCommunity,
        address: r.address ?? "",
        city: r.city ?? null,
        province: r.province ?? null,
        postalCode: r.postalCode ?? r.postal_code ?? null,
        country: r.country ?? null,
        blockLot: r.blockLot ?? null,
        legalPlan: r.legalPlan ?? null,

        yearBuilt: r.yearBuilt ?? null,
        beds: r.beds !== null && r.beds !== undefined ? Number(r.beds) : null,
        baths: r.baths !== null && r.baths !== undefined ? Number(r.baths) : null,
        size: r.size !== null && r.size !== undefined ? Number(r.size) : null,
        floors: r.floors !== null && r.floors !== undefined ? Number(r.floors) : null,
        denLevel: r.denLevel ?? null,
        zeroLotLine: r.zeroLotLine ?? null,

        basement: r.basement ?? null,
        basementDevelopment: r.basementDevelopment ?? null,
        separateEntrance:
          r.separateEntrance === null || r.separateEntrance === undefined
            ? null
            : Boolean(r.separateEntrance),

        garageType: r.garageType ?? null,
        landscaped: r.landscaped ?? null,

        occupancy: r.occupancy ?? null,
        condoFees:
          r.condoFees !== null && r.condoFees !== undefined
            ? Number(r.condoFees)
            : null,
        cDom:
          r.cDom !== null && r.cDom !== undefined
            ? Number(r.cDom)
            : null,
        possession: r.possession?.trim() || r.possessionBuildbase?.trim() || null,
        jrHighSchool: r.jrHighSchool ?? null,
        srHighSchool: r.srHighSchool ?? null,

        flooring: r.flooring ?? null,
        interiors: r.interiors ?? null,
        appliancesIncluded:
          r.appliancesIncluded === null || r.appliancesIncluded === undefined
            ? null
            : Boolean(r.appliancesIncluded),
        floorPlanUrl: r.floorPlanUrl ?? null,
        tour3dUrl: r.tour3dUrl ?? null,
        floorPlanPhotos: Array.isArray(r.floorPlanPhotos)
          ? r.floorPlanPhotos.map((photo: unknown) => String(photo)).filter(Boolean)
          : [],
        addedDate: r.addedDate ?? null,

        status: normalizeTransactionStatus(
          r.status ??
            r.transactionStatus ??
            r.lastStatus ??
            r.transaction?.status
        ),

        listPrice: parseNullableNumber(r.listPrice),
        previousListPrice: parseNullableNumber(r.previousListPrice),
        priceHistory: Array.isArray(r.priceHistory)
          ? r.priceHistory
              .map((entry: any) => ({
                price: Number(entry.price),
                date: String(entry.date ?? ''),
                status: entry.status ?? null,
              }))
              .filter((entry: { price: number; date: string }) => Number.isFinite(entry.price) && entry.price > 0 && Boolean(entry.date))
          : [],
        soldPrice: parseNullableNumber(r.soldPrice),
        soldDate: r.soldDate ?? null,
        soldDateLabel: formatDate(r.soldDate) ?? null,
        lastTransactionUpdate: r.lastTransactionUpdate ?? null,
        dom:
          r.dom !== null && r.dom !== undefined
            ? Number(r.dom)
            : null,
        isOurInventory: Boolean(r.isOurInventory),
      }));

      result[canonicalCommunity] = [...existing, ...normalizedItems];
    });

    return result;
  };

  const formatPrice = (price: number) =>
    price >= 1_000_000
      ? `$${(price / 1_000_000).toFixed(1)}M`
      : `$${Math.round(price / 1_000)}k`;

  const [inventoryData, setInventoryData] = useState<
    Record<string, InventoryItem[]>
  >({});

  const [analyticsData, setAnalyticsData] = useState<
    Record<string, InventoryItem[]>
  >({});

  const [inventoryLoading,setInventoryLoading]=useState(true);
  const [inventoryError,setInventoryError]=useState(false);
  const [analyticsLoading,setAnalyticsLoading]=useState(Boolean(analyticsToken));
  const [analyticsError,setAnalyticsError]=useState(false);
  const [inventoryRevision, setInventoryRevision] = useState(0);
  const refreshInventory = useCallback(() => setInventoryRevision(revision => revision + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setInventoryError(false);
    fetch("/api/inventory", { signal: controller.signal })
      .then((res) => {if(!res.ok)throw new Error("Unable to fetch inventory");return res.json();})
      .then((data) => {
        const normalizedAll = normalizeInventory(data);
        const inventoryOnly: Record<string, InventoryItem[]> = {};

        Object.entries(normalizedAll).forEach(([community, items]) => {
          inventoryOnly[community] = items.filter(
            (item) =>
              item.isOurInventory === true &&
              item.status !== "Sold" &&
              item.status !== "Expired"
          );
        });

        if (!controller.signal.aborted) setInventoryData(inventoryOnly);
      })
      .catch(() => { if (!controller.signal.aborted) setInventoryError(true); })
      .finally(() => { if (!controller.signal.aborted) setInventoryLoading(false); });
    return () => controller.abort();
  }, [inventoryRevision]);

  useEffect(() => {
    if (!analyticsToken) {
      setAnalyticsData({});
      setAnalyticsLoading(false);
      return;
    }

    let cancelled=false;
    setAnalyticsLoading(true);
    setAnalyticsError(false);
    fetch("/api/analytics", {
      headers: { Authorization: `Bearer ${analyticsToken}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Unable to fetch analytics");
        return res.json();
      })
      .then((data) => {if(!cancelled)setAnalyticsData(normalizeInventory(data));})
      .catch((error) => {
        if(!cancelled){setAnalyticsError(true);setAnalyticsData({});}
      }).finally(()=>{if(!cancelled)setAnalyticsLoading(false);});
    return()=>{cancelled=true;};
  }, [analyticsToken]);

  const communitiesWithInventory = useMemo<Community[]>(() => {
    return COMMUNITIES.map((c) => {
      const items = inventoryData[c.name] ?? [];

      const activeItems = items.filter((i) => i.status === "Active");
      const pendingItems = items.filter((i) => i.status === "Pending");

      const inventoryCount = activeItems.length;
      const pendingCount = pendingItems.length;

      const prices = activeItems
        .map((i) => i.listPrice)
        .filter((p): p is number => p !== null);

      const minPriceValue = prices.length > 0 ? Math.min(...prices) : null;

      const buildingTypes = Array.from(
        new Set(activeItems.map((i) => i.buildingType).filter(Boolean))
      );

      return {
        ...c,
        inventoryCount,
        pendingCount,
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
    return COMMUNITIES.map((c) => {
      const items = analyticsData[c.name] ?? [];

      const soldItems = items.filter(
        (i) =>
          i.status === "Sold" &&
          typeof i.soldPrice === "number" &&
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
    }).filter(Boolean);
  }, [analyticsData]);

  return {
    inventoryData,
    refreshInventory,
    analyticsData,
    communitiesWithInventory,
    communitiesWithAnalytics,
    inventoryLoading,inventoryError,analyticsLoading,analyticsError,
  };
};
