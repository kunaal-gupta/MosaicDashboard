import React, { useState, useMemo, useEffect, useRef } from 'react';
import { COMMUNITIES, getCommunityClusterName } from '../constants';
import {Community, SalesItem} from '../types';
import {Bath, BedDouble, Heart, Ruler, Circle, Pentagon, RectangleHorizontal, Trash2, Info} from "lucide-react";
import { useInventoryData } from "../components/api/useData";

const BedIcon = () => (
  <BedDouble className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mr-1.5" />
);

const BathIcon = () => (
  <Bath className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mr-1.5" />
);

const AreaIcon = () => (
  <Ruler className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mr-1.5" />
);


declare const L: any;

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


type SearchGeometry =
  | { type: 'polygon'; points: { lat: number; lng: number }[] }
  | { type: 'circle'; center: { lat: number; lng: number }; radius: number };

const isPointInCircle = (
  point: { lat: number; lng: number },
  center: { lat: number; lng: number },
  radiusMeters: number
) => {
  const earthRadius = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(point.lat - center.lat);
  const dLng = toRad(point.lng - center.lng);
  const lat1 = toRad(center.lat);
  const lat2 = toRad(point.lat);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLng / 2) * Math.sin(dLng / 2) * Math.cos(lat1) * Math.cos(lat2);
  const distance = 2 * earthRadius * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return distance <= radiusMeters;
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

