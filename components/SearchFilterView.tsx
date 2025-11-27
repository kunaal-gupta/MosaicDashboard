import React, { useEffect, useState, useRef, useMemo } from 'react';
import { COMMUNITIES, INVENTORY_DATA } from '../constants';
import { InventoryItem, Community } from '../types';

declare const L: any;

interface SearchFilterViewProps {
  isDarkMode: boolean;
  onSelectCommunity?: (community: Community) => void;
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

export const SearchFilterView: React.FC<SearchFilterViewProps> = ({ isDarkMode, onSelectCommunity }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  
  // Use State for map instance to trigger effects reliably
  const [mapInstance, setMapInstance] = useState<any>(null);
  
  const drawnItemsRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);

  // Filter States
  const [priceRange, setPriceRange] = useState<[number, number]>([300000, 1000000]);
  const [sqftRange, setSqftRange] = useState<[number, number]>([500, 4000]);
  const [minBeds, setMinBeds] = useState(0);
  const [minBaths, setMinBaths] = useState(0);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [searchArea, setSearchArea] = useState<{ lat: number, lng: number }[] | null>(null);

  // --- Data Preparation ---
  const allInventory: ExtendedInventoryItem[] = useMemo(() => {
    let items: ExtendedInventoryItem[] = [];
    COMMUNITIES.forEach(comm => {
      const commInventory = INVENTORY_DATA[comm.id] || [];
      commInventory.forEach((item, index) => {
        // Add slight random jitter to community center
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

  // --- Filtering Logic ---
  const filteredInventory = useMemo(() => {
    return allInventory.filter(item => {
      const price = parseInt(item.price.replace(/[^0-9]/g, '')) || 0;
      if (price < priceRange[0] || price > priceRange[1]) return false;
      if (item.sqft < sqftRange[0] || item.sqft > sqftRange[1]) return false;
      if (item.bed < minBeds) return false;
      if (item.bath < minBaths) return false;
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (selectedTypes.length > 0) {
        const matchesType = selectedTypes.some(t => item.type.toLowerCase().includes(t.toLowerCase()));
        if (!matchesType) return false;
      }
      if (searchArea) {
        const inside = isPointInPolygon({ lat: item.lat, lng: item.lng }, searchArea);
        if (!inside) return false;
      }
      return true;
    });
  }, [allInventory, priceRange, sqftRange, minBeds, minBaths, selectedTypes, statusFilter, searchArea]);

  // --- Effect 1: Map Initialization (Runs Once) ---
  useEffect(() => {
    if (!mapContainerRef.current) return;
    
    // Init Map
    const map = L.map(mapContainerRef.current, {
      center: [53.50, -113.55],
      zoom: 10,
      zoomControl: false,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);
    
    // Feature Group for Drawn Items
    const drawnItems = new L.FeatureGroup();
    map.addLayer(drawnItems);
    drawnItemsRef.current = drawnItems;

    // Expose function for popup button
    (window as any).selectPropertyCommunity = (communityId: string) => {
      const community = COMMUNITIES.find(c => c.id === communityId);
      if (community && onSelectCommunity) {
          onSelectCommunity(community);
      }
    };

    // Styles for drawing visibility
    const drawStyles = {
      color: '#10b981', // emerald-500
      weight: 5,        // Extra thick for visibility
      opacity: 1,
      fillColor: '#10b981',
      fillOpacity: 0.4, // Darker fill to see area clearly
      dashArray: ''
    };

    // Init Draw Control
    const drawControl = new L.Control.Draw({
      edit: {
        featureGroup: drawnItems,
        remove: true
      },
      draw: {
        polygon: {
          allowIntersection: false,
          showArea: true,
          drawError: {
            color: '#ef4444',
            message: '<strong>Error:</strong> Shapes cannot intersect!'
          },
          shapeOptions: drawStyles
        },
        rectangle: {
            shapeOptions: drawStyles
        },
        circle: false,
        polyline: false,
        marker: false,
        circlemarker: false
      }
    });
    map.addControl(drawControl);

    // Handle Draw Events
    map.on(L.Draw.Event.CREATED, (e: any) => {
      const layer = e.layer;
      layer.setStyle(drawStyles);
      drawnItems.clearLayers(); 
      drawnItems.addLayer(layer);
      
      const latlngs = layer.getLatLngs()[0]; 
      setSearchArea(latlngs);
    });

    map.on(L.Draw.Event.DELETED, () => {
      setSearchArea(null);
    });

    // Save map instance to state to trigger other effects
    setMapInstance(map);
    
    // Resize Handling
    const resizeObserver = new ResizeObserver(() => {
        map.invalidateSize();
    });
    resizeObserver.observe(mapContainerRef.current);
    
    return () => {
      resizeObserver.disconnect();
      map.remove();
    };
  }, []); // Runs once on mount


  // --- Effect 2: Handle Tiles (Runs when map is ready OR theme changes) ---
  useEffect(() => {
    if (!mapInstance) return;

    const tileUrl = isDarkMode 
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
    
    // Aggressively clear any existing tile layers to prevent conflicts/grey screen
    mapInstance.eachLayer((layer: any) => {
        if (layer instanceof L.TileLayer) {
            mapInstance.removeLayer(layer);
        }
    });

    // Add the correct tile layer
    L.tileLayer(tileUrl, {
        attribution: '&copy; OpenStreetMap &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 20
    }).addTo(mapInstance);
    
    // Force a resize calculation after adding tiles
    setTimeout(() => {
        mapInstance.invalidateSize();
    }, 200);

  }, [mapInstance, isDarkMode]);


  // --- Effect 3: Restore Shape if Exists (Runs when searchArea changes) ---
  useEffect(() => {
      if (!mapInstance || !drawnItemsRef.current) return;
      
      // If we have a search area but no visual layer (e.g. after remount), restore it
      if (searchArea && drawnItemsRef.current.getLayers().length === 0) {
          const polygon = L.polygon(searchArea, {
            color: '#10b981',
            weight: 5,
            opacity: 1,
            fillColor: '#10b981',
            fillOpacity: 0.4
          });
          drawnItemsRef.current.addLayer(polygon);
      }
  }, [mapInstance, searchArea]);


  // --- Effect 4: Update Markers (Runs when filteredInventory changes) ---
  useEffect(() => {
    if (!mapInstance) return;

    // Clear old markers
    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    filteredInventory.forEach(item => {
        const color = item.status === 'Available' ? '#10b981' : (item.status === 'Pending' ? '#f59e0b' : '#64748b');
        
        const markerHtml = `
            <div style="
                background-color: ${color};
                width: 14px;
                height: 14px;
                border-radius: 50%;
                border: 2px solid white;
                box-shadow: 0 2px 5px rgba(0,0,0,0.3);
            "></div>
        `;

        const icon = L.divIcon({
            className: 'custom-dot-marker',
            html: markerHtml,
            iconSize: [14, 14],
            iconAnchor: [7, 7]
        });

        const tooltipContent = `
            <div class="font-sans text-center">
                <div class="font-bold text-slate-900">${item.price}</div>
                <div class="text-[10px] text-slate-500 font-medium truncate max-w-[120px]">${item.address}</div>
            </div>
        `;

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
                        <div>
                            <span class="block font-bold text-slate-800 dark:text-slate-200">${item.bed}</span>
                            <span class="text-[9px] uppercase">Beds</span>
                        </div>
                        <div>
                            <span class="block font-bold text-slate-800 dark:text-slate-200">${item.bath}</span>
                            <span class="text-[9px] uppercase">Baths</span>
                        </div>
                        <div>
                            <span class="block font-bold text-slate-800 dark:text-slate-200">${item.sqft}</span>
                            <span class="text-[9px] uppercase">SqFt</span>
                        </div>
                    </div>
                    <button 
                        onclick="window.selectPropertyCommunity('${item.communityId}')"
                        class="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2 rounded text-xs transition-colors shadow-sm"
                    >
                        View Community
                    </button>
                </div>
            </div>
        `;

        const marker = L.marker([item.lat, item.lng], { icon })
            .bindTooltip(tooltipContent, {
                direction: 'top',
                offset: [0, -8],
                opacity: 1
            })
            .bindPopup(popupContent, {
                closeButton: false,
                offset: L.point(0, -5),
                className: isDarkMode ? 'dark-popup' : 'light-popup'
            })
            .addTo(mapInstance);
        
        markersRef.current.push(marker);
    });
  }, [filteredInventory, isDarkMode, onSelectCommunity, mapInstance]);

  const toggleType = (type: string) => {
    if (selectedTypes.includes(type)) {
        setSelectedTypes(selectedTypes.filter(t => t !== type));
    } else {
        setSelectedTypes([...selectedTypes, type]);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row h-[calc(100vh-64px)] bg-slate-50 dark:bg-slate-950 overflow-hidden animate-fade-in">
        
        {/* LEFT PANEL: FILTERS & LIST */}
        <div className="w-full h-1/2 lg:h-full lg:w-1/3 flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 z-10 shadow-lg">
            
            {/* Filter Header */}
            <div className="p-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-y-auto max-h-[40vh] lg:max-h-none">
                <h2 className="text-xl font-medium font-serif text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg>
                    Advanced Filters
                </h2>
                
                <div className="space-y-6">
                    {/* Price Range */}
                    <div>
                        <label className="text-xs font-semibold text-slate-500 uppercase mb-2 block">Price Range</label>
                        <div className="flex gap-4 items-center">
                            <input 
                                type="number" 
                                value={priceRange[0]} 
                                onChange={(e) => setPriceRange([parseInt(e.target.value) || 0, priceRange[1]])}
                                className="w-full p-2 border rounded bg-slate-50 dark:bg-slate-800 dark:border-slate-700 dark:text-white text-sm"
                            />
                            <span className="text-slate-400">-</span>
                            <input 
                                type="number" 
                                value={priceRange[1]} 
                                onChange={(e) => setPriceRange([priceRange[0], parseInt(e.target.value) || 0])}
                                className="w-full p-2 border rounded bg-slate-50 dark:bg-slate-800 dark:border-slate-700 dark:text-white text-sm"
                            />
                        </div>
                    </div>

                    {/* SqFt Range */}
                    <div>
                        <label className="text-xs font-semibold text-slate-500 uppercase mb-2 block">Square Footage</label>
                        <div className="flex gap-4 items-center">
                            <input 
                                type="number" 
                                value={sqftRange[0]} 
                                onChange={(e) => setSqftRange([parseInt(e.target.value) || 0, sqftRange[1]])}
                                placeholder="Min"
                                className="w-full p-2 border rounded bg-slate-50 dark:bg-slate-800 dark:border-slate-700 dark:text-white text-sm"
                            />
                            <span className="text-slate-400">-</span>
                            <input 
                                type="number" 
                                value={sqftRange[1]} 
                                onChange={(e) => setSqftRange([sqftRange[0], parseInt(e.target.value) || 0])}
                                placeholder="Max"
                                className="w-full p-2 border rounded bg-slate-50 dark:bg-slate-800 dark:border-slate-700 dark:text-white text-sm"
                            />
                        </div>
                    </div>

                    {/* Beds & Baths */}
                    <div className="flex gap-4">
                        <div className="w-1/2">
                            <label className="text-xs font-semibold text-slate-500 uppercase mb-2 block">Min Beds: {minBeds}</label>
                            <input 
                                type="range" min="0" max="6" step="1" 
                                value={minBeds} onChange={(e) => setMinBeds(parseInt(e.target.value))}
                                className="w-full accent-emerald-500 cursor-pointer"
                            />
                        </div>
                        <div className="w-1/2">
                            <label className="text-xs font-semibold text-slate-500 uppercase mb-2 block">Min Baths: {minBaths}</label>
                            <input 
                                type="range" min="0" max="5" step="0.5" 
                                value={minBaths} onChange={(e) => setMinBaths(parseFloat(e.target.value))}
                                className="w-full accent-emerald-500 cursor-pointer"
                            />
                        </div>
                    </div>

                    {/* Property Type */}
                    <div>
                        <label className="text-xs font-semibold text-slate-500 uppercase mb-2 block">Property Type</label>
                        <div className="flex flex-wrap gap-2">
                            {['Single Family', 'Duplex', 'Townhouse', 'Estate'].map(type => (
                                <button
                                    key={type}
                                    onClick={() => toggleType(type)}
                                    className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                                        selectedTypes.includes(type)
                                            ? 'bg-emerald-100 border-emerald-500 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100'
                                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-emerald-300'
                                    }`}
                                >
                                    {type}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* Filtered Results List */}
            <div className="flex-1 overflow-y-auto p-4 bg-slate-50 dark:bg-slate-950">
                <div className="flex justify-between items-center mb-4 px-2">
                    <span className="text-sm text-slate-500 font-medium">{filteredInventory.length} Properties Found</span>
                    {searchArea && (
                        <button 
                            onClick={() => {
                                setSearchArea(null);
                                drawnItemsRef.current?.clearLayers();
                            }}
                            className="text-xs text-red-500 hover:underline flex items-center"
                        >
                            <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"/></svg>
                            Clear Map Selection
                        </button>
                    )}
                </div>
                
                <div className="space-y-3 pb-8">
                    {filteredInventory.length > 0 ? filteredInventory.map(item => (
                        <div key={item.id} className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md transition-all group cursor-pointer animate-slide-up">
                            <div className="flex justify-between items-start">
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className={`w-2 h-2 rounded-full ${item.status === 'Available' ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wide">{item.status}</span>
                                    </div>
                                    <h4 className="font-semibold text-slate-900 dark:text-white">{item.address}</h4>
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
                        <div className="text-center py-10">
                            <p className="text-slate-400 text-sm">No properties found in this area.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>

        {/* RIGHT PANEL: MAP */}
        <div className="w-full h-1/2 lg:h-full lg:w-2/3 relative border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800">
            <div ref={mapContainerRef} className="absolute inset-0 z-0 bg-slate-100 dark:bg-slate-900" />
            
            {/* Draw Help Text Overlay */}
            <div className="absolute top-4 left-1/2 transform -translate-x-1/2 z-[1000] bg-white/90 dark:bg-slate-900/90 backdrop-blur px-4 py-2 rounded-full shadow-lg border border-slate-200 dark:border-slate-700 flex items-center gap-2 pointer-events-none">
                 <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                 <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Use the toolbar to sketch an area to filter</span>
            </div>
        </div>
    </div>
  );
};