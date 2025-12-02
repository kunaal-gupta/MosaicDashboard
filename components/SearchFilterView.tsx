import React, { useEffect, useState, useRef, useMemo } from 'react';
import { COMMUNITIES, INVENTORY_DATA } from '../constants';
import { InventoryItem, Community } from '../types';

declare const L: any;

interface SearchFilterViewProps {
  isDarkMode: boolean;
  onSelectCommunity?: (community: Community, propertyId?: string) => void;
}

// Extension to InventoryItem to include location for map placement
interface ExtendedInventoryItem extends InventoryItem {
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


// --- Helper Component: Dual Range Slider ---
const DualRangeSlider: React.FC<{
  min: number;
  max: number;
  value: [number, number];
  onChange: (val: [number, number]) => void;
  formatLabel?: (val: number) => string;
}> = ({ min, max, value, onChange, formatLabel }) => {
  const [minVal, maxVal] = value;
  const minRef = useRef<HTMLInputElement>(null);
  const maxRef = useRef<HTMLInputElement>(null);
  const range = useRef<HTMLDivElement>(null);

  // Convert to percentage
  const getPercent = (v: number) => Math.round(((v - min) / (max - min)) * 100);

  useEffect(() => {
    if (maxRef.current && range.current) {
      const minPercent = getPercent(minVal);
      const maxPercent = getPercent(maxRef.current ? +maxRef.current.value : maxVal);

      if (range.current) {
        range.current.style.left = `${minPercent}%`;
        range.current.style.width = `${maxPercent - minPercent}%`;
      }
    }
  }, [minVal, getPercent]);

  useEffect(() => {
    if (minRef.current && range.current) {
      const minPercent = getPercent(minRef.current ? +minRef.current.value : minVal);
      const maxPercent = getPercent(maxVal);

      if (range.current) {
        range.current.style.width = `${maxPercent - minPercent}%`;
      }
    }
  }, [maxVal, getPercent]);

  return (
    <div className="relative w-full h-12 flex items-center">
      <input
        type="range"
        min={min}
        max={max}
        value={minVal}
        ref={minRef}
        onChange={(event) => {
          const value = Math.min(+event.target.value, maxVal - 1);
          onChange([value, maxVal]);
        }}
        className="thumb thumb--zindex-3"
        style={{ zIndex: minVal > max - 100 ? 5 : 3 }}
      />
      <input
        type="range"
        min={min}
        max={max}
        value={maxVal}
        ref={maxRef}
        onChange={(event) => {
          const value = Math.max(+event.target.value, minVal + 1);
          onChange([minVal, value]);
        }}
        className="thumb thumb--zindex-4"
      />

      <div className="slider">
        <div className="slider__track bg-slate-200 dark:bg-slate-700" />
        <div ref={range} className="slider__range bg-emerald-500" />
      </div>
      
      {/* Labels */}
      <div className="absolute top-8 left-0 text-xs font-medium text-slate-500 dark:text-slate-400">
        {formatLabel ? formatLabel(minVal) : minVal}
      </div>
      <div className="absolute top-8 right-0 text-xs font-medium text-slate-500 dark:text-slate-400">
        {formatLabel ? formatLabel(maxVal) : maxVal}
      </div>

      <style>{`
        .slider { position: relative; width: 100%; }
        .slider__track, .slider__range { position: absolute; height: 4px; border-radius: 2px; }
        .slider__track { width: 100%; z-index: 1; }
        .slider__range { z-index: 2; }
        .thumb {
          position: absolute; pointer-events: none; -webkit-appearance: none; z-index: 3;
          height: 0; width: 100%; outline: none;
        }
        .thumb::-webkit-slider-thumb {
          -webkit-appearance: none; pointer-events: all;
          width: 16px; height: 16px; border-radius: 50%; border: 2px solid white;
          background-color: #10b981; cursor: pointer; box-shadow: 0 1px 3px rgba(0,0,0,0.3);
          margin-top: -6px; /* center thumb on track */
        }
      `}</style>
    </div>
  );
};

// --- CONSTANTS FOR STYLING ---
const SECTION_LABEL_CLASS = "text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-3 block";

export const SearchFilterView: React.FC<SearchFilterViewProps> = ({ isDarkMode, onSelectCommunity }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const [mapInstance, setMapInstance] = useState<any>(null);
  const drawnItemsRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);

