import React, { useState, useMemo, useEffect, useRef } from 'react';
import { COMMUNITIES, getCommunityClusterName } from '../constants';
import {Community, SalesItem} from '../types';
import { DateRangePicker } from './DateRangePicker';
import { FilterMultiSelect } from './FilterMultiSelect';
import {Bath, BedDouble, Heart, Ruler, MapPin, Pentagon, Square, X, CarFront, Clock3, ChartNoAxesCombined, CalendarDays, Search, DollarSign} from "lucide-react";
import {
  GoogleMap,
  useLoadScript,
  Marker,
  InfoWindow,
  Polygon,
} from "@react-google-maps/api";

const BedIcon = () => (
  <BedDouble className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mr-1.5" />
);

const BathIcon = () => (
  <Bath className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mr-1.5" />
);

const AreaIcon = () => (
  <Ruler className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mr-1.5" />
);

const formatCurrency = (value: number | null | undefined) => (typeof value === 'number' ? `$${value.toLocaleString('en-CA')}` : '—');

const isWithinMapBounds = (item: { lat: number; lng: number }, bounds: google.maps.LatLngBoundsLiteral | null) => {
  if (!bounds) return true;
  return item.lat <= bounds.north && item.lat >= bounds.south && item.lng <= bounds.east && item.lng >= bounds.west;
};



interface ExtendedSalesItem extends SalesItem {
    lat: number;
    lng: number;
    communityId: string;
}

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

