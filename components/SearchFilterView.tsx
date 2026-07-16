
import React, { useEffect, useState, useRef, useMemo } from 'react';
import { COMMUNITIES, getCommunityClusterName } from '../constants';
import { InventoryItem, Community } from '../types';
import { useInventoryData } from "../components/api/useData";
import {BedDouble, Bath, Heart, Ruler, MapPin, Pentagon, Square, X, Maximize2} from 'lucide-react';
import {
  GoogleMap,
  useLoadScript,
  Marker,
  InfoWindow,
  Polygon,
} from "@react-google-maps/api";
import { formatPropertyStatusLabel, propertyStatusBadgeClass } from './utils/propertyStatusStyles';

interface SearchFilterViewProps {
  isDarkMode: boolean;
  onSelectCommunity?: (community: Community, propertyId?: string) => void;
  onOpenFilteredList?: (properties: InventoryItem[]) => void;
  favoriteKeySet?: Set<string>;
  onToggleFavorite?: (propertyId: string, dashboardType: 'INVENTORY') => void;
}

// Extension to InventoryItem to include location for map placement
interface ExtendedInventoryItem extends InventoryItem {
  lat: number;
  lng: number;
  communityId: string;
}


const getListPriceDelta = (item: Pick<InventoryItem, 'listPrice' | 'previousListPrice'>) => {
  const current = Number(item.listPrice ?? 0);
  const previous = Number(item.previousListPrice ?? 0);
  if (!Number.isFinite(current) || !Number.isFinite(previous) || current <= 0 || previous <= 0 || current === previous) return null;
  return current - previous;
};

const PriceDeltaBadge = ({
  item,
}: {
  item: Pick<InventoryItem, 'listPrice' | 'previousListPrice'>;
}) => {
  const delta = getListPriceDelta(item);

  // Only show when the price has dropped
  if (delta === null || delta >= 0) return null;

  return (
    <span className="inline-flex items-center rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-red-700 shadow-sm dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
      Save ${Math.abs(delta).toLocaleString()}
    </span>
  );
};

const formatPrice = (value: number | null | undefined) => {
  if (value === null || value === undefined) return '—';
  return `$${value.toLocaleString('en-CA')}`;
};

const formatValue = (value: number | null | undefined) => {
  if (value === null || value === undefined) return '—';
  return `${value.toLocaleString('en-CA')}`;
};


const isWithinMapBounds = (item: { lat: number; lng: number }, bounds: google.maps.LatLngBoundsLiteral | null) => {
  if (!bounds) return true;
  return item.lat <= bounds.north && item.lat >= bounds.south && item.lng <= bounds.east && item.lng >= bounds.west;
};


// Algorithm to check if point is in polygon (Ray casting)
const isPointInPolygon = (point: { lat: number, lng: number }, vs: { lat: number, lng: number }[]) => {
  const x = point.lat, y = point.lng;
  let inside = false;
  for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
    const xi = vs[i].lat, yi = vs[i].lng;
    const xj = vs[j].lat, yj = vs[j].lng;
    const intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
};

interface DualRangeWithInputsProps {
  min: number;
  max: number;
  step?: number;
  value: [number, number];
  onChange: (val: [number, number]) => void;
  formatLabel?: (v: number) => string;
  unit?: string;
}

// --- Custom Dual Range Slider Component ---
interface DualRangeWithInputsProps {
  min: number;
  max: number;
  step?: number;
  value: [number, number];
  onChange: (val: [number, number]) => void;
  formatLabel?: (v: number) => string;
  unit?: string;
}

    export const DualRangeWithInputs: React.FC<DualRangeWithInputsProps> = ({
      min,
      max,
      step = 1,
      value,
      onChange,
      formatLabel,
      unit
    }) => {
      const [minVal, maxVal] = value;
      const rangeRef = useRef<HTMLDivElement>(null);

      const getPercent = (v: number) =>
        Math.round(((v - min) / (max - min)) * 100);

      useEffect(() => {
        if (!rangeRef.current) return;
        const minPercent = getPercent(minVal);
        const maxPercent = getPercent(maxVal);
        rangeRef.current.style.left = `${minPercent}%`;
        rangeRef.current.style.width = `${maxPercent - minPercent}%`;
      }, [minVal, maxVal, min, max]);

      const clamp = (v: number, lo: number, hi: number) =>
        Math.min(Math.max(v, lo), hi);

      return (
        <div className="space-y-4">

          {/* Slider */}
          <div className="relative w-full">
            <div className="relative h-6 flex items-center">
              <div className="relative w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full">
                <div
                  ref={rangeRef}
                  className="absolute h-1.5 bg-emerald-500 rounded-full"
                />
              </div>
            </div>

            {/* Min range */}
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              value={minVal}
              onChange={(e) =>
                onChange([Math.min(+e.target.value, maxVal - step), maxVal])
              }
              className="absolute inset-0 opacity-0 pointer-events-none
                [&::-webkit-slider-thumb]:pointer-events-auto
                [&::-webkit-slider-thumb]:w-6
                [&::-webkit-slider-thumb]:h-6"
            />

            {/* Max range */}
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              value={maxVal}
              onChange={(e) =>
                onChange([minVal, Math.max(+e.target.value, minVal + step)])
              }
              className="absolute inset-0 opacity-0 pointer-events-none
                [&::-webkit-slider-thumb]:pointer-events-auto
                [&::-webkit-slider-thumb]:w-6
                [&::-webkit-slider-thumb]:h-6"
            />

            {/* Visual thumbs */}
            <div
              className="absolute top-1/2 w-5 h-5 bg-white border-2 border-emerald-500 rounded-full shadow-md -translate-y-1/2 -ml-2.5"
              style={{ left: `${getPercent(minVal)}%` }}
            />
            <div
              className="absolute top-1/2 w-5 h-5 bg-white border-2 border-emerald-500 rounded-full shadow-md -translate-y-1/2 -ml-2.5"
              style={{ left: `${getPercent(maxVal)}%` }}
            />
          </div>

          {/* Inputs */}
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              value={minVal}
              min={min}
              max={maxVal - step}
              onChange={(e) =>
                onChange([
                  clamp(+e.target.value, min, maxVal - step),
                  maxVal
                ])
              }
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800
                border border-slate-200 dark:border-slate-700 text-sm"
            />
            <input
              type="number"
              value={maxVal}
              min={minVal + step}
              max={max}
              onChange={(e) =>
                onChange([
                  minVal,
                  clamp(+e.target.value, minVal + step, max)
                ])
              }
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800
                border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>

          {/* Labels */}
          <div className="flex justify-between text-xs font-bold text-slate-500">
            <span>{formatLabel ? formatLabel(minVal) : `${minVal}${unit ?? ""}`}</span>
            <span>{formatLabel ? formatLabel(maxVal) : `${maxVal}${unit ?? ""}`}</span>
          </div>
        </div>
      );
    };


