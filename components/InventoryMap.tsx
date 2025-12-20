
import React, { useEffect, useRef, useState } from 'react';
import { COMMUNITIES } from '../constants';
import { Community, Landmark } from '../types';

declare const L: any;

interface InventoryMapProps {
  isDarkMode: boolean;
  onSelectCommunity: (community: Community) => void;
}

// --- Custom Styles for 3D Effects (Static) ---
const MAP_STYLES = `
  /* Boundary Glow Effect */
  .boundary-glow {
    filter: drop-shadow(0 0 8px rgba(239, 68, 68, 0.6));
  }

  /* Floating Label (Static 3D look) */
  .floating-label {
    transform: translateY(-8px);
  }

  /* Leaflet Cleanup */
  .leaflet-pane { z-index: 10; }
  .leaflet-top, .leaflet-bottom { z-index: 50; }
  .custom-map-marker { background: transparent; border: none; }
`;

// --- Icons & Helpers ---

const getLandmarkIconHtml = (type: string) => {
  let icon = '';
  let colorClass = '';
  
  switch(type) {
    case 'School':
      colorClass = 'bg-blue-500';
      icon = '<path d="M12 14l9-5-9-5-9 5 9 5z" /><path d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5l4-2.222" />';
      break;
    case 'Hospital':
      colorClass = 'bg-red-500';
      icon = '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />';
      break;
    case 'Shopping':
      colorClass = 'bg-pink-500';
      icon = '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />';
      break;
    case 'Park':
      colorClass = 'bg-emerald-500';
      icon = '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 10l7-7m0 0l7 7m-7-7v18" />';
      break;
    case 'Food':
      colorClass = 'bg-orange-500';
      icon = '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />';
      break;
    default:
      colorClass = 'bg-gray-500';
      icon = '';
  }

  return `
    <div class="relative group cursor-pointer">
      <div class="w-8 h-8 rounded-full ${colorClass} flex items-center justify-center shadow-lg border-2 border-white transform hover:scale-110 hover:-translate-y-1 relative z-10 transition-transform duration-200">
        <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            ${icon}
        </svg>
      </div>
      <div class="absolute -bottom-2 left-1/2 -translate-x-1/2 w-6 h-2 bg-black/20 blur-sm rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-200"></div>
    </div>
  `;
};

// Generates a more complex, realistic looking boundary polygon
const getMockBoundary = (lat: number, lng: number) => {
  // Irregular offsets to simulate a real land plot/neighbourhood boundary
  return [
    [lat + 0.008, lng - 0.006],
    [lat + 0.007, lng + 0.002],
    [lat + 0.004, lng + 0.009],
    [lat - 0.002, lng + 0.011],
    [lat - 0.006, lng + 0.006],
    [lat - 0.008, lng - 0.003],
    [lat - 0.005, lng - 0.009],
    [lat + 0.002, lng - 0.010]
  ];
};

