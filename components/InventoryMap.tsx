
import React, { useEffect, useRef, useState } from 'react';
import { COMMUNITIES } from '../constants';
import { Community, Landmark } from '../types';

declare const L: any;

interface InventoryMapProps {
  isDarkMode: boolean;
  onSelectCommunity: (community: Community) => void;
}

// --- Icons & Helpers ---

const getLandmarkIconHtml = (type: string) => {
  let icon = '';
  let colorClass = '';
  
  switch(type) {
    case 'School':
      colorClass = 'bg-[#3b82f6]'; // Blue
      icon = '<svg xmlns="http://www.w3.org/2000/svg" class="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M12 14l9-5-9-5-9 5 9 5z" /><path d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5l4-2.222" /></svg>';
      break;
    case 'Hospital':
      colorClass = 'bg-[#ef4444]'; // Red
      icon = '<svg xmlns="http://www.w3.org/2000/svg" class="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>';
      break;
    case 'Shopping':
      colorClass = 'bg-[#ec4899]'; // Pink
      icon = '<svg xmlns="http://www.w3.org/2000/svg" class="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" /></svg>';
      break;
    case 'Park':
      colorClass = 'bg-[#10b981]'; // Emerald
      icon = '<svg xmlns="http://www.w3.org/2000/svg" class="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 10l7-7m0 0l7 7m-7-7v18" /></svg>';
      break;
    case 'Food':
      colorClass = 'bg-[#f97316]'; // Orange
      icon = '<svg xmlns="http://www.w3.org/2000/svg" class="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" /></svg>';
      break;
    default:
      colorClass = 'bg-gray-500';
      icon = '';
  }

  return `
    <div class="w-6 h-6 rounded-full ${colorClass} flex items-center justify-center shadow-lg border border-white transform transition-all duration-500 hover:scale-110">
      ${icon}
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
      zoomAnimation: true,
      fadeAnimation: true,
      markerZoomAnimation: true
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    
    // Layers
    landmarkLayerRef.current = L.featureGroup().addTo(map);
    boundaryLayerRef.current = L.featureGroup().addTo(map);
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
        // Modern Blue Badge Marker
        const markerHtml = `
          <div class="relative group cursor-pointer transition-all duration-300">
            <div class="w-10 h-10 rounded-full bg-[#3b82f6] text-white flex items-center justify-center shadow-xl border-4 border-white font-bold text-xs z-20 relative transition-transform duration-300 hover:scale-110 hover:bg-[#2563eb]">
              ${c.inventoryCount}
            </div>
            <div class="absolute -bottom-2 left-1/2 -translate-x-1/2 w-6 h-1.5 bg-black/20 blur-sm rounded-full transition-opacity opacity-50"></div>
          </div>
        `;
  
        const icon = L.divIcon({
          className: 'custom-map-marker',
          html: markerHtml,
          iconSize: [40, 40],
          iconAnchor: [20, 20]
        });
  
        const marker = L.marker([c.lat, c.lng], { icon: icon }).addTo(map);
        
        // --- Hover Tooltip (Restored) ---
        const tooltipContent = `
            <div class="px-3 py-2 bg-white rounded-lg shadow-xl border border-slate-100 min-w-[140px]">
                <h3 class="font-bold text-slate-900 text-sm mb-1 font-serif">${c.name}</h3>
                <div class="flex items-center justify-between gap-3 text-xs">
                    <span class="font-bold text-emerald-600">${c.inventoryCount} Homes</span>
                    <span class="text-slate-400">from ${c.minPrice}</span>
                </div>
            </div>
        `;

        marker.bindTooltip(tooltipContent, {
            direction: 'top',
            offset: [0, -22],
            className: 'bg-transparent border-0 shadow-none p-0', // Remove default leaflet styles to use our own
            opacity: 1
        });

        // --- Click Interaction ---
        marker.on('click', (e: any) => {
          L.DomEvent.stopPropagation(e);
          marker.closeTooltip(); // Hide tooltip on click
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

      // 2. Add "Legit" Boundary Polygon
      const boundaryPoints = getMockBoundary(activeCommunity.lat, activeCommunity.lng);
      const polygon = L.polygon(boundaryPoints, {
        color: '#ef4444',       // Red like Google Maps search result
        weight: 2,
        opacity: 0.8,
        dashArray: '10, 10',    // Distinct dashed line
        fillColor: '#ef4444',
        fillOpacity: 0.05       // Very subtle red fill
      }).addTo(boundaryLayerRef.current);

      // 3. SMART ZOOM: Fit Bounds to Polygon
      // map.flyToBounds automatically adjusts zoom and center to fit the boundary
      // paddingTopLeft accounts for the floating card overlay so it doesn't cover the map content
      map.flyToBounds(polygon.getBounds(), {
        paddingTopLeft: [20, 20],  
        paddingBottomRight: [20, 20],
        animate: true,
        duration: 1.2
      });

      // 4. Add "Area Label" Marker (Floating Label)
      const labelIcon = L.divIcon({
          className: 'area-label-marker',
          html: `
            <div class="flex flex-col items-center animate-scale-in">
                <div class="px-3 py-1 bg-slate-900/90 backdrop-blur-md text-white font-serif font-bold rounded-full shadow-2xl border border-white/20 text-xs whitespace-nowrap mb-1 transform translate-y-1">
                    ${activeCommunity.name}
                </div>
                <div class="w-px h-6 bg-gradient-to-b from-slate-900 to-transparent opacity-50"></div>
            </div>
          `,
          iconSize: [150, 60],
          iconAnchor: [75, 55] 
      });
      L.marker([activeCommunity.lat, activeCommunity.lng], { icon: labelIcon, zIndexOffset: 1000 }).addTo(landmarkLayerRef.current);

      // 5. Add Landmark Markers
      if (activeCommunity.landmarks) {
        activeCommunity.landmarks.forEach((l: Landmark, index: number) => {
          const icon = L.divIcon({
            className: 'custom-landmark-marker',
            html: getLandmarkIconHtml(l.type),
            iconSize: [24, 24],
            iconAnchor: [12, 12]
          });

          setTimeout(() => {
              if (!landmarkLayerRef.current) return;
              const marker = L.marker([l.lat, l.lng], { icon }).addTo(landmarkLayerRef.current);
              
              marker.bindTooltip(`
                <div class="text-center px-1.5 py-0.5 bg-white/95 backdrop-blur rounded shadow-sm border border-slate-100">
                  <div class="font-bold text-[8px] text-slate-800 uppercase tracking-wide leading-tight">${l.name}</div>
                </div>
              `, { 
                permanent: true, 
                direction: 'top', 
                className: 'bg-transparent border-0 shadow-none p-0',
                offset: [0, -14]
              });
          }, index * 120 + 800); // Slight delay to wait for zoom to finish
        });
      }

    } else {
      map.flyTo([53.50, -113.55], 10, {
        animate: true,
        duration: 1.2,
        easeLinearity: 0.25
      });
      landmarkLayerRef.current.clearLayers();
      boundaryLayerRef.current.clearLayers();
    }

  }, [activeCommunity]);

  // --- Tile Layer Management (Always Light Mode) ---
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
      {/* Map Container */}
      <div ref={mapContainerRef} className="absolute inset-0 z-0" style={{ zIndex: 0 }} />
      
      {/* Dynamic Overlay: Active Community Info - SIMPLIFIED */}
      <div className={`absolute top-6 left-6 z-[1000] transition-all duration-500 ${activeCommunity ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4 pointer-events-none'}`}>
           <div className="bg-white/95 backdrop-blur-md p-5 rounded-xl shadow-xl border border-slate-200 min-w-[240px]">
              
              {/* Community Name */}
              <h3 className="font-bold font-serif text-2xl text-slate-900 leading-tight mb-0.5">{activeCommunity?.name}</h3>
              
              {/* Type */}
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">{activeCommunity?.type}</p>
              
              <div className="h-px w-full bg-slate-100 my-3"></div>

              {/* Stats */}
              <div className="space-y-0.5">
                  <div className="text-slate-900 font-semibold text-base">
                      From {activeCommunity?.minPrice}
                  </div>
                  <div className="text-emerald-600 font-bold text-xs">
                      {activeCommunity?.inventoryCount} Homes Available
                  </div>
              </div>

              <button 
                onClick={() => activeCommunity && onSelectCommunity(activeCommunity)}
                className="w-full mt-4 bg-slate-900 hover:bg-slate-800 text-white py-2.5 rounded-lg text-xs font-bold shadow-md transition-all flex items-center justify-center gap-2 group"
              >
                  Explore Properties
                  <svg className="w-3 h-3 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 8l4 4m0 0l-4 4m4-4H3" /></svg>
              </button>
           </div>
      </div>

      {/* COMPACT Persistent Legend - HIDDEN WHEN ACTIVE */}
      <div className={`absolute bottom-4 left-4 z-[1000] bg-white/95 backdrop-blur shadow-sm rounded-xl border border-slate-200 p-3 transition-all duration-500 ${activeCommunity ? 'translate-y-10 opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'}`}>
        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-2">Legend</p>
        <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-[#3b82f6] border border-white shadow-sm flex items-center justify-center text-[6px] text-white font-bold">8</div>
                <span className="text-[10px] font-bold text-slate-700">Community</span>
            </div>
            
            <div className="h-px bg-slate-100 w-full"></div>
            
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-blue-500 border border-white shadow-sm"></div>
                    <span className="text-[10px] font-medium text-slate-500">School</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-red-500 border border-white shadow-sm"></div>
                    <span className="text-[10px] font-medium text-slate-500">Hospital</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-pink-500 border border-white shadow-sm"></div>
                    <span className="text-[10px] font-medium text-slate-500">Shop</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 border border-white shadow-sm"></div>
                    <span className="text-[10px] font-medium text-slate-500">Park</span>
                </div>
            </div>
        </div>
      </div>

      {/* Reset View Button */}
      {activeCommunity && (
          <button 
            onClick={(e) => {
                e.stopPropagation();
                setActiveCommunity(null);
            }}
            className="absolute top-6 right-6 z-[1000] bg-white text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg shadow-lg font-bold text-[10px] uppercase tracking-wide border border-slate-200 hover:bg-slate-50 transition-all flex items-center gap-1.5"
          >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
              Reset View
          </button>
      )}
    </div>
  );
};