// --- Illustrative Icons ---
const IllustrationSingleFamily = ({ className, accentClass }: { className?: string, accentClass?: string }) => (
  <svg className={className} viewBox="0 0 64 40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M32 4L6 20H10V36H54V20H58L32 4Z" />
    <path d="M26 36V24H38V36" />
    <path d="M36 14H42V18" />
    <rect x="28" y="26" width="8" height="10" className={accentClass} stroke="none" fill="currentColor" fillOpacity="0.2"/>
    <path d="M16 24H20V28H16V24Z" />
    <path d="M44 24H48V28H44V24Z" />
  </svg>
);

const IllustrationDuplex = ({ className, accentClass }: { className?: string, accentClass?: string }) => (
  <svg className={className} viewBox="0 0 64 40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M32 4L4 20H8V36H56V20H60L32 4Z" />
    <path d="M32 4V36" />
    <path d="M14 36V26H22V36" />
    <path d="M42 36V26H50V36" />
    <rect x="14" y="26" width="8" height="10" className={accentClass} stroke="none" fill="currentColor" fillOpacity="0.2"/>
    <rect x="42" y="26" width="8" height="10" className={accentClass} stroke="none" fill="currentColor" fillOpacity="0.2"/>
    <path d="M14 16H22" />
    <path d="M42 16H50" />
  </svg>
);

const IllustrationTownhouse = ({ className, accentClass }: { className?: string, accentClass?: string }) => (
  <svg className={className} viewBox="0 0 64 40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 36V16L2 22H4V36H12ZM12 36H20M12 36V16L22 10L32 16V36M32 36H20M32 36V16L42 10L52 16V36M52 36H60V22H62L52 16M52 36H32" />
    <path d="M16 36V26" />
    <path d="M26 36V26" />
    <path d="M38 36V26" />
    <rect x="25" y="28" width="4" height="8" className={accentClass} stroke="none" fill="currentColor" fillOpacity="0.2"/>
    <rect x="37" y="28" width="4" height="8" className={accentClass} stroke="none" fill="currentColor" fillOpacity="0.2"/>
    <rect x="15" y="28" width="4" height="8" className={accentClass} stroke="none" fill="currentColor" fillOpacity="0.2"/>
  </svg>
);

const IllustrationBungalow = ({ className, accentClass }: { className?: string, accentClass?: string }) => (
  <svg className={className} viewBox="0 0 64 40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 22L32 6L60 22" />
    <path d="M8 22V36H56V22" />
    <path d="M42 6V12" />
    <path d="M24 36V24H32" />
    <rect x="24" y="24" width="8" height="12" className={accentClass} stroke="none" fill="currentColor" fillOpacity="0.2"/>
    <path d="M12 24H18V28H12V24Z" />
    <path d="M46 24H52V28H46V24Z" />
  </svg>
);

const IllustrationCondo = ({ className, accentClass }: { className?: string, accentClass?: string }) => (
  <svg className={className} viewBox="0 0 64 40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 36V4H42V36" />
    <path d="M18 36H46" />
    <path d="M28 36V28H36V36" />
    <rect x="28" y="28" width="8" height="8" className={accentClass} stroke="none" fill="currentColor" fillOpacity="0.2"/>
    <rect x="26" y="8" width="4" height="4" />
    <rect x="34" y="8" width="4" height="4" />
    <rect x="26" y="16" width="4" height="4" />
    <rect x="34" y="16" width="4" height="4" />
    <rect x="26" y="24" width="4" height="4" />
    <rect x="34" y="24" width="4" height="4" />
  </svg>
);

const IconBedLarge = ({ className, accentClass }: { className?: string, accentClass?: string }) => (
  <svg className={className} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 24H28" />
    <path d="M4 14V24" />
    <path d="M28 14V24" />
    <path d="M4 16H28V20H4V16Z" />
    <path d="M6 16V12C6 9.79086 7.79086 8 10 8H13C14.6569 8 16 9.34315 16 11V16" />
    <rect x="8" y="10" width="6" height="4" className={accentClass} stroke="none" fill="currentColor" />
  </svg>
);

const IconBathLarge = ({ className, accentClass }: { className?: string, accentClass?: string }) => (
  <svg className={className} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 18H28C28 23.5228 23.5228 28 18 28H14C8.47715 28 4 23.5228 4 18Z" />
    <path d="M24 18V8" />
    <path d="M24 8L20 10" />
    <path d="M8 18V16" />
    <rect x="6" y="18" width="6" height="6" className={accentClass} stroke="none" fill="currentColor" />
    <path d="M20 13L19 15" className={accentClass} />
    <path d="M22 14L21 16" className={accentClass} />
  </svg>
);

