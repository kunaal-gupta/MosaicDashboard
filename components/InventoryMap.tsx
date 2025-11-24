import React, { useEffect, useRef } from 'react';
import { COMMUNITIES } from '../constants';
import { Community } from '../types';

declare const L: any;

export const InventoryMap: React.FC = () => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // Initialize Map centered on Edmonton
    const map = L.map(mapContainerRef.current, {
      center: [53.50, -113.55], // Centered roughly on Edmonton
      zoom: 10,
      zoomControl: false,
      scrollWheelZoom: false // Prevent scrolling page from zooming map accidentally
    });

    // Add Zoom Control to top right
    L.control.zoom({
      position: 'topright'
    }).addTo(map);

    // Add CartoDB Voyager Tiles (Clean, professional, light gray)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 20
    }).addTo(map);

    // Add Markers
    COMMUNITIES.forEach((c: Community) => {
      const markerHtml = `
        <div class="marker-pin h-8 w-8 text-xs">
          ${c.inventoryCount}
        </div>
      `;

      const icon = L.divIcon({
        className: 'custom-map-marker',
        html: markerHtml,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });

      const popupContent = `
        <div class="bg-white">
          <div class="bg-slate-900 text-white p-3">
            <h4 class="font-bold text-sm">${c.name}</h4>
            <p class="text-xs text-slate-300">${c.type}</p>
          </div>
          <div class="p-3">
            <div class="flex justify-between items-center mb-2">
              <span class="text-xs text-slate-500">Starting From</span>
              <span class="font-bold text-emerald-600">${c.minPrice}</span>
            </div>
            <div class="flex justify-between items-center border-t border-slate-100 pt-2 mt-1">
              <span class="text-xs text-slate-500">Available</span>
              <span class="text-xs font-bold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">${c.inventoryCount} Units</span>
            </div>
            <button class="w-full mt-3 bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 text-xs font-semibold py-2 rounded transition-colors border border-slate-200">
              View Inventory
            </button>
          </div>
        </div>
      `;

      L.marker([c.lat, c.lng], { icon: icon })
        .bindPopup(popupContent, {
          closeButton: false,
          offset: L.point(0, -10)
        })
        .addTo(map);
    });

    mapInstanceRef.current = map;

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  return (
    <div className="relative w-full h-[500px] lg:h-[600px] bg-slate-100">
      <div ref={mapContainerRef} className="absolute inset-0 z-0" style={{ zIndex: 0 }} />
      
      {/* Overlay Legend */}
      <div className="absolute bottom-6 left-6 z-[1000] bg-white/95 backdrop-blur shadow-lg rounded-lg border border-slate-200 p-3 max-w-xs">
        <h5 className="text-xs font-bold text-slate-900 mb-2 uppercase tracking-wide">Map Legend</h5>
        <div className="flex items-center gap-3">
          <div className="w-6 h-6 rounded-full bg-emerald-500 border-2 border-white shadow-sm flex items-center justify-center text-[10px] text-white font-bold">#</div>
          <span className="text-xs text-slate-600">Available Units</span>
        </div>
      </div>
    </div>
  );
};