export const InventoryMap: React.FC<InventoryMapProps> = ({ isDarkMode, onSelectCommunity }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const landmarkLayerRef = useRef<any>(null);
  const boundaryLayerRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]); 
  
  // State
  const [activeCommunity, setActiveCommunity] = useState<Community | null>(null);

  // --- Initialize Map ---
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [53.50, -113.55],
      zoom: 10,
      zoomControl: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      attributionControl: false,
      zoomAnimation: false, // Disabled global zoom animation
      fadeAnimation: false,
      markerZoomAnimation: false
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    
    // Layers
    boundaryLayerRef.current = L.featureGroup().addTo(map);
    landmarkLayerRef.current = L.featureGroup().addTo(map);
    mapInstanceRef.current = map;

    initializeMarkers(map);

    // Click on empty map to reset
    map.on('click', () => {
        setActiveCommunity(null);
    });

    return () => {
        if (mapInstanceRef.current) {
            mapInstanceRef.current.remove();
            mapInstanceRef.current = null;
        }
    };
  }, []);

  // --- Initialize Markers Function ---
  const initializeMarkers = (map: any) => {
      markersRef.current.forEach(m => m.remove());
      markersRef.current = [];

      COMMUNITIES.forEach((c: Community) => {
        // Modern Blue Badge Marker - No animation delay
        const markerHtml = `
          <div class="relative group cursor-pointer">
            <div class="w-12 h-12 rounded-full bg-[#3b82f6] text-white flex items-center justify-center shadow-[0_10px_20px_rgba(37,99,235,0.4)] border-[3px] border-white font-bold text-sm z-20 relative transition-transform duration-200 group-hover:scale-110 group-hover:bg-[#2563eb] group-hover:-translate-y-2">
              ${c.inventoryCount}
            </div>
            <div class="absolute -bottom-3 left-1/2 -translate-x-1/2 w-8 h-2 bg-black/30 blur-md rounded-full transition-all duration-200 group-hover:w-6 group-hover:opacity-70"></div>
            <div class="absolute -top-2 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[8px] border-t-white opacity-0 group-hover:opacity-100 transition-opacity duration-200 transform -translate-y-1"></div>
          </div>
        `;
  
        const icon = L.divIcon({
          className: 'custom-map-marker',
          html: markerHtml,
          iconSize: [48, 48],
          iconAnchor: [24, 48]
        });
  
        const marker = L.marker([c.lat, c.lng], { icon: icon }).addTo(map);
        
        // --- High-End Hover Tooltip ---
        const tooltipContent = `
            <div class="p-3 bg-white/95 backdrop-blur-md rounded-xl shadow-2xl border border-slate-100 min-w-[160px]">
                <h3 class="font-bold text-slate-900 text-sm mb-1 font-serif tracking-tight">${c.name}</h3>
                <div class="flex items-center justify-between gap-3 text-xs border-t border-slate-100 pt-2 mt-1">
                    <span class="font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">${c.inventoryCount} Homes</span>
                    <span class="text-slate-500 font-medium">from ${c.minPrice}</span>
                </div>
            </div>
        `;

        marker.bindTooltip(tooltipContent, {
            direction: 'top',
            offset: [0, -50],
            className: 'bg-transparent border-0 shadow-none p-0', 
            opacity: 1
        });

        // --- Click Interaction ---
        marker.on('click', (e: any) => {
          L.DomEvent.stopPropagation(e);
          marker.closeTooltip();
          setActiveCommunity(c);
        });

        markersRef.current.push(marker);
      });
  };

  // --- Handle Active Community State ---
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (activeCommunity) {
      // 1. Clear Old Layers
      landmarkLayerRef.current.clearLayers();
      boundaryLayerRef.current.clearLayers();

      // 2. Add "Legit" Boundary Polygon with Glow
      const boundaryPoints = getMockBoundary(activeCommunity.lat, activeCommunity.lng);
      const polygon = L.polygon(boundaryPoints, {
        color: '#ef4444',       
        weight: 3,
        opacity: 1,
        dashArray: '10, 8',    
        fillColor: '#ef4444',
        fillOpacity: 0.1,
        className: 'boundary-glow' // CSS Class for Glow
      }).addTo(boundaryLayerRef.current);

      // 3. INSTANT ZOOM: Fit Bounds (animate: false)
      map.fitBounds(polygon.getBounds(), {
        paddingTopLeft: [50, 50],  
        paddingBottomRight: [50, 50],
        animate: false 
      });

      // 4. Add "Area Label" Marker
      const labelIcon = L.divIcon({
          className: 'area-label-marker',
          html: `
            <div class="flex flex-col items-center floating-label">
                <div class="px-4 py-2 bg-slate-900/90 backdrop-blur-xl text-white font-serif font-bold rounded-full shadow-2xl border border-white/20 text-sm whitespace-nowrap mb-1 transform translate-y-1">
                    ${activeCommunity.name}
                </div>
                <div class="w-px h-8 bg-gradient-to-b from-slate-900 to-transparent opacity-50"></div>
                <div class="w-2 h-2 bg-slate-900 rounded-full opacity-20 blur-sm"></div>
            </div>
          `,
          iconSize: [200, 80],
          iconAnchor: [100, 80] 
      });
      L.marker([activeCommunity.lat, activeCommunity.lng], { icon: labelIcon, zIndexOffset: 1000 }).addTo(landmarkLayerRef.current);

      // 5. Add Landmark Markers INSTANTLY
      if (activeCommunity.landmarks) {
        activeCommunity.landmarks.forEach((l: Landmark) => {
          const icon = L.divIcon({
            className: 'custom-landmark-marker',
            html: getLandmarkIconHtml(l.type),
            iconSize: [40, 40],
            iconAnchor: [20, 20]
          });

          if (!landmarkLayerRef.current) return;
          const marker = L.marker([l.lat, l.lng], { icon }).addTo(landmarkLayerRef.current);
          
          marker.bindTooltip(`
            <div class="text-center px-2 py-1 bg-white/90 backdrop-blur rounded shadow-lg border border-slate-100 transform -translate-y-1">
              <div class="font-bold text-[9px] text-slate-800 uppercase tracking-wide leading-tight">${l.name}</div>
            </div>
          `, { 
            permanent: true, 
            direction: 'top', 
            className: 'bg-transparent border-0 shadow-none p-0',
            offset: [0, -28]
          });
        });
      }

    } else {
      // Instant Reset
      map.setView([53.50, -113.55], 10, { animate: false });
      landmarkLayerRef.current.clearLayers();
      boundaryLayerRef.current.clearLayers();
    }

  }, [activeCommunity]);

  // --- Tile Layer Management ---
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    if (tileLayerRef.current) tileLayerRef.current.remove();

    const tileUrl = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
    tileLayerRef.current = L.tileLayer(tileUrl, {
      attribution: '&copy; CARTO',
      subdomains: 'abcd',
      maxZoom: 20
    }).addTo(mapInstanceRef.current);
  }, []);

  return (
    <div className="relative w-full h-full bg-slate-100 overflow-hidden group rounded-[2rem]">
      {/* Inject Custom Styles */}
      <style>{MAP_STYLES}</style>

      {/* Map Container */}
      <div ref={mapContainerRef} className="absolute inset-0 z-0" style={{ zIndex: 0 }} />
      
      {/* Dynamic Overlay: Active Community Info - INSTANT APPEARANCE */}
      {activeCommunity && (
           <div className="absolute top-6 left-6 z-[1000]">
               <div className="bg-white/80 backdrop-blur-xl p-6 rounded-2xl shadow-2xl border border-white/50 min-w-[260px] relative overflow-hidden group/card">
                  
                  {/* Shine Effect */}
                  <div className="absolute inset-0 bg-gradient-to-tr from-white/40 to-transparent opacity-0 group-hover/card:opacity-100 transition-opacity duration-200 pointer-events-none"></div>

                  {/* Community Name */}
                  <h3 className="font-bold font-serif text-3xl text-slate-900 leading-tight mb-1 relative z-10">{activeCommunity.name}</h3>
                  
                  {/* Type */}
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4 relative z-10">{activeCommunity.type}</p>
                  
                  <div className="h-px w-full bg-gradient-to-r from-slate-200 to-transparent my-4 relative z-10"></div>

                  {/* Stats */}
                  <div className="space-y-1 relative z-10">
                      <div className="flex items-baseline gap-1 text-slate-900">
                          <span className="text-sm font-medium text-slate-400">from</span>
                          <span className="font-bold text-xl">{activeCommunity.minPrice}</span>
                      </div>
                      <div className="flex items-center gap-2 text-emerald-600 font-bold bg-emerald-50 w-fit px-2 py-1 rounded-md">
                          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                          <span className="text-xs">{activeCommunity.inventoryCount} Homes Available</span>
                      </div>
                  </div>

                  <button 
                    onClick={() => onSelectCommunity(activeCommunity)}
                    className="w-full mt-6 bg-slate-900 hover:bg-black text-white py-3 rounded-xl text-xs font-bold uppercase tracking-widest shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 group/btn relative z-10"
                  >
                      Explore
                      <svg className="w-3 h-3 transition-transform group-hover/btn:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 8l4 4m0 0l-4 4m4-4H3" /></svg>
                  </button>
               </div>
           </div>
      )}

      {/* COMPACT Legend - Hidden instantly on selection */}
      {!activeCommunity && (
          <div className="absolute bottom-6 left-6 z-[1000]">
            <div className="bg-white/90 backdrop-blur-md shadow-lg shadow-slate-200/50 rounded-full border border-white/50 px-5 py-3 flex items-center gap-6">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mr-2">Legend</span>
                
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-[#3b82f6] border border-white shadow-sm"></div>
                    <span className="text-[10px] font-bold text-slate-700">Property</span>
                </div>
                
                <div className="w-px h-4 bg-slate-200"></div>
                
                <div className="flex items-center gap-4">
                    {[
                        { color: 'bg-blue-500', label: 'School' },
                        { color: 'bg-red-500', label: 'Hospital' },
                        { color: 'bg-pink-500', label: 'Shop' },
                        { color: 'bg-emerald-500', label: 'Park' },
                        { color: 'bg-orange-500', label: 'Food' }
                    ].map((item) => (
                        <div key={item.label} className="flex items-center gap-1.5" title={item.label}>
                            <div className={`w-2 h-2 rounded-full ${item.color} border border-white shadow-sm`}></div>
                            <span className="text-[9px] font-medium text-slate-500 hidden sm:block">{item.label}</span>
                        </div>
                    ))}
                </div>
            </div>
          </div>
      )}

      {/* Reset View Button */}
      {activeCommunity && (
          <button 
            onClick={(e) => {
                e.stopPropagation();
                setActiveCommunity(null);
            }}
            className="absolute top-6 right-6 z-[1000] bg-white/90 backdrop-blur text-slate-600 hover:text-slate-900 px-4 py-2 rounded-xl shadow-lg border border-white/50 hover:bg-white transition-all flex items-center gap-2 group active:scale-95"
          >
              <span className="text-[10px] font-bold uppercase tracking-widest group-hover:pr-1 transition-all">Close View</span>
              <svg className="w-3 h-3 transition-transform group-hover:rotate-90" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
      )}
    </div>
  );
};