// --- Custom Dual Range Slider Component ---
const DualRangeSlider = ({ min, max, value, onChange, formatLabel }: { 
  min: number, 
  max: number, 
  value: [number, number], 
  onChange: (val: [number, number]) => void, 
  formatLabel: (v: number) => string 
}) => {
  const [minVal, maxVal] = value;
  const range = useRef<HTMLDivElement>(null);
  const getPercent = (value: number) => Math.round(((value - min) / (max - min)) * 100);

  useEffect(() => {
    if (range.current) {
      const minPercent = getPercent(minVal);
      const maxPercent = getPercent(maxVal);
      range.current.style.left = `${minPercent}%`;
      range.current.style.width = `${maxPercent - minPercent}%`;
    }
  }, [minVal, maxVal, min, max]);

  return (
    <div className="relative w-full py-5 select-none">
       <div className="relative h-1.5 rounded-full bg-slate-200 dark:bg-slate-700">
          <div ref={range} className="absolute h-1.5 rounded-full bg-pink-500 z-10" />
       </div>
       <input type="range" min={min} max={max} value={minVal} onChange={(e) => onChange([Math.min(+e.target.value, maxVal - 1), maxVal])} className="absolute top-0 pointer-events-none appearance-none z-20 h-full w-full opacity-0 cursor-pointer [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:appearance-none" style={{ height: '0', top: '12px' }} />
       <div className="absolute top-2 w-5 h-5 bg-white border-2 border-pink-500 rounded-full shadow-md z-30 pointer-events-none -ml-2.5" style={{ left: `${getPercent(minVal)}%` }} />
       <input type="range" min={min} max={max} value={maxVal} onChange={(e) => onChange([minVal, Math.max(+e.target.value, minVal + 1)])} className="absolute top-0 pointer-events-none appearance-none z-20 h-full w-full opacity-0 cursor-pointer [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:appearance-none" style={{ height: '0', top: '12px' }} />
       <div className="absolute top-2 w-5 h-5 bg-white border-2 border-pink-500 rounded-full shadow-md z-30 pointer-events-none -ml-2.5" style={{ left: `${getPercent(maxVal)}%` }} />
       <div className="flex justify-between mt-3 text-xs font-bold text-slate-500 dark:text-slate-400"><span>{formatLabel(minVal)}</span><span>{formatLabel(maxVal)}</span></div>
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

const IconBedLarge = ({ className, accentClass }: { className?: string, accentClass?: string }) => (
  <svg className={className} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 24H28" /><path d="M4 14V24" /><path d="M28 14V24" /><path d="M4 16H28V20H4V16Z" /><path d="M6 16V12C6 9.79086 7.79086 8 10 8H13C14.6569 8 16 9.34315 16 11V16" /><rect x="8" y="10" width="6" height="4" className={accentClass} stroke="none" fill="currentColor" />
  </svg>
);

const IconBathLarge = ({ className, accentClass }: { className?: string, accentClass?: string }) => (
  <svg className={className} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 18H28C28 23.5228 23.5228 28 18 28H14C8.47715 28 4 23.5228 4 18Z" /><path d="M24 18V8" /><path d="M24 8L20 10" /><path d="M8 18V16" /><rect x="6" y="18" width="6" height="6" className={accentClass} stroke="none" fill="currentColor" /><path d="M20 13L19 15" className={accentClass} /><path d="M22 14L21 16" className={accentClass} />
  </svg>
);

const IconDoor = ({ className, accentClass }: { className?: string, accentClass?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M13 22H5V4H19V10" /><path d="M19 16L22 19L19 22" /><path d="M11 22V4" /><path d="M13 4H5" /><circle cx="16" cy="14" r="1" className={accentClass} fill="currentColor" stroke="none" /><path d="M15 19H22" />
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

const formatValue = (value: number | null | undefined) => {
  if (value === null || value === undefined) return '—';
  return `${value.toLocaleString('en-CA')}`;
};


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
const DOMClassBadge = ({ dom }: { dom?: number | null }) => {
  if (dom == null) return null;

return (
  <span
    className="inline-flex h-5 min-w-5 items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-1.5 text-[10px] font-black leading-none text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
    title={`Days on Market: ${dom}`}
    aria-label={`Days on Market: ${dom}`}
  >
    <span>DOM:</span>
    <span>{dom}</span>
  </span>
);
};

type SalesSearchFilterViewProps = {
  analyticsData: Record<string, SalesItem[]>;
  onSelectCommunity: (c: Community, propertyId?: string) => void;
  onOpenFilteredList?: (properties: SalesItem[]) => void;
  favoriteKeySet?: Set<string>;
  onToggleFavorite?: (propertyId: string, dashboardType: 'ANALYTICS') => void;
};

export const SalesSearchFilterView: React.FC<SalesSearchFilterViewProps> = ({ analyticsData, onSelectCommunity, onOpenFilteredList, favoriteKeySet, onToggleFavorite }) => {
    // --- UI State ---
    const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [mobilePane, setMobilePane] = useState<'list' | 'map'>('list');
    const [searchTerm, setSearchTerm] = useState('');
    const [drawnPolygon, setDrawnPolygon] = useState<{ lat: number; lng: number }[] | null>(null);
    const [drawingMode, setDrawingMode] = useState<'polygon' | 'rectangle' | null>(null);
    const [drawingPath, setDrawingPath] = useState<{ lat: number; lng: number }[]>([]);
    const drawingPreviewRef = useRef<google.maps.Polygon | null>(null);
    const { isLoaded } = useLoadScript({
      googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY,
      libraries: GOOGLE_LIBRARIES,
    });

    // --- Filter States ---
    const [minPrice, setMinPrice] = useState('');
    const [maxPrice, setMaxPrice] = useState('');
    const [areaRange, setAreaRange] = useState<[number, number]>([0, 5000]);
    const [statusFilter, setStatusFilter] = useState<string[]>([]);
    const [propertyTypeFilter, setPropertyTypeFilter] = useState<string[]>([]);
    const [garageTypeFilter, setGarageTypeFilter] = useState<string[]>([]);
    const [bedFilter, setBedFilter] = useState<number[]>([]);
    const [bathFilter, setBathFilter] = useState<number[]>([]);
    const [sideEntryFilter, setSideEntryFilter] = useState<'Any' | 'Yes' | 'No'>('Any');
    const [propertyStyleFilter, setPropertyStyleFilter] = useState<string[]>([]);
    const [propertyClassFilter, setPropertyClassFilter] = useState<string[]>([]);
    const [denLevelFilter, setDenLevelFilter] = useState<string[]>([]);
    const [basementFilter, setBasementFilter] = useState<string[]>([]);
    const [yearBuiltFilter, setYearBuiltFilter] = useState<number[]>([]);
    const [zeroLotLineFilter, setZeroLotLineFilter] = useState<'Any' | 'Yes' | 'No'>('Any');
    const [landscapedFilter, setLandscapedFilter] = useState<'Any' | 'Yes' | 'No'>('Any');
    const [dateRange, setDateRange] = useState<{ from?: Date; to?: Date }>({});
    const [searchArea, setSearchArea] = useState<{ lat: number, lng: number }[] | null>(null);

    const [isLoading, setIsLoading] = useState(true);
    const [geocodedSales, setGeocodedSales] = useState<ExtendedSalesItem[]>([]);

    const allSales = useMemo(() => {
      const items: (SalesItem & { communityId: string; communityName: string })[] = [];

      Object.entries(analyticsData).forEach(
        ([communityName, records]: [string, SalesItem[]]) => {
          const community = COMMUNITIES.find(c => c.name === communityName);
          if (!community) return;

          records
            .filter(r => r.status === 'Sold' && typeof r.soldPrice === 'number')
            .forEach((r) => {
              items.push({
                ...r,
                communityId: community.id,
                communityName: community.name,
              });
            });
        }
      );

      return items;
    }, [analyticsData]);

    const filterOptions = useMemo(() => ({
      statuses: [...new Set(allSales.map(item => item.status).filter(Boolean))].sort(),
      types: [...new Set(allSales.map(item => item.buildingType).filter(Boolean))].sort(),
      garages: [...new Set(allSales.map(item => item.garageType || 'Not specified'))].sort(),
      beds: [...new Set(allSales.map(item => item.beds).filter((v): v is number => v !== null))].sort((a,b) => a-b),
      baths: [...new Set(allSales.map(item => item.baths).filter((v): v is number => v !== null))].sort((a,b) => a-b),
      styles: [...new Set(allSales.map(item => item.propertyStyle).filter((v): v is string => Boolean(v)))].sort(),
      propertyClasses: [...new Set(allSales.map(item => item.propertyClass).filter((v): v is string => Boolean(v)))].sort(),
      denLevels: [...new Set(allSales.map(item => item.denLevel).filter((v): v is string => Boolean(v)))].sort(),
      basements: [...new Set(allSales.map(item => [item.basement, item.basementDevelopment].filter(Boolean).join(' • ')).filter(Boolean))].sort(),
      yearsBuilt: [...new Set(allSales.map(item => item.yearBuilt).filter((v): v is number => v != null))].sort((a,b) => b-a),
    }), [allSales]);

    useEffect(() => {
      if (!isLoaded || allSales.length === 0) return;

      const geocoder = new google.maps.Geocoder();
      let cancelled = false;

      const runGeocoding = async () => {
        setIsLoading(true);

        const results: ExtendedSalesItem[] = [];

        for (const item of allSales) {
        const city = COMMUNITY_CITY_MAP[item.communityId] || "Edmonton";

        const fullAddress = `${item.address}, ${item.communityName}, ${city}, AB, Canada`;
        const cacheKey = `sales-geo:${fullAddress}`;

          const cached = localStorage.getItem(cacheKey);

          if (cached) {
            const coords = JSON.parse(cached);

            results.push({
              ...item,
              community: item.communityName,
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
              community: item.communityName,
              ...coords,
            });
          } catch (error) {
            console.warn("Geocode failed:", fullAddress, error);
          }
        }

        if (!cancelled) {
          setGeocodedSales(results);
          setIsLoading(false);
        }
      };

      runGeocoding();

      return () => {
        cancelled = true;
      };
    }, [isLoaded, allSales]);


    const filtered = useMemo(() => geocodedSales.filter(item => {
      if (searchTerm && ![item.address, item.community].some(value => value.toLowerCase().includes(searchTerm.toLowerCase()))) return false;
      if (statusFilter.length && !statusFilter.includes(item.status)) return false;
      if (propertyTypeFilter.length && !propertyTypeFilter.includes(item.buildingType)) return false;
      if (garageTypeFilter.length && !garageTypeFilter.includes(item.garageType || 'Not specified')) return false;
      const price = Number(item.soldPrice) || 0;
      if (minPrice && price < Number(minPrice)) return false;
      if (maxPrice && price > Number(maxPrice)) return false;
      const size = Number(item.size) || 0;
      if (size < areaRange[0] || size > areaRange[1]) return false;
      if (bedFilter.length && (item.beds === null || !bedFilter.includes(item.beds))) return false;
      if (bathFilter.length && (item.baths === null || !bathFilter.includes(item.baths))) return false;
      if (sideEntryFilter === 'Yes' && item.separateEntrance !== true) return false;
      if (sideEntryFilter === 'No' && item.separateEntrance === true) return false;
      if (propertyStyleFilter.length && (!item.propertyStyle || !propertyStyleFilter.includes(item.propertyStyle))) return false;
      if (propertyClassFilter.length && (!item.propertyClass || !propertyClassFilter.includes(item.propertyClass))) return false;
      if (denLevelFilter.length && (!item.denLevel || !denLevelFilter.includes(item.denLevel))) return false;
      if (basementFilter.length && !basementFilter.includes([item.basement, item.basementDevelopment].filter(Boolean).join(' • '))) return false;
      if (yearBuiltFilter.length && (item.yearBuilt == null || !yearBuiltFilter.includes(item.yearBuilt))) return false;
      if (zeroLotLineFilter === 'Yes' && item.zeroLotLine !== true) return false;
      if (zeroLotLineFilter === 'No' && item.zeroLotLine === true) return false;
      const isLandscaped = ['true', 'yes', 'y', '1'].includes(String(item.landscaped ?? '').toLowerCase());
      if (landscapedFilter === 'Yes' && !isLandscaped) return false;
      if (landscapedFilter === 'No' && isLandscaped) return false;
      if (dateRange.from || dateRange.to) {
        const soldDate = item.soldDate ? new Date(item.soldDate) : null;
        if (!soldDate || (dateRange.from && soldDate < dateRange.from) || (dateRange.to && soldDate > dateRange.to)) return false;
      }
      if (searchArea && !isPointInPolygon({ lat: item.lat, lng: item.lng }, searchArea)) return false;
      return true;
    }), [searchTerm, geocodedSales, minPrice, maxPrice, areaRange, statusFilter, propertyTypeFilter, garageTypeFilter, bedFilter, bathFilter, sideEntryFilter, propertyStyleFilter, propertyClassFilter, denLevelFilter, basementFilter, yearBuiltFilter, zeroLotLineFilter, landscapedFilter, dateRange, searchArea]);


    const resetFilters = () => {
        setSearchTerm(''); setMinPrice(''); setMaxPrice(''); setAreaRange([0, 5000]);
        setStatusFilter([]); setPropertyTypeFilter([]); setGarageTypeFilter([]);
        setBedFilter([]); setBathFilter([]); setSideEntryFilter('Any'); setPropertyStyleFilter([]);
        setPropertyClassFilter([]); setDenLevelFilter([]); setBasementFilter([]); setYearBuiltFilter([]);
        setZeroLotLineFilter('Any'); setLandscapedFilter('Any'); setDateRange({});
        setSearchArea(null); setDrawnPolygon(null); setDrawingMode(null); setDrawingPath([]);
    };


    const mapRef = useRef<google.maps.Map | null>(null);
    const [mapBounds, setMapBounds] = useState<google.maps.LatLngBoundsLiteral | null>(null);
    const [hoveredPinId, setHoveredPinId] = useState<string | null>(null);
    const hoverCloseTimerRef = useRef<number | null>(null);
    const boundsSyncFrameRef = useRef<number | null>(null);
    const visibleSales = useMemo(() => filtered.filter(item => isWithinMapBounds(item, mapBounds)), [filtered, mapBounds]);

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

    useEffect(() => {
      (window as any).selectSalesProperty = (
        communityId: string,
        propertyId?: string
      ) => {
        const community = COMMUNITIES.find((c) => c.id === communityId);
        if (community) onSelectCommunity(community, propertyId);
      };

      return () => {
        delete (window as any).selectSalesProperty;
      };
    }, [onSelectCommunity]);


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
                      Loading Market Intelligence
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Analyzing records…
                    </p>
                  </div>
                </div>
              </div>
            )}


            <div className={`${mobilePane === 'map' ? 'hidden' : 'flex'} w-full min-h-0 flex-1 lg:flex lg:flex-none lg:w-[420px] flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl z-10`}>
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 z-20">
                     <div className="flex justify-between items-center gap-3">
                        <h2 className="text-lg font-bold font-serif text-slate-900 dark:text-white">Analytics</h2>
                        <span className="text-xs font-medium bg-pink-100 dark:bg-pink-900 text-pink-700 dark:text-pink-300 px-2 py-0.5 rounded-full">{visibleSales.length} visible</span>
                     </div>
                     <button
                        onClick={() => onOpenFilteredList?.(visibleSales as SalesItem[])}
                        disabled={visibleSales.length === 0}
                        className="mt-3 w-full rounded-xl bg-pink-600 text-white px-4 py-2.5 text-sm font-semibold shadow-sm transition hover:bg-pink-700 disabled:cursor-not-allowed disabled:opacity-50"
                     >
                        Open Detailed List View
                     </button>
                     <div className="mt-3 grid grid-cols-2 gap-2 lg:hidden" aria-label="Mobile analytics view switcher">
                        <button type="button" onClick={() => setMobilePane('list')} className={`rounded-xl px-3 py-2 text-xs font-black transition ${mobilePane === 'list' ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>List</button>
                        <button type="button" onClick={() => setMobilePane('map')} className={`rounded-xl px-3 py-2 text-xs font-black transition ${mobilePane === 'map' ? 'bg-pink-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>Map Search</button>
                     </div>
                </div>

            <div className="min-h-0 flex-1 overflow-y-auto custom-scrollbar bg-slate-100/70 p-3 sm:p-4 dark:bg-slate-950">
              <div className="space-y-3">
                {visibleSales.map(item => (
                  <div
                    key={item.id}
                    onClick={() => {
                      const community = COMMUNITIES.find(c => c.id === item.communityId);
                      if (community) {
                        onSelectCommunity(community, item.id);
                        mapRef.current?.panTo({ lat: item.lat, lng: item.lng });
                        mapRef.current?.setZoom(16);
                      }
                    }}
                    className="group relative cursor-pointer rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-xl hover:shadow-slate-200/70 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-pink-500/50 dark:hover:shadow-black/30"
                  >
                    <div className="mb-1 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="mb-1 block text-[10px] font-black uppercase tracking-[0.18em] text-pink-600 dark:text-pink-400">
                          {item.community}
                        </span>

                          <h4 className="flex items-center gap-2 font-serif font-bold text-m text-slate-900 dark:text-white mb-1 group-hover:text-emerald-600 transition-colors">
                              <span>{item.address}</span>
                              <PropertyClassBadge propertyClass={item.propertyClass} />
                          </h4>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          onClick={(event) => {
                            event.stopPropagation();
                            onToggleFavorite?.(item.id, 'ANALYTICS');
                          }}
                          className="rounded-full p-1.5 text-rose-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-500/10"
                          title="Add to favorites"
                        >
                          <Heart
                            className={`h-5 w-5 ${favoriteKeySet?.has(`ANALYTICS:${item.id}`) ? 'fill-rose-500' : 'fill-transparent'}`}
                          />
                        </button>

                        <span className="inline-flex items-center rounded-full bg-[#ef4444] px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-white dark:border-slate-700">
                          Sold
                        </span>
                      </div>
                    </div>

                    <div className="mb-4 grid gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        {item.buildingType}

                      </div>


                      {/*<div className="flex flex-wrap items-center gap-x-4 gap-y-2">*/}
                      {/*  <span>{item.garageType}</span>*/}
                      {/*</div>*/}
                    </div>

                    <div className="flex flex-col gap-2 border-slate-100 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800">
                      <div className="flex flex-wrap items-center gap-2">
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

                      <div className="text-left sm:text-right">
                        <span className="block text-[11px] font-bold text-slate-400 line-through decoration-slate-400/70">
                          {typeof item.listPrice === 'number' ? `$${item.listPrice.toLocaleString()}` : '—'}
                        </span>
                        <span className="block text-xl font-black tracking-tight text-slate-950 dark:text-white">
                          {typeof item.soldPrice === 'number' ? `$${item.soldPrice.toLocaleString()}` : '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}

                {visibleSales.length === 0 && (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/70 py-16 text-slate-400 dark:border-slate-700 dark:bg-slate-900/60">
                    <svg className="mb-4 h-12 w-12 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                    </svg>
                    <p className="text-sm font-medium">No records found matching your criteria.</p>
                  </div>
                )}
              </div>
            </div>
            </div>

            <div className={`${mobilePane === 'map' ? 'block' : 'hidden'} min-h-[calc(100svh-64px)] flex-1 relative bg-slate-100 dark:bg-slate-900 lg:block lg:min-h-0`}>
                <button type="button" onClick={() => setMobilePane('list')} className="absolute left-4 top-4 z-[600] rounded-full bg-white/95 px-4 py-2 text-xs font-black text-slate-700 shadow-xl ring-1 ring-slate-200 backdrop-blur lg:hidden dark:bg-slate-900/95 dark:text-white dark:ring-slate-700">← Results</button>
                {isLoaded && (
                  <GoogleMap
                    mapContainerClassName="absolute inset-0 z-0"
                    options={{
                      minZoom: 8,
                      maxZoom: 20,
                      streetViewControl: true,
                      mapTypeControl: true,
                      fullscreenControl: true,
                      gestureHandling: "greedy",
                      disableDoubleClickZoom: drawingMode === "polygon",
                      zoomControl: true,
                      clickableIcons: false,
                      draggableCursor: drawingMode ? "crosshair" : undefined,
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
                          fillColor: "#ec4899",
                          fillOpacity: 0.15,
                          strokeColor: "#db2777",
                          strokeWeight: 2,
                          clickable: false,
                        }}
                      />
                    )}

                    {drawnPolygon && (
                      <Polygon
                        paths={drawnPolygon}
                        options={{
                          fillColor: "#ec4899",
                          fillOpacity: 0.35,
                          strokeColor: "#db2777",
                          strokeWeight: 3,
                        }}
                      />
                    )}

                    {filtered.map((item) => (
                      <Marker
                        key={item.id}
                        position={{ lat: item.lat, lng: item.lng }}
                        optimized={true}
                        onMouseOver={() => openPinPreview(item.id)}
                        onMouseOut={scheduleClosePinPreview}
                        onClick={() => {
                          const community = COMMUNITIES.find(c => c.id === item.communityId);
                          if (community) {
                            onSelectCommunity(community, item.id);
                            mapRef.current?.panTo({ lat: item.lat, lng: item.lng });
                            mapRef.current?.setZoom(16);
                          }
                        }}
                      />
                    ))}
                    {hoveredPinId && (() => {
                      const item = filtered.find((pin) => pin.id === hoveredPinId);
                      if (!item) return null;
                      return (
                        <InfoWindow position={{ lat: item.lat, lng: item.lng }} options={{ disableAutoPan: true }} onCloseClick={() => setHoveredPinId(null)}>
                          <div onMouseEnter={() => openPinPreview(item.id)} onMouseLeave={scheduleClosePinPreview} className="min-w-[240px] max-w-[280px] rounded-2xl bg-white p-1 text-slate-900">
                            <div className="mb-2 flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 text-pink-600" /><div><p className="text-[10px] font-black uppercase tracking-[0.16em] text-pink-600">{item.community}</p><p className="text-sm font-bold leading-snug">{item.address}</p></div></div>
                            <div className="grid grid-cols-4 gap-2 text-xs"><span className="rounded-lg bg-slate-50 px-2 py-1.5 font-bold">🛏 {item.beds ?? '—'}</span><span className="rounded-lg bg-slate-50 px-2 py-1.5 font-bold">🛁 {item.baths ?? '—'}</span><span className="rounded-lg bg-slate-50 px-2 py-1.5 font-bold">📐 {item.size ?? '—'}</span><span className="rounded-lg bg-slate-50 px-2 py-1.5 font-bold">⏱ {item.dom ?? '—'}</span></div>
                            <div className="mt-2 grid grid-cols-2 gap-2"><div className="rounded-xl bg-slate-100 px-3 py-2"><p className="text-[9px] font-black uppercase tracking-widest text-slate-500">List</p><p className="text-sm font-black">{formatCurrency(item.listPrice)}</p></div><div className="rounded-xl bg-pink-600 px-3 py-2 text-white"><p className="text-[9px] font-black uppercase tracking-widest text-pink-100">Sold</p><p className="text-sm font-black">{formatCurrency(item.soldPrice)}</p></div></div>
                          </div>
                        </InfoWindow>
                      );
                    })()}
                  </GoogleMap>
                )}
                <div className="absolute bottom-8 left-6 z-[500] flex flex-col gap-3">
                  <button
                    onClick={() => { setDrawingMode('polygon'); setDrawingPath([]); updateDrawingPreview([]); }}
                    className="group flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-xl border border-slate-200 hover:bg-pink-600 hover:text-white transition-all hover:scale-105"
                  >
                    <Pentagon className="w-5 h-5" />
                    <span className="text-xs font-bold uppercase tracking-widest">Draw Area</span>
                  </button>

                  <button
                    onClick={() => { setDrawingMode('rectangle'); setDrawingPath([]); updateDrawingPreview([]); }}
                    className="group flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-xl border border-slate-200 hover:bg-pink-600 hover:text-white transition-all hover:scale-105"
                  >
                    <Square className="w-5 h-5" />
                    <span className="text-xs font-bold uppercase tracking-widest">Draw Box</span>
                  </button>

                  {drawingMode === 'polygon' && (
                    <button
                      onClick={finishPolygonDrawing}
                      disabled={drawingPath.length < 3}
                      className="group flex items-center gap-3 rounded-2xl bg-pink-600 px-4 py-3 shadow-xl border border-pink-700 text-white transition-all hover:scale-105 disabled:opacity-50 disabled:hover:scale-100"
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
                {/*<div className="absolute top-4 right-4 z-[400] bg-white/90 dark:bg-slate-900/90 backdrop-blur border border-slate-200 dark:border-slate-700 p-3 rounded-xl shadow-lg">*/}
                {/*    <div className="flex flex-wrap items-center gap-2 sm:gap-3">*/}
                {/*        <div className="w-2.5 h-2.5 rounded-full bg-pink-600 shadow-sm"></div>*/}
                {/*        <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-widest">Market History</span>*/}
                {/*    </div>*/}
                {/*</div>*/}
                {!searchArea && (
                    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-[400] bg-slate-900/80 backdrop-blur text-white px-6 py-2 rounded-full text-[10px] font-bold uppercase tracking-widest flex items-center gap-2">
                        <svg className="w-4 h-4 text-pink-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                        Use drawing tools to encircle an area
                    </div>
                )}
            </div>

            <button
                onClick={() => setIsFilterModalOpen(true)}
                className="fixed bottom-4 right-4 z-[500] w-14 h-14 sm:bottom-10 sm:right-10 sm:w-16 sm:h-16 bg-pink-600 text-white rounded-full shadow-2xl hover:scale-110 hover:shadow-pink-500/20 active:scale-95 transition-all flex items-center justify-center group"
            >
                <svg className="w-7 h-7 group-hover:rotate-180 transition-transform duration-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg>
            </button>

            {isFilterModalOpen && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={() => setIsFilterModalOpen(false)}></div>
                    <div className="relative flex max-h-[calc(100svh-1rem)] w-full max-w-3xl flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl animate-scale-in dark:border-slate-800 dark:bg-slate-900 sm:max-h-[85vh] sm:rounded-3xl">
                        <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:p-6">
                            <div><h2 className="text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">Market history filters</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Explore comparable sales on the map</p></div>
                            <div className="flex items-center gap-2"><button onClick={resetFilters} className="rounded-lg px-3 py-2 text-xs font-bold text-pink-700 transition hover:bg-pink-50 dark:text-pink-300 dark:hover:bg-pink-500/10">Reset</button><button type="button" onClick={() => setIsFilterModalOpen(false)} aria-label="Close filters" className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 shadow-sm transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"><X className="h-5 w-5" /></button></div>
                        </div>
                        <div className="min-h-0 flex-1 overflow-y-auto p-4 custom-scrollbar sm:p-6">
                            <div className="space-y-6">
                              <section className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40 sm:p-5">
                                <div className="mb-4 flex items-start gap-3"><span className="rounded-xl bg-pink-100 p-2 text-pink-700 dark:bg-pink-500/15 dark:text-pink-300"><ChartNoAxesCombined className="h-4 w-4" /></span><div><p className="text-sm font-bold text-slate-900 dark:text-white">Sale details</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Refine the market history shown on the map.</p></div></div>
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                  <div className="sm:col-span-2 lg:col-span-3"><label className={SECTION_LABEL_CLASS}>Search</label><div className="relative"><Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"/><input type="search" placeholder="Address or community" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm shadow-sm outline-none transition focus:border-pink-500 focus:ring-4 focus:ring-pink-500/10 dark:border-slate-700 dark:bg-slate-800" /></div></div>
                                  <FilterMultiSelect accent="pink" label="Status" placeholder="All statuses" options={filterOptions.statuses} values={statusFilter} onChange={setStatusFilter} />
                                  <FilterMultiSelect accent="pink" label="Building Type" placeholder="All building types" options={filterOptions.types} values={propertyTypeFilter} onChange={setPropertyTypeFilter} />
                                  <FilterMultiSelect accent="pink" label="Garage Type" placeholder="All garage types" options={filterOptions.garages} values={garageTypeFilter} onChange={setGarageTypeFilter} />
                                  <FilterMultiSelect accent="pink" label="Property Style" placeholder="All property styles" options={filterOptions.styles} values={propertyStyleFilter} onChange={setPropertyStyleFilter} />
                                  <FilterMultiSelect accent="pink" label="Property Class" placeholder="All property classes" options={filterOptions.propertyClasses} values={propertyClassFilter} onChange={setPropertyClassFilter} />
                                  <div><label className={SECTION_LABEL_CLASS}>Beds</label><div className="flex flex-wrap gap-2"><button type="button" onClick={() => setBedFilter([])} className={`rounded-lg border px-3 py-2 text-xs font-bold transition ${bedFilter.length === 0 ? 'border-pink-600 bg-pink-600 text-white' : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}>Any</button>{filterOptions.beds.map(option => <button type="button" key={option} onClick={() => setBedFilter(current => current.includes(option) ? current.filter(value => value !== option) : [...current, option])} className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition ${bedFilter.includes(option) ? 'border-pink-600 bg-pink-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-pink-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}><BedDouble className="h-3.5 w-3.5"/>{option}</button>)}</div></div><div><label className={SECTION_LABEL_CLASS}>Baths</label><div className="flex flex-wrap gap-2"><button type="button" onClick={() => setBathFilter([])} className={`rounded-lg border px-3 py-2 text-xs font-bold transition ${bathFilter.length === 0 ? 'border-pink-600 bg-pink-600 text-white' : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}>Any</button>{filterOptions.baths.map(option => <button type="button" key={option} onClick={() => setBathFilter(current => current.includes(option) ? current.filter(value => value !== option) : [...current, option])} className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition ${bathFilter.includes(option) ? 'border-pink-600 bg-pink-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-pink-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}><Bath className="h-3.5 w-3.5"/>{option}</button>)}</div></div>
                                  <div><label className={SECTION_LABEL_CLASS}>Side Entry</label><div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">{(['Any','Yes','No'] as const).map(option => <button type="button" key={option} onClick={() => setSideEntryFilter(option)} className={`rounded-lg px-2 py-2.5 text-xs font-bold transition ${sideEntryFilter === option ? 'bg-white text-pink-600 shadow-sm dark:bg-slate-700 dark:text-pink-300' : 'text-slate-500 dark:text-slate-400'}`}>{option}</button>)}</div></div>
                                </div>
                              </section>
                              <section className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/20 sm:p-5">
                                <div className="mb-4"><p className="text-sm font-bold text-slate-900 dark:text-white">Home features</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Compare construction and finished-home features.</p></div>
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                  <FilterMultiSelect accent="pink" label="Den Level" placeholder="All den levels" options={filterOptions.denLevels} values={denLevelFilter} onChange={setDenLevelFilter} />
                                  <FilterMultiSelect accent="pink" label="Basement" placeholder="All basement types" options={filterOptions.basements} values={basementFilter} onChange={setBasementFilter} />
                                  <FilterMultiSelect accent="pink" label="Year Built" placeholder="All years" options={filterOptions.yearsBuilt.map(String)} values={yearBuiltFilter.map(String)} onChange={values => setYearBuiltFilter(values.map(Number))} />
                                  {([['Zero Lot Line', zeroLotLineFilter, setZeroLotLineFilter], ['Landscaped', landscapedFilter, setLandscapedFilter]] as const).map(([label, value, setter]) => <div key={label}><label className={SECTION_LABEL_CLASS}>{label}</label><div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">{(['Any','Yes','No'] as const).map(option => <button type="button" key={option} onClick={() => setter(option)} className={`rounded-lg px-2 py-2.5 text-xs font-bold transition ${value === option ? 'bg-white text-pink-700 shadow-sm dark:bg-slate-700 dark:text-pink-300' : 'text-slate-500 dark:text-slate-400'}`}>{option}</button>)}</div></div>)}
                                </div>
                              </section>
                              <section className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/20 sm:p-5">
                                <div className="mb-4 flex items-start gap-3"><span className="rounded-xl bg-violet-100 p-2 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"><CalendarDays className="h-4 w-4" /></span><div><p className="text-sm font-bold text-slate-900 dark:text-white">Market range</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Choose the size, price, and sale period.</p></div></div>
                                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                                  <div><label className={SECTION_LABEL_CLASS}>Area Range (Sq Ft)</label><DualRangeSlider min={0} max={5000} value={areaRange} onChange={setAreaRange} formatLabel={v => `${v.toLocaleString()} sqft`} /></div>
                                  <div><label className={SECTION_LABEL_CLASS}>Sold Price Range</label><div className="grid grid-cols-2 gap-3"><input type="number" inputMode="numeric" placeholder="Minimum $" value={minPrice} onChange={e => setMinPrice(e.target.value)} className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-pink-500 focus:ring-4 focus:ring-pink-500/10 dark:border-slate-700 dark:bg-slate-800"/><input type="number" inputMode="numeric" placeholder="Maximum $" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-pink-500 focus:ring-4 focus:ring-pink-500/10 dark:border-slate-700 dark:bg-slate-800"/></div></div>
                                  <div className="lg:col-span-2"><DateRangePicker label="Sold Date Range" value={dateRange} onChange={setDateRange} /></div>
                                </div>
                              </section>
                            </div>
                        </div>
                        <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex justify-end bg-slate-50/50 dark:bg-slate-900/50 rounded-b-3xl">
                            <button onClick={() => setIsFilterModalOpen(false)} className="bg-pink-600 text-white px-8 py-3 rounded-xl font-bold shadow-lg hover:shadow-pink-500/20 active:scale-95 transition-all">Show {visibleSales.length} Results</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};