const IconDoor = ({ className, accentClass }: { className?: string, accentClass?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M13 22H5V4H19V10" />
        <path d="M19 16L22 19L19 22" />
        <path d="M11 22V4" />
        <path d="M13 4H5" />
        <circle cx="16" cy="14" r="1" className={accentClass} fill="currentColor" stroke="none" />
        <path d="M15 19H22" />
    </svg>
);

const IconTree = ({ className, accentClass }: { className?: string, accentClass?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22V12" />
        <path d="M12 12L7 20H17L12 12Z" className={accentClass} fill="currentColor" fillOpacity="0.2" stroke="none"/>
        <path d="M12 12L7 20H17L12 12Z" />
        <path d="M12 12C14.7614 12 17 9.76142 17 7C17 4.23858 14.7614 2 12 2C9.23858 2 7 4.23858 7 7C7 9.76142 9.23858 12 12 12Z" />
        <path d="M4 22H20" />
    </svg>
);

const SECTION_LABEL_CLASS = "text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-3 block";
const GOOGLE_LIBRARIES: ("marker")[] = ["marker"];
const COMMUNITY_CITY_MAP: Record<string, string> = {
  erin_ridge: "St. Albert",
  nouveau: "St. Albert",
  jensen_lakes: "St. Albert",
  cherot: "St. Albert",
  riverside: "St. Albert",

  cambrian: "Sherwood Park",
  hearthstone: "Sherwood Park",
  hillshire: "Sherwood Park",
};
export const SearchFilterView: React.FC<SearchFilterViewProps> = ({ isDarkMode, onSelectCommunity, onOpenFilteredList, favoriteKeySet, onToggleFavorite }) => {
    const [drawingMode, setDrawingMode] = useState<'polygon' | 'rectangle' | null>(null);
    const { isLoaded } = useLoadScript({
      googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY,
        libraries: GOOGLE_LIBRARIES,    });
    const [geocodedInventory, setGeocodedInventory] = useState<ExtendedInventoryItem[]>([]);

  // --- UI State ---
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [mobilePane, setMobilePane] = useState<'list' | 'map'>('list');

  // --- Filter States ---
  const [statusFilter, setStatusFilter] = useState<string>('Active');
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 1000000]);
  const [sqftRange, setSqftRange] = useState<[number, number]>([500, 5000]);
  const [minBeds, setMinBeds] = useState(0);
  const [minBaths, setMinBaths] = useState(0);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [modelFilter, setModelFilter] = useState('');
  const [possessionFilter, setPossessionFilter] = useState('Any');
  const [searchTerm, setSearchTerm] = useState('');
  const [sideEntryFilter, setSideEntryFilter] = useState<string>('Any');
  const [landscapedFilter, setLandscapedFilter] = useState<string>('Any');
  const [garageFilter, setGarageFilter] = useState<string>('Any');
  const { inventoryData } = useInventoryData();

  const [isLoading, setIsLoading] = useState(true);
    const [searchArea, setSearchArea] = useState<{ lat: number; lng: number }[] | null>(null);
    const [drawnPolygon, setDrawnPolygon] = useState<{ lat: number; lng: number }[] | null>(null);
    const [drawingPath, setDrawingPath] = useState<{ lat: number; lng: number }[]>([]);
    const drawingPreviewRef = useRef<google.maps.Polygon | null>(null);

  // --- Reset Function ---
  const resetFilters = () => {
    setSearchTerm('');
    setStatusFilter('All');
    setPriceRange([0, 1200000]);
    setSqftRange([500, 5000]);
    setMinBeds(0);
    setMinBaths(0);
    setSelectedTypes([]);
    setModelFilter('');
    setPossessionFilter('Any');
    setSideEntryFilter('Any');
    setLandscapedFilter('Any');
    setGarageFilter('Any');
    setSearchArea(null);
    setDrawnPolygon(null);
  };



  // --- Data Preparation ---
    const allInventory = useMemo(() => {
      const items: (InventoryItem & { communityId: string; communityName: string })[] = [];

      COMMUNITIES.forEach((comm) => {
        const commInventory: InventoryItem[] = inventoryData[comm.name] ?? [];

        commInventory.forEach((item) => {
          items.push({
            ...item,
            communityId: comm.id,
            communityName: comm.name,
          });
        });
      });

      return items;
    }, [inventoryData]);

    useEffect(() => {
      if (!isLoaded || allInventory.length === 0) return;

      const geocoder = new google.maps.Geocoder();
      let cancelled = false;

      const runGeocoding = async () => {
        setIsLoading(true);

        const results: ExtendedInventoryItem[] = [];

        for (const item of allInventory) {
          const city = COMMUNITY_CITY_MAP[item.communityId] || "Edmonton";

          const fullAddress = `${item.address}, ${item.communityName}, ${city}, AB, Canada`;
          const cacheKey = `sales-geo:${fullAddress}`;

          const cached = localStorage.getItem(cacheKey);

          if (cached) {
            const coords = JSON.parse(cached);

            results.push({
              ...item,
              lat: coords.lat,
              lng: coords.lng,
            });

            continue;
          }

          try {
            const response = await geocoder.geocode({ address: fullAddress });
            const location = response.results[0]?.geometry.location;

            if (!location) {
              console.warn("No geocode result:", fullAddress);
              continue;
            }

            const coords = {
              lat: location.lat(),
              lng: location.lng(),
            };

            localStorage.setItem(cacheKey, JSON.stringify(coords));

            results.push({
              ...item,
              ...coords,
            });
          } catch (error) {
            console.warn("Geocode failed:", fullAddress, error);
          }
        }

        if (!cancelled) {
          setGeocodedInventory(results);
          setIsLoading(false);
        }
      };

      runGeocoding();

      return () => {
        cancelled = true;
      };
    }, [isLoaded, allInventory]);

  const getMonthsToPossession = (possession: string): number | null => {
      const p = possession.toLowerCase();
      if (p.includes('immediate')) return 0;
      if (p.includes('month')) {
          const matches = p.match(/(\d+)/g);
          if (matches) {
              const avg = matches.reduce((sum, v) => sum + parseInt(v), 0) / matches.length;
              return avg;
          }
      }
      const date = new Date(possession);
      if (!isNaN(date.getTime())) {
          const now = new Date();
          const diffTime = date.getTime() - now.getTime();
          const diffMonths = diffTime / (1000 * 60 * 60 * 24 * 30);
          return diffMonths;
      }
      return null;
  };
const mapRef = useRef<google.maps.Map | null>(null);
const [mapBounds, setMapBounds] = useState<google.maps.LatLngBoundsLiteral | null>(null);
const [mapZoom, setMapZoom] = useState(10);
const [hoveredPinId, setHoveredPinId] = useState<string | null>(null);
const hoverCloseTimerRef = useRef<number | null>(null);
const boundsSyncFrameRef = useRef<number | null>(null);

    const filteredInventory = useMemo(() => {
        return geocodedInventory.filter(item => {        // --- Search ---
        if (searchTerm) {
          const lower = searchTerm.toLowerCase();
          if (!item.address.toLowerCase().includes(lower)) {
            return false;
          }
        }

        // --- Price ---
        if (item.listPrice !== null) {
          if (
            item.listPrice < priceRange[0] ||
            item.listPrice > priceRange[1]
          ) return false;
        }

        // --- Status ---
        if (statusFilter !== 'All' && item.status !== statusFilter) return false;

        // --- Type ---
        if (selectedTypes.length > 0) {
          const type = item.buildingType?.toLowerCase() ?? '';
          if (!selectedTypes.some(t => type.includes(t.toLowerCase()))) return false;
        }

        // --- Size ---
        if (item.size !== null) {
          if (item.size < sqftRange[0] || item.size > sqftRange[1]) return false;
        }

        // --- Beds / Baths ---
        if (item.beds !== null && item.beds < minBeds) return false;
        if (item.baths !== null && item.baths < minBaths) return false;

        // --- Side Entry ---
        if (sideEntryFilter !== 'Any') {
          if (sideEntryFilter === 'Yes' && item.separateEntrance !== true) return false;
          if (sideEntryFilter === 'No' && item.separateEntrance !== false) return false;
        }

        // --- Landscaped ---
        if (landscapedFilter !== 'Any') {
          const landscaped = item.landscaped?.toLowerCase() ?? '';
          const isLandscaped = ['true', 'yes', 'y', '1'].includes(landscaped);
          if (landscapedFilter === 'True' && !isLandscaped) return false;
          if (landscapedFilter === 'False' && isLandscaped) return false;
        }

        // --- Garage ---
        if (garageFilter !== 'Any') {
          const garage = item.garageType?.toLowerCase() ?? '';
          if (!garage.includes(garageFilter.toLowerCase())) return false;
        }

        // --- Possession ---
        if (possessionFilter !== 'Any' && item.possession) {
          const months = getMonthsToPossession(item.possession);
          if (months === null) return false;
          if (possessionFilter === 'Immediate' && months > 1) return false;
          if (possessionFilter === 'ShortTerm' && months >= 6) return false;
          if (possessionFilter === 'MediumTerm' && (months < 6 || months > 12)) return false;
          if (possessionFilter === 'LongTerm' && months <= 12) return false;
        }

        // --- Polygon ---
        if (searchArea && !isPointInPolygon({ lat: item.lat, lng: item.lng }, searchArea)) {
          return false;
        }

        return true;
      });
    }, [
      geocodedInventory,
      priceRange,
      statusFilter,
      selectedTypes,
      sqftRange,
      minBeds,
      minBaths,
      sideEntryFilter,
      landscapedFilter,
      garageFilter,
      possessionFilter,
      searchArea,
      searchTerm
    ]);

    const visibleInventory = useMemo(() => filteredInventory.filter(item => isWithinMapBounds(item, mapBounds)), [filteredInventory, mapBounds]);
    const inventoryMapPins = useMemo(() => {
      const scale = 256 * 2 ** mapZoom;
      const radiusPx = 72;
      const clusterMap = new Map<string, { id: string; count: number; lat: number; lng: number; items: ExtendedInventoryItem[] }>();

      const project = (lat: number, lng: number) => {
        const sinLat = Math.sin((lat * Math.PI) / 180);
        return {
          x: ((lng + 180) / 360) * scale,
          y: (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale,
        };
      };

      visibleInventory.forEach((item) => {
        const point = project(item.lat, item.lng);
        const key = `${Math.floor(point.x / radiusPx)}:${Math.floor(point.y / radiusPx)}`;
        const existing = clusterMap.get(key);
        if (existing) {
          existing.count += 1;
          existing.lat += item.lat;
          existing.lng += item.lng;
          existing.items.push(item);
          return;
        }

        clusterMap.set(key, {
          id: key,
          count: 1,
          lat: item.lat,
          lng: item.lng,
          items: [item],
        });
      });

      return Array.from(clusterMap.values()).map((cluster) => ({
        ...cluster,
        lat: cluster.lat / cluster.count,
        lng: cluster.lng / cluster.count,
      }));
    }, [visibleInventory, mapZoom]);

    const openPinPreview = (propertyId: string) => {
      if (hoverCloseTimerRef.current) {
        window.clearTimeout(hoverCloseTimerRef.current);
        hoverCloseTimerRef.current = null;
      }
      setHoveredPinId(propertyId);
    };

    const scheduleClosePinPreview = () => {
      if (hoverCloseTimerRef.current) window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = window.setTimeout(() => {
        setHoveredPinId(null);
        hoverCloseTimerRef.current = null;
      }, 220);
    };

    const syncVisibleMapBounds = () => {
      if (boundsSyncFrameRef.current) window.cancelAnimationFrame(boundsSyncFrameRef.current);
      boundsSyncFrameRef.current = window.requestAnimationFrame(() => {
        const bounds = mapRef.current?.getBounds();
        const zoom = mapRef.current?.getZoom();
        if (typeof zoom === 'number') setMapZoom(zoom);
        if (!bounds) return;
        const next = bounds.toJSON();
        setMapBounds((current) => {
          if (current && Math.abs(current.north - next.north) < 0.00001 && Math.abs(current.south - next.south) < 0.00001 && Math.abs(current.east - next.east) < 0.00001 && Math.abs(current.west - next.west) < 0.00001) {
            return current;
          }
          return next;
        });
      });
    };

    useEffect(() => () => {
      if (hoverCloseTimerRef.current) window.clearTimeout(hoverCloseTimerRef.current);
      if (boundsSyncFrameRef.current) window.cancelAnimationFrame(boundsSyncFrameRef.current);
    }, []);

    const rectangleFromBounds = (first: { lat: number; lng: number }, second: { lat: number; lng: number }) => [
      { lat: first.lat, lng: first.lng },
      { lat: first.lat, lng: second.lng },
      { lat: second.lat, lng: second.lng },
      { lat: second.lat, lng: first.lng },
    ];

    const updateDrawingPreview = (path: { lat: number; lng: number }[]) => {
      drawingPreviewRef.current?.setPath(path);
    };

    const handleMapClick = (event: google.maps.MapMouseEvent) => {
      if (!drawingMode || !event.latLng) return;

      const point = { lat: event.latLng.lat(), lng: event.latLng.lng() };

      if (drawingMode === 'polygon') {
        setDrawingPath((currentPath) => {
          const nextPath = [...currentPath, point];
          updateDrawingPreview(nextPath);
          return nextPath;
        });
        return;
      }

      setDrawingPath((currentPath) => {
        if (currentPath.length === 0) {
          updateDrawingPreview([point]);
          return [point];
        }

        const rectCoords = rectangleFromBounds(currentPath[0], point);
        setSearchArea(rectCoords);
        setDrawnPolygon(rectCoords);
        setDrawingMode(null);
        updateDrawingPreview([]);
        return [];
      });
    };

    const handleMapMouseMove = (event: google.maps.MapMouseEvent) => {
      if (drawingMode !== 'rectangle' || drawingPath.length === 0 || !event.latLng) return;

      const point = { lat: event.latLng.lat(), lng: event.latLng.lng() };
      updateDrawingPreview(rectangleFromBounds(drawingPath[0], point));
    };

    const finishPolygonDrawing = () => {
      if (drawingMode !== 'polygon' || drawingPath.length < 3) return;

      setSearchArea(drawingPath);
      setDrawnPolygon(drawingPath);
      setDrawingMode(null);
      setDrawingPath([]);
      updateDrawingPreview([]);
    };

    const cancelDrawing = () => {
      setDrawingMode(null);
      setDrawingPath([]);
      updateDrawingPreview([]);
    };

  // --- Map Logic ---

const getPropertyClassBadge = (propertyClass?: string | null) => {
  const normalized = String(propertyClass ?? '').trim().toLowerCase();
  if (normalized === 'condo') return { label: 'C', title: 'Condo', className: 'border-sky-300 bg-sky-100 text-sky-700 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-200' };
  if (normalized === 'single family') return { label: 'SF', title: 'Single Family', className: 'border-emerald-300 bg-emerald-100 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200' };
  return null;
};

const PropertyClassBadge = ({ propertyClass }: { propertyClass?: string | null }) => {
  const badge = getPropertyClassBadge(propertyClass);
  if (!badge) return null;

  return (
    <span
      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-md border px-1.5 text-[10px] font-black uppercase leading-none tracking-wide ${badge.className}`}
      title={badge.title}
      aria-label={badge.title}
    >
      {badge.label}
    </span>
  );
};

  // --- Render Helpers ---
  const toggleType = (type: string) => {
    if (selectedTypes.includes(type)) { setSelectedTypes(selectedTypes.filter(t => t !== type)); }
    else { setSelectedTypes([...selectedTypes, type]); }
  };
  const renderPropertyTypeCard = (type: string, Icon: React.ElementType) => {
    const isSelected = selectedTypes.includes(type);
    return (
      <button onClick={() => toggleType(type)} className={`w-full flex items-center justify-between p-2 rounded-lg border transition-all duration-200 ${isSelected ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 shadow-sm' : 'border-slate-200 dark:border-slate-700 hover:border-emerald-300 bg-white dark:bg-slate-800'}`}>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div className={`w-10 h-8 flex items-center justify-center rounded ${isSelected ? 'bg-white/80 dark:bg-slate-800' : 'bg-slate-100 dark:bg-slate-700/50'}`}>
                <Icon className={`w-6 h-6 ${isSelected ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`} accentClass={isSelected ? 'text-emerald-400' : 'text-amber-400'} />
            </div>
            <span className={`font-medium text-xs ${isSelected ? 'text-emerald-900 dark:text-emerald-100' : 'text-slate-700 dark:text-slate-200'}`}>{type}</span>
        </div>
      </button>
    );
  };
  const renderCounter = (label: string, value: number, onChange: (val: number) => void, Icon: React.ElementType) => (
    <div className="flex-1">
        <label className={SECTION_LABEL_CLASS}>{label}</label>
        <div className="flex items-center gap-2">
            <div className="w-10 h-10 flex-shrink-0 flex items-center justify-center bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm"><Icon className="w-6 h-6" accentClass="text-amber-400" /></div>
            <div className="flex-grow flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg overflow-hidden p-1">
                <button onClick={() => onChange(Math.max(0, value - 1))} className="w-8 h-8 flex items-center justify-center bg-white dark:bg-slate-700 rounded text-slate-500 hover:text-emerald-600">-</button>
                <div className="flex-1 flex items-center justify-center font-bold text-sm text-slate-800 dark:text-white">{value === 0 ? 'Any' : `${value}+`}</div>
                <button onClick={() => onChange(value + 1)} className="w-8 h-8 flex items-center justify-center bg-white dark:bg-slate-700 rounded text-slate-500 hover:text-emerald-600">+</button>
            </div>
        </div>
    </div>
  );
  const renderIconToggle = (label: string, value: string, onChange: (val: string) => void, Icon: React.ElementType) => (
      <div>
          <label className={SECTION_LABEL_CLASS}>{label}</label>
          <div className="flex bg-slate-100 dark:bg-slate-800 rounded-lg p-1 gap-1">
              {['Any', 'Yes', 'No'].map((opt) => (
                  <button key={opt} onClick={() => onChange(opt)} className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-all ${value === opt ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm ring-1 ring-emerald-500/20' : 'text-slate-500 dark:text-slate-400'}`}>
                      {opt === 'Yes' && <Icon className="w-3 h-3" accentClass="text-emerald-400" />}{opt}
                  </button>
              ))}
          </div>
      </div>
  );

  return (
    <div className="flex min-h-[calc(100svh-64px)] flex-col bg-slate-50 dark:bg-slate-950 lg:h-[calc(100vh-64px)] lg:flex-row lg:overflow-hidden animate-fade-in relative">
        {isLoading && (
              <div className="absolute inset-0 z-[9999] flex items-center justify-center bg-white/90 dark:bg-slate-950/90 backdrop-blur">
                <div className="flex flex-col items-center gap-6 animate-fade-in">

                  {/* Pulsing Ring */}
                  <div className="relative">
                    <div className="w-16 h-16 rounded-full border-4 border-pink-200 animate-ping absolute inset-0" />
                    <div className="w-16 h-16 rounded-full border-4 border-pink-500 border-t-transparent animate-spin relative" />
                  </div>

                  {/* Text */}
                  <div className="text-center">
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300 tracking-wide">
                      Loading your Inventory
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Analyzing available records…
                    </p>
                  </div>
                </div>
              </div>
            )}


        {/* LEFT PANEL: Results List Only */}

        <div className={`${mobilePane === 'map' ? 'hidden' : 'flex'} w-full min-h-0 flex-1 lg:flex lg:flex-none lg:w-[420px] flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl z-10`}>
            {/* Header */}
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 z-20">
                 <div className="flex justify-between items-center gap-3">
                    <h2 className="text-lg font-bold font-serif text-slate-900 dark:text-white">Properties Found</h2>
                    <span className="text-xs font-medium bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full">{visibleInventory.length} visible</span>
                 </div>
                 <button
                    onClick={() => onOpenFilteredList?.(visibleInventory)}
                    disabled={visibleInventory.length === 0}
                    className="mt-3 w-full rounded-xl bg-emerald-600 text-white px-4 py-2.5 text-sm font-semibold shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                 >
                    Open Detailed List View
                 </button>
                 <div className="mt-3 grid grid-cols-2 gap-2 lg:hidden" aria-label="Mobile inventory view switcher">
                    <button type="button" onClick={() => setMobilePane('list')} className={`rounded-xl px-3 py-2 text-xs font-black transition ${mobilePane === 'list' ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>List</button>
                    <button type="button" onClick={() => setMobilePane('map')} className={`rounded-xl px-3 py-2 text-xs font-black transition ${mobilePane === 'map' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>Map Search</button>
                 </div>
            </div>

            {/* List */}
            <div className="min-h-0 flex-1 overflow-y-auto custom-scrollbar p-3 sm:p-4 bg-white dark:bg-slate-900">
                <div className="space-y-4">
                    {visibleInventory.map(item => (
                        <div
                            key={item.id}
                            onClick={() => {
                              const community = COMMUNITIES.find(c => c.id === item.communityId);
                              if (community) onSelectCommunity?.(community, item.id);
                            }}
                            className="group relative bg-white dark:bg-slate-800 p-5 rounded-2xl dark:border-slate-800 shadow-sm hover:shadow-xl hover:shadow-emerald-900/5 hover:border-emerald-500/50 transition-all duration-300 cursor-pointer"
                        >
                            <div className="flex justify-between items-start mb-1">
                                <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400 mb-2 block">
                                    {COMMUNITIES.find(c => c.id === item.communityId)?.name}
                                </span>
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={(event) => {
                                            event.stopPropagation();
                                            onToggleFavorite?.(item.id, 'INVENTORY');
                                        }}
                                        className="p-1.5 rounded-full hover:bg-rose-100 dark:hover:bg-rose-900/30 transition-colors"
                                        title="Add to favorites"
                                    >
                                        <Heart strokeWidth={3.00}
                                            className={`w-5 h-5 text-rose-600 ${favoriteKeySet?.has(`INVENTORY:${item.id}`) ? 'fill-rose-500' : 'fill-transparent'}`}
                                        />
                                    </button>
                                    <span className={propertyStatusBadgeClass(item.status, 'px-3 py-1 text-[12px]')}>
                                        {formatPropertyStatusLabel(item.status)}
                                    </span>
                                </div>
                            </div>
                            <h4 className="flex items-center gap-2 font-serif font-bold text-lg text-slate-900 dark:text-white mb-1 group-hover:text-emerald-600 transition-colors">
                              <span>{item.address}</span>
                              <PropertyClassBadge propertyClass={item.propertyClass} />
                            </h4>

                            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-5">
                               {item.buildingType}
                            </p>

                            {/*// --- Icons ---*/}

                            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                                    <div className="flex items-center bg-slate-100/50 dark:bg-white px-2.5 py-1.5 rounded-lg border dark:border-slate-100">
                                        <BedDouble className="w-3.5 h-3.5 text-slate-500 dark:text-black mr-1.5" />
                                        <span className="text-xs font-bold text-slate-700 dark:text-black">  {item.beds ?? '—'}</span>
                                    </div>
                                    <div className="flex items-center bg-slate-100/50 dark:bg-white px-2.5 py-1.5 rounded-lg border dark:border-slate-100">
                                        <Bath className="w-3.5 h-3.5 text-slate-500 dark:text-black mr-1.5" />
                                        <span className="text-xs font-bold text-slate-700 dark:text-black">{item.baths ?? '—'}</span>
                                    </div>
                                    <div className="flex items-center bg-slate-100/50 dark:bg-white px-2.5 py-1.5 rounded-lg border dark:border-slate-100">
                                        <Ruler className="w-3.5 h-3.5 text-slate-500 dark:text-black mr-1.5" />
                                        <span className="text-xs font-bold text-slate-700 dark:text-black">{formatValue(item.size)}</span>
                                    </div>
                                </div>

                                <div className="text-right">
                                    <span className="block text-lg font-bold text-slate-900 dark:text-white tracking-tight">{formatPrice(item.listPrice)}</span>
                                    <div className="mt-1 flex justify-end"><PriceDeltaBadge item={item} /></div>
                                </div>
                            </div>
                        </div>
                    ))}
                    {visibleInventory.length === 0 && (
                        <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                            <svg className="w-12 h-12 mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                            <p className="text-sm">No properties found matching your criteria.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>

        {/* RIGHT PANEL: Map */}
        <div className={`${mobilePane === 'map' ? 'block' : 'hidden'} min-h-[calc(100svh-64px)] flex-1 relative bg-slate-100 dark:bg-slate-900 lg:block lg:min-h-0`}>
            <button type="button" onClick={() => setMobilePane('list')} className="absolute left-4 top-4 z-[600] rounded-full bg-white/95 px-4 py-2 text-xs font-black text-slate-700 shadow-xl ring-1 ring-slate-200 backdrop-blur lg:hidden dark:bg-slate-900/95 dark:text-white dark:ring-slate-700">← Results</button>
            {isLoaded && (

              <GoogleMap
                mapContainerClassName="absolute inset-0 z-0"
                options={{
                    minZoom: 8,
                    maxZoom: 20,
                  streetViewControl: false,
                  mapTypeControl: true,
                  fullscreenControl: true,
                    gestureHandling: "greedy",
                    disableDoubleClickZoom: drawingMode === 'polygon',
                    zoomControl: true,
                    clickableIcons: false,
                    draggableCursor: drawingMode ? 'crosshair' : undefined,
                                }}
  onLoad={(map) => {
    mapRef.current = map;
    map.setCenter({ lat: 53.5, lng: -113.55 });
    map.setZoom(10);
    syncVisibleMapBounds();
  }}
  onIdle={syncVisibleMapBounds}
  onClick={handleMapClick}
  onMouseMove={handleMapMouseMove}
  onDblClick={finishPolygonDrawing}
              >
                {drawingMode && (
                  <Polygon
                    paths={drawingPath}
                    onLoad={(polygon) => {
                      drawingPreviewRef.current = polygon;
                    }}
                    onUnmount={() => {
                      drawingPreviewRef.current = null;
                    }}
                    options={{
                      fillColor: "#10b981",
                      fillOpacity: 0.15,
                      strokeColor: "#059669",
                      strokeWeight: 2,
                      clickable: false,
                    }}
                  />
                )}

                {drawnPolygon && (
                  <Polygon
                    paths={drawnPolygon}
                    options={{
                      fillColor: "#10b981",
                      fillOpacity: 0.35,
                      strokeColor: "#059669",
                      strokeWeight: 3,
                    }}
                  />
                )}

                {inventoryMapPins.map((pin) => {
                  if (pin.count > 1) {
                    return (
                      <Marker
                        key={`cluster-${pin.id}`}
                        position={{ lat: pin.lat, lng: pin.lng }}
                        optimized={true}
                        title={`${pin.count} matching properties`}
                        icon={{
                          path: google.maps.SymbolPath.CIRCLE,
                          scale: Math.min(30, 18 + Math.log(pin.count + 1) * 4),
                          fillColor: '#059669',
                          fillOpacity: 0.96,
                          strokeColor: '#ffffff',
                          strokeWeight: 4,
                        }}
                        label={{
                          text: String(pin.count),
                          color: '#ffffff',
                          fontSize: '13px',
                          fontWeight: '900',
                        }}
                        onClick={() => {
                          mapRef.current?.panTo({ lat: pin.lat, lng: pin.lng });
                          mapRef.current?.setZoom(Math.min((mapRef.current?.getZoom() ?? mapZoom) + 2, 20));
                        }}
                      />
                    );
                  }

                  const item = pin.items[0];
                  return (
                    <Marker
                      key={item.id}
                      position={{ lat: item.lat, lng: item.lng }}
                      optimized={true}
                      onMouseOver={() => openPinPreview(item.id)}
                      onMouseOut={scheduleClosePinPreview}
                      onClick={() => {
                        const community = COMMUNITIES.find(c => c.id === item.communityId);
                        if (community) {
                          onSelectCommunity?.(community, item.id);
                          mapRef.current?.panTo({ lat: item.lat, lng: item.lng });
                          mapRef.current?.setZoom(16);
                        }
                      }}
                    />
                  );
                })}
{hoveredPinId &&
  (() => {
    const item = filteredInventory.find(
      (pin) => pin.id === hoveredPinId
    );

    if (!item) return null;

    return (
      <InfoWindow
        position={{ lat: item.lat, lng: item.lng }}
        options={{
          disableAutoPan: true,
          pixelOffset: new google.maps.Size(0, -8),
        }}
        onCloseClick={() => setHoveredPinId(null)}
      >
        <div
          onMouseEnter={() => openPinPreview(item.id)}
          onMouseLeave={scheduleClosePinPreview}
          className="w-[250px] overflow-hidden rounded-xl bg-white text-slate-900"
        >
          {/* Property heading */}
          <div className="border-b border-slate-100 px-3 py-3">
            <div className="flex items-start gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50">
                <MapPin className="h-4 w-4 text-emerald-600" />
              </div>

              <div className="min-w-0">
                <p className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-600">
                  {item.communityName || 'Community'}
                </p>

                <p className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug text-slate-900">
                  {item.address}
                </p>
              </div>
            </div>
          </div>

          {/* Property details */}
          <div className="grid grid-cols-3 divide-x divide-slate-100 px-2 py-3">
            <div className="flex flex-col items-center gap-1">
              <BedDouble className="h-4 w-4 text-slate-400" />
              <span className="text-xs font-bold text-slate-700">
                {item.beds ?? '—'}
              </span>
              <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                Beds
              </span>
            </div>

            <div className="flex flex-col items-center gap-1">
              <Bath className="h-4 w-4 text-slate-400" />
              <span className="text-xs font-bold text-slate-700">
                {item.baths ?? '—'}
              </span>
              <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                Baths
              </span>
            </div>

            <div className="flex flex-col items-center gap-1">
              <Maximize2 className="h-4 w-4 text-slate-400" />
              <span className="text-xs font-bold text-slate-700">
                {item.size ? item.size.toLocaleString() : '—'}
              </span>
              <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                Sq. ft.
              </span>
            </div>
          </div>

          {/* Price */}
          <div className="flex items-center justify-between bg-slate-950 px-3 py-2.5">
            <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">
              List price
            </span>

            <span className="text-base font-black tracking-tight text-white">
              {formatPrice(item.listPrice)}
            </span>
          </div>
        </div>
      </InfoWindow>
    );
  })()}
              </GoogleMap>


            )}

            <div className="absolute bottom-8 left-6 z-[500] flex flex-col gap-3">
              <button
                onClick={() => { setDrawingMode('polygon'); setDrawingPath([]); updateDrawingPreview([]); }}
                className="group flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-xl border border-slate-200 hover:bg-emerald-600 hover:text-white transition-all hover:scale-105"
              >
                <Pentagon className="w-5 h-5" />
                <span className="text-xs font-bold uppercase tracking-widest">Draw Area</span>
              </button>

              <button
                onClick={() => { setDrawingMode('rectangle'); setDrawingPath([]); updateDrawingPreview([]); }}
                className="group flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-xl border border-slate-200 hover:bg-emerald-600 hover:text-white transition-all hover:scale-105"
              >
                <Square className="w-5 h-5" />
                <span className="text-xs font-bold uppercase tracking-widest">Draw Box</span>
              </button>

              {drawingMode === 'polygon' && (
                <button
                  onClick={finishPolygonDrawing}
                  disabled={drawingPath.length < 3}
                  className="group flex items-center gap-3 rounded-2xl bg-emerald-600 px-4 py-3 shadow-xl border border-emerald-700 text-white transition-all hover:scale-105 disabled:opacity-50 disabled:hover:scale-100"
                >
                  <span className="text-xs font-bold uppercase tracking-widest">Finish Area</span>
                </button>
              )}

              {drawingMode && (
                <button
                  onClick={cancelDrawing}
                  className="group flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-xl border border-slate-200 hover:bg-slate-700 hover:text-white transition-all hover:scale-105"
                >
                  <X className="w-5 h-5" />
                  <span className="text-xs font-bold uppercase tracking-widest">Cancel Draw</span>
                </button>
              )}

              <button
                onClick={() => {
                  setSearchArea(null);
                  setDrawnPolygon(null);
                  setDrawingMode(null);
                  setDrawingPath([]);
                }}
                className="group flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-xl border border-slate-200 hover:bg-rose-600 hover:text-white transition-all hover:scale-105"
              >
                <X className="w-5 h-5" />
                <span className="text-xs font-bold uppercase tracking-widest">Clear Area</span>
              </button>
            </div>
             {/* Legend Overlay */}
            {/* <div className="absolute top-4 right-4 z-[400] bg-white/90 dark:bg-slate-900/90 backdrop-blur border border-slate-200 dark:border-slate-700 p-3 rounded-xl shadow-lg">*/}
            {/*     <div className="flex items-center gap-3 mb-1">*/}
            {/*        <div className="w-2.5 h-2.5 rounded-full bg-[#10b981] shadow-sm"></div>*/}
            {/*        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Active</span>*/}
            {/*     </div>*/}
            {/*     <div className="flex flex-wrap items-center gap-2 sm:gap-3">*/}
            {/*         <div className="w-2.5 h-2.5 rounded-full bg-[#f59e0b] shadow-sm"></div>*/}
            {/*        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Pending</span>*/}
            {/*    </div>*/}
            {/*</div>*/}
        </div>

        {/* Floating Action Button (FAB) */}
        <button
            onClick={() => setIsFilterModalOpen(true)}
            className="fixed bottom-4 right-4 z-[500] w-14 h-14 sm:bottom-10 sm:right-10 sm:w-16 sm:h-16 bg-slate-900 dark:bg-emerald-600 text-white rounded-full shadow-2xl hover:scale-110 hover:shadow-emerald-500/20 active:scale-95 transition-all flex items-center justify-center group"
            title="Open Filters"
        >
            <svg className="w-7 h-7 group-hover:rotate-180 transition-transform duration-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg>
        </button>

        {/* Floating Filter Modal */}
        {isFilterModalOpen && (
            <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
                {/* Backdrop */}
                <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={() => setIsFilterModalOpen(false)}></div>

                {/* Modal Content */}
                <div className="relative flex max-h-[calc(100svh-1rem)] w-full max-w-3xl flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl animate-scale-in dark:border-slate-800 dark:bg-slate-900 sm:max-h-[85vh] sm:rounded-3xl">

                    {/* Header */}
                    <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:p-6">
                        <h2 className="text-2xl font-bold font-serif text-slate-900 dark:text-white">Filter Inventory</h2>
                        <button onClick={resetFilters} className="text-xs font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 uppercase tracking-widest bg-emerald-50 dark:bg-emerald-900/30 px-3 py-1.5 rounded-full transition-colors">
                            Reset Filters
                        </button>
                    </div>

                    {/* Scrollable Body */}
                    <div className="min-h-0 flex-1 overflow-y-auto p-4 custom-scrollbar sm:p-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">

                            {/* Left Column */}
                            <div className="space-y-8">
                                {/* Search */}
                                <div>
                                    <label className={SECTION_LABEL_CLASS}>Keywords</label>
                                    <div className="relative">
                                        <input type="text" placeholder="Search Address, Model..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-shadow" />
                                        <svg className="w-5 h-5 text-slate-400 absolute left-3 top-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                                    </div>
                                </div>

                                {/* Types */}
                                <div>
                                    <label className={SECTION_LABEL_CLASS}>Property Type</label>
                                    <div className="grid grid-cols-2 gap-3">
                                        {renderPropertyTypeCard('Single Family', IllustrationSingleFamily)}
                                        {renderPropertyTypeCard('Duplex', IllustrationDuplex)}
                                        {renderPropertyTypeCard('Townhouse', IllustrationTownhouse)}
                                        {renderPropertyTypeCard('Bungalow', IllustrationBungalow)}
                                        {renderPropertyTypeCard('Condo', IllustrationCondo)}
                                    </div>
                                </div>

                                {/* Features */}
                                <div>
                                    <label className={SECTION_LABEL_CLASS}>Features</label>
                                    <div className="grid grid-cols-2 gap-4">
                                        {renderIconToggle("Side Entry", sideEntryFilter, setSideEntryFilter, IconDoor)}
                                        <div>
                                            <label className={SECTION_LABEL_CLASS}>Landscaped</label>
                                            <select
                                                value={landscapedFilter}
                                                onChange={(event) => setLandscapedFilter(event.target.value)}
                                                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 shadow-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                                            >
                                                <option value="Any">Any</option>
                                                <option value="True">True</option>
                                                <option value="False">False</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Right Column */}
                            <div className="space-y-8">
                                {/* Price & Size */}
                                <div className="space-y-6">
                                    <div><label className={SECTION_LABEL_CLASS}>Price Range</label>
                                        <DualRangeWithInputs
                                          min={0}
                                          max={1200000}
                                          step={100}
                                          value={priceRange}
                                          onChange={setPriceRange}
                                          formatLabel={(v) => `$${(v / 1000).toFixed(0)}k`}
                                        />
                                    </div>
                                    <div><label className={SECTION_LABEL_CLASS}>Square Footage</label><DualRangeWithInputs
                                          min={0}
                                          max={5000}
                                          step={50}
                                          value={sqftRange}
                                          onChange={setSqftRange}
                                          unit=" SqFt"
                                        />
                                        </div>
                                </div>

                                {/* Rooms */}
                                <div className="space-y-4">
                                    {renderCounter("Bedrooms", minBeds, setMinBeds, IconBedLarge)}
                                    {renderCounter("Bathrooms", minBaths, setMinBaths, IconBathLarge)}
                                </div>

                                {/* Details */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className={SECTION_LABEL_CLASS}>Status</label>
                                        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm outline-none focus:border-emerald-500"><option value="All">All Statuses</option><option value="Active">Active</option><option value="Pending">Pending</option></select>
                                    </div>
                                    <div>
                                        <label className={SECTION_LABEL_CLASS}>Possession</label>
                                        <select value={possessionFilter} onChange={(e) => setPossessionFilter(e.target.value)} className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm outline-none focus:border-emerald-500"><option value="Any">Any Time</option><option value="Immediate">Immediate</option><option value="ShortTerm">&lt; 6 Months</option><option value="MediumTerm">6-12 Months</option><option value="LongTerm">12+ Months</option></select>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-900/50 sm:p-6 rounded-b-2xl sm:rounded-b-3xl">
                        <button
                            onClick={() => setIsFilterModalOpen(false)}
                            className="bg-slate-900 dark:bg-emerald-600 text-white px-8 py-3 rounded-xl font-bold shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all"
                        >
                            Apply Filters ({visibleInventory.length})
                        </button>
                    </div>
                </div>
            </div>
        )}
    </div>
  );
};