export const SalesSearchFilterView: React.FC<{ onSelectCommunity: (c: Community, propertyId?: string) => void; onOpenFilteredList?: (properties: SalesItem[]) => void; favoriteKeySet?: Set<string>; onToggleFavorite?: (propertyId: string, dashboardType: 'ANALYTICS') => void }> = ({ onSelectCommunity, onOpenFilteredList, favoriteKeySet, onToggleFavorite }) => {
    // --- UI State ---
    const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const mapContainerRef = useRef<HTMLDivElement>(null);
    const [mapInstance, setMapInstance] = useState<any>(null);
    const markersRef = useRef<any[]>([]);
    const drawnItemsRef = useRef<any>(null);
    const circleLayerRef = useRef<any>(null);

    // --- Filter States ---
    const [priceRange, setPriceRange] = useState<[number, number]>([0, 1000000]);
    const [sqftRange, setSqftRange] = useState<[number, number]>([0, 4000]);
    const [minBeds, setMinBeds] = useState(0);
    const [minBaths, setMinBaths] = useState(0);
    const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
    const [separateEntranceFilter, setSeparateEntranceFilter] = useState<string>('Any');
    const [searchArea, setSearchArea] = useState<SearchGeometry | null>(null);
    const [circleRadius, setCircleRadius] = useState(900);
    const [isQuickEncircleMode, setIsQuickEncircleMode] = useState(false);
    const [activeTool, setActiveTool] = useState<'none' | 'polygon' | 'rectangle' | 'circle'>('none');
    const quickEncircleModeRef = useRef(false);
    const circleRadiusRef = useRef(900);
    const drawHandlersRef = useRef<{ polygon?: any; rectangle?: any }>({});

    const { analyticsData } = useInventoryData();
    const [isLoading, setIsLoading] = useState(true);

    const allSales: ExtendedSalesItem[] = useMemo(() => {
    const items: ExtendedSalesItem[] = [];

  Object.entries(analyticsData).forEach(
    ([communityName, records]: [string, SalesItem[]]) => {

      const community = COMMUNITIES.find(c => c.name === communityName);
      if (!community) return;

      records
        .filter(r => r.status === 'Sold' && typeof r.soldPrice === 'number')
        .forEach((r) => {
            const hash = parseInt(r.id.replace(/\D/g, '').slice(-3) || '0');
            const offset = (hash % 100) / 10000;
          items.push({
            ...r,
            communityId: community.id,
            lat: community.lat + offset,
            lng: community.lng + offset
          });
        });
    }
  );

  return items;
}, [analyticsData]);

    const searchBounds = useMemo(() => {
        if (!searchArea) return null;
        if (searchArea.type === 'circle') {
            const delta = searchArea.radius / 111320;
            return {
                minLat: searchArea.center.lat - delta,
                maxLat: searchArea.center.lat + delta,
                minLng: searchArea.center.lng - delta,
                maxLng: searchArea.center.lng + delta
            };
        }
        const lats = searchArea.points.map((p) => p.lat);
        const lngs = searchArea.points.map((p) => p.lng);
        return {
            minLat: Math.min(...lats),
            maxLat: Math.max(...lats),
            minLng: Math.min(...lngs),
            maxLng: Math.max(...lngs)
        };
    }, [searchArea]);


    const filtered = useMemo(() => {
        return allSales.filter(item => {
            if (searchTerm) {
                const lower = searchTerm.toLowerCase();
                if (!item.address.toLowerCase().includes(lower) && !item.community.toLowerCase().includes(lower)) return false;
            }
            const price = Number(item.soldPrice) || 0;
            if (price < priceRange[0] || price > priceRange[1]) return false;
            const sqft = Number(item.size) || 0;
            if (sqft < sqftRange[0] || sqft > sqftRange[1]) return false;
            if ((item.beds ?? 0) < minBeds) return false;
            
            const bathsNum = Number(item.baths) || 0;
            if (bathsNum < minBaths) return false;

            if (selectedTypes.length > 0) {
                const itemBuildingType = item.buildingType?.toLowerCase() ?? '';
                const matchesType = selectedTypes.some(t => itemBuildingType.includes(t.toLowerCase()));
                if (!matchesType) return false;
            }

            if (separateEntranceFilter !== 'Any') {
                if (separateEntranceFilter === 'Yes' && item.separateEntrance !== true) return false;
                if (separateEntranceFilter === 'No' && item.separateEntrance === true) return false;
            }

            if (searchBounds) {
                const outOfBounds = item.lat < searchBounds.minLat || item.lat > searchBounds.maxLat || item.lng < searchBounds.minLng || item.lng > searchBounds.maxLng;
                if (outOfBounds) return false;
            }

            if (searchArea?.type === 'polygon' && !isPointInPolygon({ lat: item.lat, lng: item.lng }, searchArea.points)) return false;
            if (searchArea?.type === 'circle' && !isPointInCircle({ lat: item.lat, lng: item.lng }, searchArea.center, searchArea.radius)) return false;
            return true;
        });
    }, [searchTerm, allSales, priceRange, sqftRange, minBeds, minBaths, selectedTypes, separateEntranceFilter, searchArea, searchBounds]);

    useEffect(() => {
  // when analytics data is processed into sales records
  if (allSales.length > 0 || Object.keys(analyticsData).length > 0) {
    setIsLoading(false);
  }
}, [allSales, analyticsData]);

    const clearSearchArea = () => {
        setSearchArea(null);
        drawnItemsRef.current?.clearLayers();
        if (circleLayerRef.current && mapInstance) {
            mapInstance.removeLayer(circleLayerRef.current);
            circleLayerRef.current = null;
        }
        setIsQuickEncircleMode(false);
        setActiveTool('none');
    };

    const resetFilters = () => {
        setSearchTerm('');
        setPriceRange([0, 1200000]);
        setSqftRange([0, 4000]);
        setMinBeds(0);
        setMinBaths(0);
        setSelectedTypes([]);
        setSeparateEntranceFilter('Any');
        clearSearchArea();
    };

    const triggerDrawTool = (tool: 'polygon' | 'rectangle') => {
        setIsQuickEncircleMode(false);
        setActiveTool(tool);
        drawHandlersRef.current[tool]?.enable();
    };

    useEffect(() => {
        quickEncircleModeRef.current = isQuickEncircleMode;
    }, [isQuickEncircleMode]);

    useEffect(() => {
        circleRadiusRef.current = circleRadius;
    }, [circleRadius]);

    const toggleType = (type: string) => {
        if (selectedTypes.includes(type)) { setSelectedTypes(selectedTypes.filter(t => t !== type)); } 
        else { setSelectedTypes([...selectedTypes, type]); }
    };

    const renderPropertyTypeCard = (type: string, Icon: React.ElementType) => {
        const isSelected = selectedTypes.includes(type);
        return (
          <button onClick={() => toggleType(type)} className={`w-full flex items-center justify-between p-2 rounded-lg border transition-all duration-200 ${isSelected ? 'border-pink-500 bg-pink-50 dark:bg-pink-900/20 shadow-sm' : 'border-slate-200 dark:border-slate-700 hover:border-pink-300 bg-white dark:bg-slate-800'}`}>
            <div className="flex items-center gap-3">
                <div className={`w-10 h-8 flex items-center justify-center rounded ${isSelected ? 'bg-white/80 dark:bg-slate-800' : 'bg-slate-100 dark:bg-slate-700/50'}`}>
                    <Icon className={`w-6 h-6 ${isSelected ? 'text-pink-600 dark:text-pink-400' : 'text-slate-500 dark:text-slate-400'}`} accentClass={isSelected ? 'text-pink-400' : 'text-emerald-400'} />
                </div>
                <span className={`font-medium text-xs ${isSelected ? 'text-pink-900 dark:text-pink-100' : 'text-slate-700 dark:text-slate-200'}`}>{type}</span>
            </div>
          </button>
        );
    };

    const renderCounter = (label: string, value: number, onChange: (val: number) => void, Icon: React.ElementType) => (
        <div className="flex-1">
            <label className={SECTION_LABEL_CLASS}>{label}</label>
            <div className="flex items-center gap-2">
                <div className="w-10 h-10 flex-shrink-0 flex items-center justify-center bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm"><Icon className="w-6 h-6" accentClass="text-pink-400" /></div>
                <div className="flex-grow flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg overflow-hidden p-1">
                    <button onClick={() => onChange(Math.max(0, value - 1))} className="w-8 h-8 flex items-center justify-center bg-white roundeddark:bg-slate-700 hover:text-pink-600 font-black transition leading-none text-lg">-</button>
                    <div className="flex-1 flex items-center justify-center font-bold text-sm text-slate-800 dark:text-white">{value === 0 ? 'Any' : `${value}+`}</div>
                    <button onClick={() => onChange(value + 1)} className="w-8 h-8 flex items-center justify-center bg-white roundeddark:bg-slate-700 hover:text-pink-600 font-black transition leading-none text-lg">+</button>
                </div>
            </div>
        </div>
    );

    const renderIconToggle = (label: string, value: string, onChange: (val: string) => void, Icon: React.ElementType) => (
        <div>
            <label className={SECTION_LABEL_CLASS}>{label}</label>
            <div className="flex bg-slate-100 dark:bg-slate-800 rounded-lg p-1 gap-1">
                {['Any', 'Yes', 'No'].map((opt) => (
                    <button key={opt} onClick={() => onChange(opt)} className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-all ${value === opt ? 'bg-white dark:bg-slate-700 text-pink-600 dark:text-pink-400 shadow-sm ring-1 ring-pink-500/20' : 'text-slate-500 dark:text-slate-400'}`}>
                        {opt === 'Yes' && <Icon className="w-3 h-3" accentClass="text-pink-400" />}{opt}
                    </button>
                ))}
            </div>
        </div>
    );

    useEffect(() => {
        if (!mapContainerRef.current) return;
        const map = L.map(mapContainerRef.current, { center: [53.50, -113.55], zoom: 10, zoomControl: false });
        L.control.zoom({ position: 'topright' }).addTo(map);
        
        const drawnItems = new L.FeatureGroup();
        map.addLayer(drawnItems);
        drawnItemsRef.current = drawnItems;

        const tileUrl = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
        L.tileLayer(tileUrl, { attribution: '&copy; CARTO', subdomains: 'abcd', maxZoom: 20 }).addTo(map);

        (window as any).selectSalesProperty = (communityId: string, propertyId?: string) => {
            const community = COMMUNITIES.find(c => c.id === communityId);
            if (community) onSelectCommunity(community, propertyId);
        };

        const drawStyles = { color: '#ec4899', weight: 5, opacity: 1, fillColor: '#ec4899', fillOpacity: 0.35 };
        const drawControl = new L.Control.Draw({
            edit: { featureGroup: drawnItems, remove: true },
            draw: {
                polygon: { allowIntersection: false, showArea: true, metric: false, drawError: { color: '#ef4444' }, shapeOptions: drawStyles },
                rectangle: { shapeOptions: drawStyles, metric: false, showArea: true },
                circle: false, polyline: false, marker: false, circlemarker: false
            }
        });
        map.addControl(drawControl);

        drawHandlersRef.current = {
            polygon: new L.Draw.Polygon(map, { allowIntersection: false, showArea: true, shapeOptions: drawStyles }),
            rectangle: new L.Draw.Rectangle(map, { shapeOptions: drawStyles })
        };

    setTimeout(() => {
      const labels: Record<string, string> = {
        '.leaflet-draw-draw-polygon': 'Draw a precise custom boundary',
        '.leaflet-draw-draw-rectangle': 'Drag to enclose a quick rectangle',
        '.leaflet-draw-edit-edit': 'Adjust your enclosed area',
        '.leaflet-draw-edit-remove': 'Clear enclosed area'
      };
      Object.entries(labels).forEach(([selector, label]) => {
        const btn = document.querySelector(selector) as HTMLAnchorElement | null;
        if (btn) {
          btn.title = label;
          btn.setAttribute('aria-label', label);
        }
      });
    }, 0);

        map.on(L.Draw.Event.CREATED, (e: any) => {
            const layer = e.layer;
            layer.setStyle(drawStyles);
            drawnItems.clearLayers();
            circleLayerRef.current = null;
            drawnItems.addLayer(layer);
            const latLngs = layer.getLatLngs();
            const points = Array.isArray(latLngs[0]) ? latLngs[0] : latLngs;
            setSearchArea({ type: 'polygon', points });
            setActiveTool('none');
        });
        map.on(L.Draw.Event.DELETED, () => {
            circleLayerRef.current = null;
            setSearchArea(null);
            setActiveTool('none');
        });

        map.on('click', (e: any) => {
            if (!quickEncircleModeRef.current) return;
            drawnItems.clearLayers();
            if (circleLayerRef.current) {
                map.removeLayer(circleLayerRef.current);
            }
            circleLayerRef.current = L.circle(e.latlng, {
                radius: circleRadiusRef.current,
                color: '#ec4899',
                fillColor: '#ec4899',
                fillOpacity: 0.2,
                weight: 2
            }).addTo(map);
            setSearchArea({ type: 'circle', center: e.latlng, radius: circleRadiusRef.current });
            setIsQuickEncircleMode(false);
            setActiveTool('none');
        });

        setMapInstance(map);
        const resizeObserver = new ResizeObserver(() => map.invalidateSize());
        resizeObserver.observe(mapContainerRef.current);
        return () => { resizeObserver.disconnect(); map.remove(); };
    }, []);

    useEffect(() => {
      if (!mapInstance || searchArea?.type !== 'circle' || !circleLayerRef.current) return;
      circleLayerRef.current.setRadius(circleRadius);
      setSearchArea({ ...searchArea, radius: circleRadius });
    }, [circleRadius]);

    const markerMapRef = useRef<Map<string, any>>(new Map());

    useEffect(() => {
      if (!mapInstance) return;

      allSales.forEach(item => {
        if (markerMapRef.current.has(item.id)) return;

        const icon = L.divIcon({
          className: 'custom-dot-marker',
          html: `<div style="background:#ec4899;width:14px;height:14px;border-radius:50%;border:2px solid white;box-shadow:0 2px 5px rgba(0,0,0,0.3);"></div>`,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        });

        const marker = L.marker([item.lat, item.lng], { icon })
          .bindPopup(/* same popup HTML */)
          .addTo(mapInstance);

        markerMapRef.current.set(item.id, marker);
      });
    }, [mapInstance, allSales]);

    useEffect(() => {
      const visibleIds = new Set(filtered.map(i => i.id));

      markerMapRef.current.forEach((marker, id) => {
        marker.setOpacity(visibleIds.has(id) ? 1 : 0);
      });
    }, [filtered]);

    return (
        <div className="flex flex-col lg:flex-row h-[calc(100vh-64px)] bg-slate-50 dark:bg-slate-950 overflow-hidden animate-fade-in relative">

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


            <div className="w-full lg:w-[420px] flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl z-10">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 z-20">
                     <div className="flex justify-between items-center gap-3">
                        <h2 className="text-lg font-bold font-serif text-slate-900 dark:text-white">Analytics</h2>
                        <span className="text-xs font-medium bg-pink-100 dark:bg-pink-900 text-pink-700 dark:text-pink-300 px-2 py-0.5 rounded-full">{filtered.length} results</span>
                     </div>
                     <button
                        onClick={() => onOpenFilteredList?.(filtered as SalesItem[])}
                        disabled={filtered.length === 0}
                        className="mt-3 w-full rounded-xl bg-pink-600 text-white px-4 py-2.5 text-sm font-semibold shadow-sm transition hover:bg-pink-700 disabled:cursor-not-allowed disabled:opacity-50"
                     >
                        Open Detailed List View
                     </button>
                </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar p-4 bg-slate-50 dark:bg-slate-900/50">
                    <div className="space-y-4">
                        {filtered.map(item => (
                            <div 
                                key={item.id} 
                                onClick={() => {
                                    (window as any).selectSalesProperty(item.communityId, item.id);
                                }}
                                className="group relative bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-xl hover:shadow-pink-900/5 hover:border-pink-500/50 transition-all duration-300 cursor-pointer"
                            >
                                <div className="flex justify-between items-start mb-1">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-pink-600 dark:text-pink-400 mb-2 block">
                                        {getCommunityClusterName(item.communityId)} • {item.community}
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={(event) => {
                                                event.stopPropagation();
                                                onToggleFavorite?.(item.id, 'ANALYTICS');
                                            }}
                                            className="p-1.5 rounded-full hover:bg-rose-100 dark:hover:bg-rose-900/30 transition-colors"
                                            title="Add to favorites"
                                        >
                                            <Heart
                                                className={`w-4 h-4 text-rose-500 ${favoriteKeySet?.has(`ANALYTICS:${item.id}`) ? 'fill-rose-500' : 'fill-transparent'}`}
                                            />
                                        </button>
                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border bg-slate-900 text-white border-slate-800">
                                            SOLD
                                        </span>
                                    </div>
                                </div>
                                
                                <h4 className="font-serif font-bold text-lg text-slate-900 dark:text-white mb-1 group-hover:text-pink-600 transition-colors">
                                    {item.address}
                                </h4>
                                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-5">
                                    {item.style} • {item.buildingType}
                                </p>

                                <div className="flex items-end justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/50 px-2.5 py-1.5 rounded-lg border border-slate-100 dark:border-slate-700">
                                        <BedDouble className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mr-1.5" />
                                            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{item.beds}</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/50 px-2.5 py-1.5 rounded-lg border border-slate-100 dark:border-slate-700">
                                        <Bath className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mr-1.5" />
                                            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{item.baths ?? '—'}</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/50 px-2.5 py-1.5 rounded-lg border border-slate-100 dark:border-slate-700">
                                        <Ruler className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mr-1.5" />
                                            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{item.size ?? '—'}</span>
                                        </div>
                                    </div>
                                    
                                    <div className="text-right">
                                        <span className="block text-xs text-slate-400 font-bold line-through mb-1 opacity-60 decoration-pink-500/50">{typeof item.listPrice === 'number' ? `$${item.listPrice.toLocaleString()}` : '—'}</span>
                                        <span className="block text-lg font-bold text-slate-900 dark:text-white tracking-tight">{typeof item.soldPrice === 'number' ? `$${item.soldPrice.toLocaleString()}` : '—'}</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                        {filtered.length === 0 && (
                            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                                <svg className="w-12 h-12 mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                                <p className="text-sm">No records found matching your criteria.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="hidden lg:block flex-1 relative bg-slate-100 dark:bg-slate-900">
                <div ref={mapContainerRef} className={`absolute inset-0 z-0 ${isQuickEncircleMode ? 'cursor-crosshair' : ''}`} />

                <div className="absolute top-4 left-4 z-[420] bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl p-2.5 w-[260px]">
                    <div className="flex items-center justify-between mb-2">
                        <p className="text-[11px] font-bold tracking-wide text-slate-600 dark:text-slate-300 uppercase">Enclose Area</p>
                        <Info className="w-3.5 h-3.5 text-slate-400" title="Pick a tool, then click on map to create your enclosure." />
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                        <button title="Freeform boundary" onClick={() => triggerDrawTool('polygon')} className={`h-9 rounded-lg border flex items-center justify-center transition ${activeTool === 'polygon' ? 'bg-pink-600 text-white border-pink-600' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-pink-300'}`}><Pentagon className="w-4 h-4" /></button>
                        <button title="Quick box enclosure" onClick={() => triggerDrawTool('rectangle')} className={`h-9 rounded-lg border flex items-center justify-center transition ${activeTool === 'rectangle' ? 'bg-pink-600 text-white border-pink-600' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-pink-300'}`}><RectangleHorizontal className="w-4 h-4" /></button>
                        <button title="One-click circular enclosure" onClick={() => { setIsQuickEncircleMode(v => { const next = !v; setActiveTool(next ? 'circle' : 'none'); return next; }); }} className={`h-9 rounded-lg border flex items-center justify-center transition ${isQuickEncircleMode ? 'bg-pink-600 text-white border-pink-600' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-pink-300'}`}><Circle className="w-4 h-4" /></button>
                        <button title="Clear enclosed area" onClick={clearSearchArea} className="h-9 rounded-lg border flex items-center justify-center transition bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:border-rose-300 hover:text-rose-500"><Trash2 className="w-4 h-4" /></button>
                    </div>
                    <div className="mt-2 px-2 py-1.5 rounded-lg bg-slate-100/80 dark:bg-slate-800/80 text-[11px] text-slate-600 dark:text-slate-300">
                        {isQuickEncircleMode ? 'Click once on map to place your circular area.' : 'Use polygon, box, or one-click circle for fast filtering.'}
                    </div>
                    {searchArea?.type === 'circle' && (
                        <div className="mt-2">
                            <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Radius ({circleRadius} m)</label>
                            <input type="range" min={300} max={3000} step={50} value={circleRadius} onChange={(e) => setCircleRadius(Number(e.target.value))} className="w-full accent-pink-600" />
                        </div>
                    )}
                </div>
                <div className="absolute top-4 right-4 z-[400] bg-white/90 dark:bg-slate-900/90 backdrop-blur border border-slate-200 dark:border-slate-700 p-3 rounded-xl shadow-lg">
                    <div className="flex items-center gap-3">
                        <div className="w-2.5 h-2.5 rounded-full bg-pink-600 shadow-sm"></div>
                        <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-widest">Market History</span>
                    </div>
                </div>
                {!searchArea && (
                    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-[400] bg-slate-900/80 backdrop-blur text-white px-6 py-2 rounded-full text-[10px] font-bold uppercase tracking-widest flex items-center gap-2">
                        <svg className="w-4 h-4 text-pink-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                        Use drawing tools to encircle an area
                    </div>
                )}
            </div>

            <button 
                onClick={() => setIsFilterModalOpen(true)}
                className="absolute bottom-10 right-10 z-[500] w-16 h-16 bg-pink-600 text-white rounded-full shadow-2xl hover:scale-110 hover:shadow-pink-500/20 active:scale-95 transition-all flex items-center justify-center group"
            >
                <svg className="w-7 h-7 group-hover:rotate-180 transition-transform duration-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg>
            </button>

            {isFilterModalOpen && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={() => setIsFilterModalOpen(false)}></div>
                    <div className="relative bg-white dark:bg-slate-900 rounded-3xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl animate-scale-in border border-slate-200 dark:border-slate-800">
                        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                            <h2 className="text-2xl font-bold font-serif text-slate-900 dark:text-white">Market History Filters</h2>
                            <button onClick={resetFilters} className="text-xs font-bold text-pink-600 hover:text-pink-700 uppercase tracking-widest bg-pink-50 dark:bg-pink-900/30 px-3 py-1.5 rounded-full transition-colors">Reset</button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-8">
                                    <div>
                                        <label className={SECTION_LABEL_CLASS}>Keywords</label>
                                        <div className="relative">
                                            <input type="text" placeholder="Search Address, Community..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-pink-500 outline-none transition-shadow" />
                                            <svg className="w-5 h-5 text-slate-400 absolute left-3 top-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                                        </div>
                                    </div>
                                    <div>
                                        <label className={SECTION_LABEL_CLASS}>Property Type</label>
                                        <div className="grid grid-cols-2 gap-3">
                                            {renderPropertyTypeCard('Detached', IllustrationSingleFamily)}
                                            {renderPropertyTypeCard('Duplex', IllustrationDuplex)}
                                            {renderPropertyTypeCard('Townhouse', IllustrationTownhouse)}
                                            {renderPropertyTypeCard('Bungalow', IllustrationBungalow)}
                                        </div>
                                    </div>
                                    <div>
                                        <label className={SECTION_LABEL_CLASS}>Features</label>
                                        <div className="grid grid-cols-1 gap-4">
                                            {renderIconToggle("Separate Entrance", separateEntranceFilter, setSeparateEntranceFilter, IconDoor)}
                                        </div>
                                    </div>
                                </div>
                                <div className="space-y-8">
                                    <div className="space-y-6">
                                        <div><label className={SECTION_LABEL_CLASS}>Sold Price Range</label><DualRangeSlider min={0} max={1200000} value={priceRange} onChange={setPriceRange} formatLabel={(v) => `$${(v/1000).toFixed(0)}k`} /></div>
                                        <div><label className={SECTION_LABEL_CLASS}>Square Footage</label><DualRangeSlider min={0} max={4000} value={sqftRange} onChange={setSqftRange} formatLabel={(v) => `${v} SqFt`} /></div>
                                    </div>
                                    <div className="space-y-4">
                                        {renderCounter("Bedrooms", minBeds, setMinBeds, BedIcon)}
                                        {renderCounter("Bathrooms", minBaths, setMinBaths, BathIcon)}
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex justify-end bg-slate-50/50 dark:bg-slate-900/50 rounded-b-3xl">
                            <button onClick={() => setIsFilterModalOpen(false)} className="bg-pink-600 text-white px-8 py-3 rounded-xl font-bold shadow-lg hover:shadow-pink-500/20 active:scale-95 transition-all">Show {filtered.length} Results</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
