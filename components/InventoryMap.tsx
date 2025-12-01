import React, { useEffect, useRef } from 'react';
import { COMMUNITIES } from '../constants';
import { Community } from '../types';

declare const L: any;

interface InventoryMapProps {
  isDarkMode: boolean;
  onSelectCommunity: (community: Community) => void;
}

export const InventoryMap: React.FC<InventoryMapProps> = ({ isDarkMode, onSelectCommunity }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // Initialize Map centered on Edmonton
    const map = L.map(mapContainerRef.current, {
      center: [53.50, -113.55],
      zoom: 10,
      zoomControl: false,
      scrollWheelZoom: false
    });

    L.control.zoom({ position: 'topright' }).addTo(map);
    mapInstanceRef.current = map;

    // Add Markers
    COMMUNITIES.forEach((c: Community) => {
      const markerHtml = `
        <div class="marker-pin h-8 w-8 text-xs font-semibold cursor-pointer">
          ${c.inventoryCount}
        </div>
      `;

      const icon = L.divIcon({
        className: 'custom-map-marker',
        html: markerHtml,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });

      // Tooltip Content (Show on Hover)
      const tooltipContent = `
        <div class="bg-white dark:bg-slate-800 rounded-lg overflow-hidden shadow-xl border border-slate-100 dark:border-slate-700 min-w-[200px]">
          <div class="bg-slate-900 dark:bg-black text-white p-3">
            <h4 class="font-semibold text-sm font-serif">${c.name}</h4>
            <p class="text-xs text-slate-300 font-medium">${c.type}</p>
          </div>
          <div class="p-3 bg-white dark:bg-slate-800">
            <div class="flex justify-between items-center mb-2">
              <span class="text-xs text-slate-500 dark:text-slate-400">Starting From</span>
              <span class="font-semibold text-emerald-600 dark:text-emerald-400">${c.minPrice}</span>
            </div>
            <div class="flex justify-between items-center border-t border-slate-100 dark:border-slate-700 pt-2 mt-1">
              <span class="text-xs text-slate-500 dark:text-slate-400">Available</span>
              <span class="text-xs font-semibold bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full">${c.inventoryCount} Units</span>
            </div>
            <div class="mt-2 text-[10px] text-slate-400 text-center italic">Click to view inventory</div>
          </div>
        </div>
      `;

      const marker = L.marker([c.lat, c.lng], { icon: icon })
        .addTo(map);

      // Bind Tooltip for Hover
      marker.bindTooltip(tooltipContent, {
        direction: 'top',
        offset: [0, -12],
        opacity: 1,
        className: 'leaflet-tooltip-custom' // We can target this class if needed, or rely on inner HTML styles
      });

      // Navigate on Click
      marker.on('click', () => {
        onSelectCommunity(c);
      });
    });

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [onSelectCommunity]); // Added onSelectCommunity as dependency

  // Handle Theme Switching for Tiles
  useEffect(() => {
    if (!mapInstanceRef.current) return;

    if (tileLayerRef.current) {
      tileLayerRef.current.remove();
    }

    const tileUrl = isDarkMode 
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

    tileLayerRef.current = L.tileLayer(tileUrl, {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 20
    }).addTo(mapInstanceRef.current);

  }, [isDarkMode]);

  return (
    <div className="relative w-full h-[500px] lg:h-[600px] bg-slate-100 dark:bg-slate-900 rounded-lg overflow-hidden">
      <div ref={mapContainerRef} className="absolute inset-0 z-0" style={{ zIndex: 0 }} />
      
      {/* Overlay Legend */}
      <div className="absolute bottom-6 left-6 z-[1000] bg-white/95 dark:bg-slate-900/95 backdrop-blur shadow-lg rounded-lg border border-slate-200 dark:border-slate-700 p-3 max-w-xs transition-colors duration-300">
        <h5 className="text-xs font-semibold text-slate-900 dark:text-white mb-2 uppercase tracking-wide">Map Legend</h5>
        <div className="flex items-center gap-3">
          <div className="w-6 h-6 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-800 shadow-sm flex items-center justify-center text-[10px] text-white font-bold">#</div>
          <span className="text-xs text-slate-600 dark:text-slate-300">Available Units</span>
        </div>
      </div>
    </div>
  );
};