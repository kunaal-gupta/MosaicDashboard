import React, { useEffect, useRef } from 'react';
import { COMMUNITIES } from '../constants';
import { Community } from '../types';

declare const L: any;

interface SalesMapProps {
  onSelectCommunity: (community: Community) => void;
}

const MAP_STYLES = `
  .custom-sales-marker { background: transparent; border: none; }
`;

export const SalesMap: React.FC<SalesMapProps> = ({ onSelectCommunity }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]); 

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [53.50, -113.55],
      zoom: 10,
      zoomControl: false,
      attributionControl: false
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png').addTo(map);
    
    mapInstanceRef.current = map;

    // Add Initial Markers
    COMMUNITIES.forEach(c => {
        if (c.soldCount === 0) return;
        const iconHtml = `
            <div class="relative group cursor-pointer">
                <div class="w-12 h-12 rounded-full bg-pink-600 text-white flex items-center justify-center shadow-xl border-[3px] border-white font-bold text-sm z-20 relative transition-transform duration-200 group-hover:scale-110 group-hover:-translate-y-2">
                    ${c.soldCount}
                </div>
                <div class="absolute -bottom-3 left-1/2 -translate-x-1/2 w-8 h-2 bg-black/30 blur-md rounded-full transition-all duration-200 group-hover:w-6"></div>
            </div>`;
        const icon = L.divIcon({ className: 'custom-sales-marker', html: iconHtml, iconSize: [48, 48], iconAnchor: [24, 48] });
        const marker = L.marker([c.lat, c.lng], { icon }).addTo(map);
        
  const tooltipContent = `
  <div class="p-4 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-slate-200 min-w-[280px]">
    
    <div class="mb-3">
      <h3 class="font-serif font-semibold text-2xl text-slate-900 leading-tight">
        ${c.name}
      </h3>
      <p class="text-[11px] font-semibold tracking-widest text-slate-400 uppercase mt-0.5">
        Historical Sold Performance
      </p>
    </div>

    <div class="space-y-3">
      <div class="flex items-end gap-2">
        <span class="text-xs font-medium text-slate-400">
          Avg Sold Price
        </span>
        <span class="text-2xl font-bold text-slate-900">
          ${c.avgSoldPrice}
        </span>
      </div>

      <div class="inline-flex items-center gap-2 text-xs font-semibold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-full">
        <span class="w-2 h-2 rounded-full bg-rose-500"></span>
        ${c.soldCount} verified sales
      </div>
    </div>

  </div>
`;


        marker.bindTooltip(tooltipContent, {
            direction: 'top',
            offset: [0, -50],
            className: 'bg-transparent border-0 shadow-none p-0',
            opacity: 1
        });

        marker.on('click', () => {
            onSelectCommunity(c);
        });
        
        markersRef.current.push(marker);
    });

    return () => {
        if (mapInstanceRef.current) {
            mapInstanceRef.current.remove();
            mapInstanceRef.current = null;
        }
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-slate-100 overflow-hidden rounded-[2rem]">
      <style>{MAP_STYLES}</style>
      <div ref={mapContainerRef} className="absolute inset-0 z-0" />
      
      <div className="absolute bottom-6 left-6 z-[1000]">
        <div className="bg-white/90 backdrop-blur-md shadow-lg shadow-slate-200/50 rounded-full border border-white/50 px-5 py-3 flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-pink-600 border border-white shadow-sm"></div>
            <span className="text-[10px] font-bold text-slate-700 uppercase tracking-widest">Market Data Point</span>
        </div>
      </div>
    </div>
  );
};