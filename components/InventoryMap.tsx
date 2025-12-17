
import React, { useEffect, useRef, useState } from 'react';
import { COMMUNITIES } from '../constants';
import { Community, Landmark } from '../types';

declare const L: any;

interface InventoryMapProps {
  isDarkMode: boolean;
  onSelectCommunity: (community: Community) => void;
}

// Custom Icons for landmarks based on reference style
const getLandmarkIconHtml = (type: string) => {
  let icon = '';
  let colorClass = '';
  
  switch(type) {
    case 'School':
      colorClass = 'bg-[#3b82f6]'; // Blue
      icon = '<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M12 14l9-5-9-5-9 5 9 5z" /><path d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5l4-2.222" /></svg>';
      break;
    case 'Hospital':
      colorClass = 'bg-[#ef4444]'; // Red
      icon = '<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>';
      break;
    case 'Shopping':
      colorClass = 'bg-[#ec4899]'; // Pink
      icon = '<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" /></svg>';
      break;
    case 'Park':
      colorClass = 'bg-[#10b981]'; // Emerald
      icon = '<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 10l7-7m0 0l7 7m-7-7v18" /></svg>';
      break;
    case 'Food':
      colorClass = 'bg-[#f97316]'; // Orange
      icon = '<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" /></svg>';
      break;
    default:
      colorClass = 'bg-gray-500';
      icon = '';
  }

  // Circular Icon similar to reference image
  return `
    <div class="w-8 h-8 rounded-full ${colorClass} flex items-center justify-center shadow-lg border-2 border-white transform transition-all duration-500 hover:scale-110">
      ${icon}
    </div>
  `;
};