  // --- UI State ---
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);

  // --- Filter States ---
  // Core
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [priceRange, setPriceRange] = useState<[number, number]>([300000, 1000000]);
  
  // Property Details
  const [sqftRange, setSqftRange] = useState<[number, number]>([500, 4000]);
  const [minBeds, setMinBeds] = useState(0);
  const [minBaths, setMinBaths] = useState(0);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [modelFilter, setModelFilter] = useState('');
  const [possessionFilter, setPossessionFilter] = useState('Any');
  const [searchTerm, setSearchTerm] = useState('');
  
  // Specific Features
  const [sideEntryFilter, setSideEntryFilter] = useState<string>('Any');
  const [landscapedFilter, setLandscapedFilter] = useState<string>('Any');
  const [garageFilter, setGarageFilter] = useState<string>('Any');
  
  // Map
  const [searchArea, setSearchArea] = useState<{ lat: number, lng: number }[] | null>(null);

  // --- Reset Function ---
  const resetFilters = () => {
    setSearchTerm('');
    setStatusFilter('All');
    setPriceRange([300000, 1200000]);
    setSqftRange([500, 4000]);
    setMinBeds(0);
    setMinBaths(0);
    setSelectedTypes([]);
    setModelFilter('');
    setPossessionFilter('Any');
    setSideEntryFilter('Any');
    setLandscapedFilter('Any');
    setGarageFilter('Any');
    setSearchArea(null);
    drawnItemsRef.current?.clearLayers();
  };

  // --- Data Preparation ---
  const allInventory: ExtendedInventoryItem[] = useMemo(() => {
    let items: ExtendedInventoryItem[] = [];
    COMMUNITIES.forEach(comm => {
      const commInventory = INVENTORY_DATA[comm.id] || [];
      commInventory.forEach((item, index) => {
        const latOffset = (Math.random() - 0.5) * 0.02; 
        const lngOffset = (Math.random() - 0.5) * 0.02;
        items.push({
          ...item,
          communityId: comm.id,
          lat: comm.lat + latOffset,
          lng: comm.lng + lngOffset
        });
      });
    });
    return items;
  }, []);

  // --- Unique Models ---
  const uniqueModels = useMemo(() => {
    const models = new Set(allInventory.map(item => item.model).filter(Boolean));
    return Array.from(models).sort();
  }, [allInventory]);

  // --- Helper: Parse Possession to Months ---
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

  // --- Filtering Logic ---
  const filteredInventory = useMemo(() => {
    return allInventory.filter(item => {
      // 0. Search Term
      if (searchTerm) {
          const lower = searchTerm.toLowerCase();
          if (!item.address.toLowerCase().includes(lower) && !item.model.toLowerCase().includes(lower)) return false;
      }

      // 1. Price
      const price = parseInt(item.price.replace(/[^0-9]/g, '')) || 0;
      if (price < priceRange[0] || price > priceRange[1]) return false;

      // 2. Status
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;

      // 3. Type
      if (selectedTypes.length > 0) {
        const matchesType = selectedTypes.some(t => item.type.toLowerCase().includes(t.toLowerCase()));
        if (!matchesType) return false;
      }

      // 4. Model
      if (modelFilter && item.model !== modelFilter) return false;

      // 5. SqFt
      if (item.sqft < sqftRange[0] || item.sqft > sqftRange[1]) return false;

      // 6. Bed/Bath
      if (item.bed < minBeds) return false;
      if (item.bath < minBaths) return false;

      // 7. Side Entry
      if (sideEntryFilter !== 'Any') {
        if (sideEntryFilter === 'Yes' && item.sideEntry !== 'Yes') return false;
        if (sideEntryFilter === 'No' && item.sideEntry !== 'No') return false;
      }

      // 8. Landscaped
      if (landscapedFilter !== 'Any') {
        const isLandscaped = item.landscaped.toLowerCase() === 'yes' || item.landscaped.toLowerCase() === 'front yard';
        if (landscapedFilter === 'Yes' && !isLandscaped) return false;
        if (landscapedFilter === 'No' && isLandscaped) return false;
      }

      // 9. Garage Type
      if (garageFilter !== 'Any') {
        if (!item.garageType.toLowerCase().includes(garageFilter.toLowerCase())) return false;
      }

      // 10. Possession
      if (possessionFilter !== 'Any') {
          const months = getMonthsToPossession(item.possession);
          if (months === null) return false;
          
          if (possessionFilter === 'Immediate') {
              if (months > 1) return false;
          } else if (possessionFilter === 'ShortTerm') { // < 6 Months
              if (months >= 6) return false;
          } else if (possessionFilter === 'MediumTerm') { // 6-12 Months
              if (months < 6 || months > 12) return false;
          } else if (possessionFilter === 'LongTerm') { // 12+ Months
              if (months <= 12) return false;
          }
      }

      // 11. Geographic Area
      if (searchArea) {
        const inside = isPointInPolygon({ lat: item.lat, lng: item.lng }, searchArea);
        if (!inside) return false;
      }

      return true;
    });
  }, [
    allInventory, priceRange, statusFilter, selectedTypes, modelFilter, 
    sqftRange, minBeds, minBaths, sideEntryFilter, landscapedFilter, 
    garageFilter, possessionFilter, searchArea, searchTerm
  ]);

  // --- Map Effects (Init, Tiles, Drawing, Markers) ---
  
  // 1. Init Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    
    const map = L.map(mapContainerRef.current, {
      center: [53.50, -113.55],
      zoom: 10,
      zoomControl: false,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);
    
    // Feature Group
    const drawnItems = new L.FeatureGroup();
    map.addLayer(drawnItems);
    drawnItemsRef.current = drawnItems;

    // Helper for popup button
    (window as any).selectPropertyCommunity = (communityId: string, propertyId?: string) => {
      const community = COMMUNITIES.find(c => c.id === communityId);
      if (community && onSelectCommunity) {
          onSelectCommunity(community, propertyId);
      }
    };

    // Drawing Config - High Visibility Styles
    const drawStyles = {
      color: '#059669', // Emerald 600 - Stronger outline
      weight: 6,        // Thicker stroke for visibility
      opacity: 1,
      fillColor: '#10b981', // Emerald 500
      fillOpacity: 0.5, // More visible fill
      dashArray: ''
    };

    const drawControl = new L.Control.Draw({
      edit: { featureGroup: drawnItems, remove: true },
      draw: {
        // Enforce Polygon as the custom line drawing tool
        polygon: { 
            allowIntersection: false, 
            showArea: true,
            metric: false, // Imperial Units (Acres/SqFt)
            feet: true,
            drawError: { color: '#ef4444' }, 
            shapeOptions: drawStyles
        },
        rectangle: { 
            shapeOptions: drawStyles,
            metric: false, // Imperial Units
            showArea: true
        },
        // Explicitly disable everything else
        circle: false, 
        polyline: false, 
        marker: false, 
        circlemarker: false
      }
    });
    map.addControl(drawControl);

    map.on(L.Draw.Event.CREATED, (e: any) => {
      const layer = e.layer;
      layer.setStyle(drawStyles);
      drawnItems.clearLayers(); 
      drawnItems.addLayer(layer);
      const latlngs = layer.getLatLngs()[0]; 
      setSearchArea(latlngs);
    });

    map.on(L.Draw.Event.DELETED, () => { setSearchArea(null); });

    setMapInstance(map);
    
    const resizeObserver = new ResizeObserver(() => { map.invalidateSize(); });
    resizeObserver.observe(mapContainerRef.current);
    
    return () => {
      resizeObserver.disconnect();
      map.remove();
    };
  }, []);

  // 2. Tile Layer
  useEffect(() => {
    if (!mapInstance) return;
    const tileUrl = isDarkMode 
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
    
    mapInstance.eachLayer((layer: any) => { if (layer instanceof L.TileLayer) mapInstance.removeLayer(layer); });
    L.tileLayer(tileUrl, { attribution: '&copy; CARTO', subdomains: 'abcd', maxZoom: 20 }).addTo(mapInstance);
    setTimeout(() => { mapInstance.invalidateSize(); }, 200);
  }, [mapInstance, isDarkMode]);

  // 3. Restore Shape & Add Count Tooltip
  useEffect(() => {
      if (!mapInstance || !drawnItemsRef.current) return;
      
      const layers = drawnItemsRef.current.getLayers();
      
      // If we have a search area but no visual layer (e.g. after remount), restore it
      if (searchArea && layers.length === 0) {
          const polygon = L.polygon(searchArea, { 
            color: '#059669', 
            weight: 6, 
            opacity: 1, 
            fillColor: '#10b981', 
            fillOpacity: 0.5 
          });
          drawnItemsRef.current.addLayer(polygon);
      }
      
      // Update Tooltip with Dynamic Count & Area
      if (searchArea && layers.length > 0) {
          const layer = layers[0];
          
          // Calculate Area in Acres (approx)
          // Leaflet Draw GeometryUtil usually available, if not we fallback
          let areaText = "";
          if (L.GeometryUtil) {
             const areaSqMeters = L.GeometryUtil.geodesicArea(layer.getLatLngs()[0]);
             const areaAcres = (areaSqMeters * 0.000247105).toFixed(2);
             areaText = `${areaAcres} Acres`;
          }

          const count = filteredInventory.length;
          
          // Bind/Update Tooltip
          layer.unbindTooltip();
          layer.bindTooltip(
              `<div class="text-center">
                 <div class="font-bold text-emerald-700">${count} Properties Found</div>
                 ${areaText ? `<div class="text-xs text-slate-500">${areaText}</div>` : ''}
               </div>`, 
              { permanent: true, direction: 'center', className: 'bg-white/90 border border-emerald-500 text-sm p-2 rounded shadow-lg' }
          ).openTooltip();
      }
      
  }, [mapInstance, searchArea, filteredInventory.length]);

  // 4. Update Markers
  useEffect(() => {
    if (!mapInstance) return;
    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    filteredInventory.forEach(item => {
        const color = item.status === 'Available' ? '#10b981' : (item.status === 'Pending' ? '#f59e0b' : '#64748b');
        const markerHtml = `<div style="background-color: ${color}; width: 14px; height: 14px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 5px rgba(0,0,0,0.3);"></div>`;
        const icon = L.divIcon({ className: 'custom-dot-marker', html: markerHtml, iconSize: [14, 14], iconAnchor: [7, 7] });

        const popupContent = `
            <div class="bg-white dark:bg-slate-800 rounded-lg overflow-hidden min-w-[200px]">
                <div class="bg-slate-900 dark:bg-black text-white p-3">
                    <h4 class="font-semibold text-sm font-serif">${item.address}</h4>
                    <p class="text-xs text-slate-300 font-medium">${item.model} • ${item.type}</p>
                </div>
                <div class="p-3 bg-white dark:bg-slate-800">
                    <div class="flex justify-between items-center mb-2">
                         <span class="text-[10px] font-bold uppercase tracking-wider ${item.status === 'Available' ? 'text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full' : 'text-amber-500 bg-amber-50 px-2 py-0.5 rounded-full'}">${item.status}</span>
                         <span class="font-bold text-slate-900 dark:text-white">${item.price}</span>
                    </div>
                    <div class="grid grid-cols-3 gap-1 text-center text-xs text-slate-500 dark:text-slate-400 mb-3 bg-slate-50 dark:bg-slate-900 rounded p-2">
                        <div><span class="block font-bold text-slate-800 dark:text-slate-200">${item.bed}</span><span class="text-[9px] uppercase">Beds</span></div>
                        <div><span class="block font-bold text-slate-800 dark:text-slate-200">${item.bath}</span><span class="text-[9px] uppercase">Baths</span></div>
                        <div><span class="block font-bold text-slate-800 dark:text-slate-200">${item.sqft}</span><span class="text-[9px] uppercase">SqFt</span></div>
                    </div>
                    <button onclick="window.selectPropertyCommunity('${item.communityId}', '${item.id}')" class="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2 rounded text-xs transition-colors shadow-sm">View Community</button>
                </div>
            </div>
        `;

        const marker = L.marker([item.lat, item.lng], { icon })
            .bindPopup(popupContent, { closeButton: false, offset: L.point(0, -5), className: isDarkMode ? 'dark-popup' : 'light-popup' })
            .addTo(mapInstance);
        markersRef.current.push(marker);
    });
  }, [filteredInventory, isDarkMode, onSelectCommunity, mapInstance]);

  // --- Click Handler for List Items ---
  const handlePropertyClick = (item: ExtendedInventoryItem) => {
    const community = COMMUNITIES.find(c => c.id === item.communityId);
    if (community && onSelectCommunity) {
        onSelectCommunity(community, item.id);
    }
  };

  const toggleType = (type: string) => {
    if (selectedTypes.includes(type)) { setSelectedTypes(selectedTypes.filter(t => t !== type)); } 
    else { setSelectedTypes([...selectedTypes, type]); }
  };

  const renderPropertyTypeCard = (type: string, Icon: React.ElementType) => {
    const isSelected = selectedTypes.includes(type);
    return (
      <button
        onClick={() => toggleType(type)}
        className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all duration-200 group ${
          isSelected
            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 shadow-sm'
            : 'border-slate-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80'
        }`}
      >
        <div className="flex items-center gap-4">
            <div className={`w-14 h-10 flex items-center justify-center rounded-lg ${isSelected ? 'bg-white/80 dark:bg-slate-800' : 'bg-slate-100 dark:bg-slate-700/50'}`}>
                <Icon className={`w-8 h-8 ${isSelected ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`} accentClass={isSelected ? 'text-emerald-400' : 'text-amber-400'} />
            </div>
            <span className={`font-medium text-sm ${isSelected ? 'text-emerald-900 dark:text-emerald-100' : 'text-slate-700 dark:text-slate-200'}`}>
                {type}
            </span>
        </div>
        {isSelected && (
           <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center text-white">
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
           </div>
        )}
      </button>
    );
  };

  const renderCounter = (label: string, value: number, onChange: (val: number) => void, Icon: React.ElementType) => (
    <div>
        <label className={SECTION_LABEL_CLASS}>{label}</label>
        <div className="flex items-center gap-4">
            <div className="w-12 h-12 flex-shrink-0 flex items-center justify-center bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 shadow-sm">
                 <Icon className="w-8 h-8" accentClass="text-amber-400" />
            </div>
            <div className="flex-grow flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl overflow-hidden p-1">
                <button
                    onClick={() => onChange(Math.max(0, value - 1))}
                    className="w-10 h-10 flex items-center justify-center bg-white dark:bg-slate-700 rounded-lg text-slate-500 hover:text-emerald-600 shadow-sm transition-colors"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 12H4"/></svg>
                </button>
                <div className="flex-1 flex items-center justify-center font-bold text-lg text-slate-800 dark:text-white">
                    {value === 0 ? 'Any' : value}
                    {value > 0 && <span className="text-xs font-normal text-slate-400 ml-0.5">+</span>}
                </div>
                <button
                    onClick={() => onChange(value + 1)}
                    className="w-10 h-10 flex items-center justify-center bg-white dark:bg-slate-700 rounded-lg text-slate-500 hover:text-emerald-600 shadow-sm transition-colors"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"/></svg>
                </button>
            </div>
        </div>
    </div>
  );

  const renderIconToggle = (label: string, value: string, onChange: (val: string) => void, Icon: React.ElementType) => (
      <div>
          <label className={SECTION_LABEL_CLASS}>{label}</label>
          <div className="flex bg-slate-100 dark:bg-slate-800 rounded-lg p-1 gap-1">
              {['Any', 'Yes', 'No'].map((opt) => (
                  <button
                      key={opt}
                      onClick={() => onChange(opt)}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-all ${
                          value === opt 
                              ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm ring-1 ring-emerald-500/20' 
                              : 'text-slate-500 dark:text-slate-400 hover:bg-white/50 dark:hover:bg-slate-700/50'
                      }`}
                  >
                      {opt === 'Yes' && <Icon className="w-3 h-3" accentClass="text-emerald-400" />}
                      {opt}
                  </button>
              ))}
          </div>
      </div>
  );

  return (
    <div className="flex flex-col lg:flex-row h-[calc(100vh-64px)] bg-slate-50 dark:bg-slate-950 overflow-hidden animate-fade-in relative">
        
        {/* MODAL OVERLAY - ADVANCED FILTERS */}
        {isFilterModalOpen && (
            <div className="absolute inset-0 z-[3000] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-fade-in">
                <div className="bg-white dark:bg-slate-900 w-full max-w-4xl max-h-[85vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-scale-in border border-slate-200 dark:border-slate-800">
                    {/* Modal Header */}
                    <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-white dark:bg-slate-900">
                         <h2 className="text-2xl font-semibold font-serif text-slate-900 dark:text-white flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg>
                            </div>
                            Advanced Filters
                        </h2>
                        <button 
                            onClick={() => setIsFilterModalOpen(false)}
                            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>
                    </div>

                    {/* Modal Body - Scrollable */}
                    <div className="flex-1 overflow-y-auto p-8 space-y-8">
                         {/* Search */}
                        <div>
                             <label className={SECTION_LABEL_CLASS}>Keyword Search</label>
                            <div className="relative">
                                <input 
                                    type="text" 
                                    placeholder="Search by address, model name..." 
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-shadow"
                                />
                                <svg className="w-5 h-5 text-slate-400 absolute left-3 top-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                            </div>
                        </div>

                         {/* Home Type */}
                         <div>
                            <label className={SECTION_LABEL_CLASS}>Home Type</label>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {renderPropertyTypeCard('Bungalow', IllustrationBungalow)}
                                {renderPropertyTypeCard('Duplex', IllustrationDuplex)}
                                {renderPropertyTypeCard('Single Family', IllustrationSingleFamily)}
                                {renderPropertyTypeCard('Townhouse', IllustrationTownhouse)}
                            </div>
                        </div>

                        {/* Bed / Bath */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                            {renderCounter('Bedrooms', minBeds, setMinBeds, IconBedLarge)}
                            {renderCounter('Bathrooms', minBaths, setMinBaths, IconBathLarge)}
                        </div>

                        {/* Price Range */}
                        <div>
                            <label className={SECTION_LABEL_CLASS}>Price Range</label>
                            <div className="px-2 pt-2 pb-6">
                                <DualRangeSlider 
                                    min={300000} max={1200000} value={priceRange} 
                                    onChange={setPriceRange}
                                    formatLabel={(val) => `$${(val/1000).toFixed(0)}k`}
                                />
                            </div>
                        </div>

                        {/* Status, Model, Possession */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                            <div>
                                <label className={SECTION_LABEL_CLASS}>Status</label>
                                <select 
                                    value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
                                    className="w-full p-3 border rounded-xl bg-slate-50 dark:bg-slate-800 dark:border-slate-700 dark:text-white text-sm outline-none focus:border-emerald-500 transition-colors cursor-pointer"
                                >
                                    <option value="All">All Statuses</option>
                                    <option value="Available">Available</option>
                                    <option value="Pending">Pending</option>
                                </select>
                            </div>
                            <div>
                                <label className={SECTION_LABEL_CLASS}>Model</label>
                                <select 
                                    value={modelFilter} onChange={(e) => setModelFilter(e.target.value)}
                                    className="w-full p-3 border rounded-xl bg-slate-50 dark:bg-slate-800 dark:border-slate-700 dark:text-white text-sm outline-none focus:border-emerald-500 transition-colors cursor-pointer"
                                >
                                    <option value="">Any Model</option>
                                    {uniqueModels.map(model => (
                                        <option key={model} value={model}>{model}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className={SECTION_LABEL_CLASS}>Possession</label>
                                <div className="grid grid-cols-1 gap-2">
                                    <select
                                        value={possessionFilter} onChange={(e) => setPossessionFilter(e.target.value)}
                                         className="w-full p-3 border rounded-xl bg-slate-50 dark:bg-slate-800 dark:border-slate-700 dark:text-white text-sm outline-none focus:border-emerald-500 transition-colors cursor-pointer"
                                    >
                                        <option value="Any">Any Time</option>
                                        <option value="Immediate">Immediate</option>
                                        <option value="ShortTerm">&lt; 6 Months</option>
                                        <option value="MediumTerm">6-12 Months</option>
                                        <option value="LongTerm">12+ Months</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                         {/* Detailed Features */}
                        <div className="pt-6 border-t border-slate-100 dark:border-slate-800">
                            <p className={SECTION_LABEL_CLASS}>Additional Features</p>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
                                {renderIconToggle('Side Entry', sideEntryFilter, setSideEntryFilter, IconDoor)}
                                {renderIconToggle('Landscaped', landscapedFilter, setLandscapedFilter, IconTree)}
                            </div>
                        </div>
                    </div>

                    {/* Modal Footer - Actions */}
                    <div className="p-6 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-col sm:flex-row gap-4 justify-between items-center">
                         <button
                            onClick={resetFilters}
                            className="order-2 sm:order-1 px-6 py-3.5 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 font-semibold text-sm transition-colors hover:underline"
                         >
                            Reset Filters
                         </button>
                         <button 
                            onClick={() => setIsFilterModalOpen(false)}
                            className="order-1 sm:order-2 w-full sm:w-auto px-10 py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-lg shadow-emerald-600/20 transform active:scale-95 transition-all flex items-center justify-center gap-2"
                         >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                            Show {filteredInventory.length} Properties
                         </button>
                    </div>
                </div>
            </div>
        )}

        {/* LEFT PANEL: RESULTS LIST ONLY */}
        <div className="w-full h-1/2 lg:h-full lg:w-1/3 flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 z-10 shadow-lg">
            {/* Header for List */}
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex justify-between items-center">
                 <h2 className="text-lg font-medium font-serif text-slate-900 dark:text-white">Search Results</h2>
                 <span className="text-xs font-bold bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded text-slate-500 dark:text-slate-400">{filteredInventory.length} Found</span>
            </div>

            {/* List Content */}
            <div className="flex-1 overflow-y-auto p-4 bg-slate-50 dark:bg-slate-900">
                {searchArea && (
                     <div className="mb-4 flex justify-between items-center bg-emerald-50 dark:bg-emerald-900/20 p-3 rounded-lg border border-emerald-100 dark:border-emerald-800">
                        <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium flex items-center gap-1">
                             <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                             Filtering by Map Area
                        </span>
                        <button onClick={() => { setSearchArea(null); drawnItemsRef.current?.clearLayers(); }} className="text-xs text-red-500 hover:text-red-700 font-bold">
                            Clear
                        </button>
                    </div>
                )}
                
                <div className="space-y-3 pb-8">
                    {filteredInventory.length > 0 ? filteredInventory.map(item => (
                        <div 
                            key={item.id} 
                            onClick={() => handlePropertyClick(item)}
                            className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md transition-all group cursor-pointer animate-slide-up hover:border-emerald-400 dark:hover:border-emerald-600 hover:-translate-y-1"
                        >
                            <div className="flex justify-between items-start">
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className={`w-2 h-2 rounded-full ${item.status === 'Available' ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wide">{item.status}</span>
                                    </div>
                                    <h4 className="font-semibold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">{item.address}</h4>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">{item.model} • {item.type}</p>
                                </div>
                                <div className="text-right">
                                    <div className="font-bold text-emerald-600 dark:text-emerald-400">{item.price}</div>
                                    <div className="text-xs text-slate-400 mt-1">{item.sqft} sqft</div>
                                </div>
                            </div>
                            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700 flex gap-4 text-xs text-slate-600 dark:text-slate-400">
                                <span>{item.bed} Beds</span>
                                <span>{item.bath} Baths</span>
                                <span>{item.garageType}</span>
                            </div>
                        </div>
                    )) : (
                        <div className="text-center py-10 flex flex-col items-center">
                            <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-4 text-slate-400">
                                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                            </div>
                            <h3 className="text-slate-900 dark:text-white font-medium mb-1">No properties found</h3>
                            <p className="text-slate-400 text-sm mb-4">Try adjusting your filters or search area.</p>
                            <button onClick={() => setIsFilterModalOpen(true)} className="text-emerald-600 font-medium text-sm hover:underline">Open Filters</button>
                        </div>
                    )}
                </div>
            </div>
        </div>

        {/* RIGHT PANEL: MAP & FAB */}
        <div className="w-full h-1/2 lg:h-full lg:w-2/3 relative border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800">
            <div ref={mapContainerRef} className="absolute inset-0 z-0 bg-slate-100 dark:bg-slate-900" />
            <div className="absolute top-4 left-1/2 transform -translate-x-1/2 z-[1000] bg-white/90 dark:bg-slate-900/90 backdrop-blur px-4 py-2 rounded-full shadow-lg border border-slate-200 dark:border-slate-700 flex items-center gap-2 pointer-events-none">
                 <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                 <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Draw on map to filter</span>
            </div>

            {/* FLOATING ACTION BUTTON (FAB) FOR FILTERS */}
            <button 
                onClick={() => setIsFilterModalOpen(true)}
                className="absolute bottom-8 right-8 z-[2000] w-16 h-16 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full shadow-2xl flex items-center justify-center transition-transform hover:scale-105 active:scale-95 group"
                title="Open Filters"
            >
                <div className="relative">
                    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg>
                    {/* Badge if filters are active */}
                    {(priceRange[0] > 300000 || priceRange[1] < 1200000 || statusFilter !== 'All' || selectedTypes.length > 0 || minBeds > 0) && (
                        <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-emerald-600"></span>
                    )}
                </div>
            </button>
        </div>
    </div>
  );
};