export const InventoryMap: React.FC<InventoryMapProps> = ({ isDarkMode, onSelectCommunity }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const landmarkLayerRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]); // Keep track of community markers
  
  // State
  const [activeCommunity, setActiveCommunity] = useState<Community | null>(null);

  // --- Initialize Map ---
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // Custom Map Options for smooth interaction
    const map = L.map(mapContainerRef.current, {
      center: [53.50, -113.55],
      zoom: 10,
      zoomControl: false,
      scrollWheelZoom: false, // Prevent accidental scrolling while browsing
      doubleClickZoom: false,
      attributionControl: false,
      zoomAnimation: true,
      fadeAnimation: true,
      markerZoomAnimation: true
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    
    // Landmark Layer Group
    landmarkLayerRef.current = L.featureGroup().addTo(map);
    mapInstanceRef.current = map;

    // Initialize Markers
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
  }, []); // Run once on mount

  // --- Initialize Markers Function ---
  const initializeMarkers = (map: any) => {
      // Clear existing if any (though this runs once on mount usually)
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
        
        // --- Click Interaction ---
        marker.on('click', (e: any) => {
          L.DomEvent.stopPropagation(e); // Prevent map click from firing
          setActiveCommunity(c);
        });

        markersRef.current.push(marker);
      });
  };

  // --- Handle Active Community State (FlyTo & Landmarks) ---
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Toggle Community Marker visibility/opacity based on selection
    // When a community is selected, we might want to fade others or keep them visible.
    // For now, we keep them all visible but the focus changes.

    if (activeCommunity) {
      // 1. Smooth Fly To Community
      map.flyTo([activeCommunity.lat, activeCommunity.lng], 15, {
        animate: true,
        duration: 1.2, 
        easeLinearity: 0.25
      });

      // 2. Clear Old Landmarks
      landmarkLayerRef.current.clearLayers();

      // 3. Add "Area Label" Marker (The colored label request)
      const labelIcon = L.divIcon({
          className: 'area-label-marker',
          html: `
            <div class="flex flex-col items-center animate-scale-in">
                <div class="px-4 py-1.5 bg-[#3b82f6]/90 backdrop-blur-sm text-white font-serif font-bold rounded-full shadow-lg border border-white text-sm whitespace-nowrap mb-2 transform translate-y-1">
                    ${activeCommunity.name}
                </div>
                <div class="w-1 h-8 bg-gradient-to-b from-[#3b82f6] to-transparent opacity-50"></div>
            </div>
          `,
          iconSize: [150, 60],
          iconAnchor: [75, 55] // Anchor at the bottom of the line
      });
      L.marker([activeCommunity.lat, activeCommunity.lng], { icon: labelIcon, zIndexOffset: 1000 }).addTo(landmarkLayerRef.current);

      // 4. Add Landmark Markers
      if (activeCommunity.landmarks) {
        activeCommunity.landmarks.forEach((l: Landmark, index: number) => {
          const icon = L.divIcon({
            className: 'custom-landmark-marker',
            html: getLandmarkIconHtml(l.type),
            iconSize: [32, 32],
            iconAnchor: [16, 16]
          });

          // Staggered animation effect for markers appearing
          setTimeout(() => {
              if (!landmarkLayerRef.current) return; // Guard against cleanup
              const marker = L.marker([l.lat, l.lng], { icon }).addTo(landmarkLayerRef.current);
              
              // Permanent Tooltip for Landmark
              marker.bindTooltip(`
                <div class="text-center px-1">
                  <div class="font-bold text-[10px] text-slate-800 uppercase tracking-wide leading-tight">${l.name}</div>
                  <div class="text-[9px] text-slate-500 font-medium">${l.distance}</div>
                </div>
              `, { 
                permanent: true, 
                direction: 'top', 
                className: 'bg-white/95 backdrop-blur-sm border border-slate-100 shadow-md rounded-lg px-2 py-1 transform -translate-y-1',
                offset: [0, -18]
              });
          }, index * 100 + 300); // Slight delay after flyTo starts
        });
      }

    } else {
      // Reset View to Overview
      map.flyTo([53.50, -113.55], 10, {
        animate: true,
        duration: 1.2,
        easeLinearity: 0.25
      });
      landmarkLayerRef.current.clearLayers();
    }

  }, [activeCommunity]);

  // --- Tile Layer Management ---
  // ALWAYS USE LIGHT MODE TILES
  useEffect(() => {
    if (!mapInstanceRef.current) return;

    if (tileLayerRef.current) tileLayerRef.current.remove();

    // High quality, professional light tiles (CartoDB Voyager)
    const tileUrl = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

    tileLayerRef.current = L.tileLayer(tileUrl, {
      attribution: '&copy; CARTO',
      subdomains: 'abcd',
      maxZoom: 20
    }).addTo(mapInstanceRef.current);

  }, []); // Empty dependency array ensures it runs once and stays light

  return (
    <div className="relative w-full h-full bg-slate-100 overflow-hidden group rounded-[2rem]">
      {/* Map Container */}
      <div ref={mapContainerRef} className="absolute inset-0 z-0" style={{ zIndex: 0 }} />
      
      {/* Dynamic Overlay: Active Community Info */}
      <div className={`absolute top-6 left-6 z-[1000] transition-all duration-500 ${activeCommunity ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4 pointer-events-none'}`}>
           <div className="bg-white/95 backdrop-blur-md p-6 rounded-2xl shadow-2xl border border-slate-200 max-w-sm">
              <div className="flex justify-between items-start mb-3">
                  <h3 className="font-bold font-serif text-2xl text-slate-900 leading-none">{activeCommunity?.name}</h3>
                  <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wider">{activeCommunity?.type}</span>
              </div>
              <div className="flex items-center gap-3 text-sm text-slate-500 mb-6">
                  <span className="font-medium text-slate-900">From {activeCommunity?.minPrice}</span>
                  <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                  <span>{activeCommunity?.inventoryCount} Homes Available</span>
              </div>
              
              <div className="space-y-3">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Neighborhood Amenities</p>
                  <div className="flex flex-wrap gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-bold border border-blue-100">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span> Schools
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-100">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Parks
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-pink-50 text-pink-700 text-xs font-bold border border-pink-100">
                          <span className="w-1.5 h-1.5 rounded-full bg-pink-500"></span> Shopping
                      </span>
                  </div>
              </div>

              <button 
                onClick={() => activeCommunity && onSelectCommunity(activeCommunity)}
                className="w-full mt-6 bg-[#3b82f6] hover:bg-blue-700 text-white py-3 rounded-xl text-sm font-bold shadow-lg transition-all flex items-center justify-center gap-2 group"
              >
                  Explore Properties
                  <svg className="w-4 h-4 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 8l4 4m0 0l-4 4m4-4H3" /></svg>
              </button>
           </div>
      </div>

      {/* Persistent Legend */}
      <div className={`absolute bottom-6 left-6 z-[1000] bg-white/95 backdrop-blur shadow-lg rounded-xl border border-slate-200 p-4 transition-all duration-500 ${activeCommunity ? 'translate-y-20 opacity-0' : 'translate-y-0 opacity-100'}`}>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Map Legend</p>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-[#3b82f6] border border-white shadow-sm"></div>
            <span className="text-xs font-bold text-slate-700">Community</span>
          </div>
          <div className="flex items-center gap-2">
             <span className="w-3 h-3 rounded-full bg-blue-500 border border-white shadow-sm"></span>
             <span className="text-xs font-medium text-slate-500">School</span>
          </div>
          <div className="flex items-center gap-2">
             <span className="w-3 h-3 rounded-full bg-pink-500 border border-white shadow-sm"></span>
             <span className="text-xs font-medium text-slate-500">Shop</span>
          </div>
        </div>
      </div>

      {/* Manual Reset (Top Right) */}
      {activeCommunity && (
          <button 
            onClick={(e) => {
                e.stopPropagation();
                setActiveCommunity(null);
            }}
            className="absolute top-6 right-6 z-[1000] bg-white text-slate-600 hover:text-slate-900 px-4 py-2 rounded-lg shadow-lg font-bold text-xs uppercase tracking-wide border border-slate-200 hover:bg-slate-50 transition-all flex items-center gap-2"
          >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
              Reset View
          </button>
      )}
    </div>
  );
};
