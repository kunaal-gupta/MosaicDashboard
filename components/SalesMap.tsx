import React, { useEffect, useRef } from 'react';
import { Community } from '../types';

declare const L: any;

interface SalesMapProps {
  onSelectCommunity: (community: Community) => void;
  communities: Community[];
}

const MAP_STYLES = `
  .custom-sales-marker { background: transparent; border: none; }
`;

export const SalesMap: React.FC<SalesMapProps> = ({ onSelectCommunity, communities }) => {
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
    communities.forEach(c => {
        if (c.lat === null || c.lng === null) return;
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
            <div class="p-3 bg-white/95 backdrop-blur-md rounded-xl shadow-2xl border border-slate-100 min-w-[260px]">
                <h3 class="font-bold font-serif text-3xl text-slate-900 leading-tight mb-1">${c.name}</h3>
                <p class="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">Historical Sold Data</p>
                <div class="space-y-1">
                    <div class="flex items-baseline gap-1 text-slate-900">
                        <span class="text-sm font-medium text-slate-400">avg sold</span>
                        <span class="font-bold text-xl">${c.avgSoldPrice}</span>
                    </div>
                    <div class="flex items-center gap-2 text-pink-600 font-bold bg-pink-50 w-fit px-2 py-1 rounded-md">
                        <span class="w-2 h-2 rounded-full bg-pink-500"></span>
                        <span class="text-xs">${c.soldCount} Units Recorded</span>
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

  useEffect(() => {
    if (!mapInstanceRef.current) return;
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];

    communities.forEach((c) => {
        if (c.lat === null || c.lng === null) return;
        if (c.soldCount === 0) return;
        const iconHtml = `
            <div class="relative group cursor-pointer">
                <div class="w-12 h-12 rounded-full bg-pink-600 text-white flex items-center justify-center shadow-xl border-[3px] border-white font-bold text-sm z-20 relative transition-transform duration-200 group-hover:scale-110 group-hover:-translate-y-2">
                    ${c.soldCount}
                </div>
                <div class="absolute -bottom-3 left-1/2 -translate-x-1/2 w-8 h-2 bg-black/30 blur-md rounded-full transition-all duration-200 group-hover:w-6"></div>
            </div>`;
        const icon = L.divIcon({ className: 'custom-sales-marker', html: iconHtml, iconSize: [48, 48], iconAnchor: [24, 48] });
        const marker = L.marker([c.lat, c.lng], { icon }).addTo(mapInstanceRef.current);

        const tooltipContent = `
            <div class="p-3 bg-white/95 backdrop-blur-md rounded-xl shadow-2xl border border-slate-100 min-w-[260px]">
                <h3 class="font-bold font-serif text-3xl text-slate-900 leading-tight mb-1">${c.name}</h3>
                <p class="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">Historical Sold Data</p>
                <div class="space-y-1">
                    <div class="flex items-baseline gap-1 text-slate-900">
                        <span class="text-sm font-medium text-slate-400">avg sold</span>
                        <span class="font-bold text-xl">${c.avgSoldPrice}</span>
                    </div>
                    <div class="flex items-center gap-2 text-pink-600 font-bold bg-pink-50 w-fit px-2 py-1 rounded-md">
                        <span class="w-2 h-2 rounded-full bg-pink-500"></span>
                        <span class="text-xs">${c.soldCount} Units Recorded</span>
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
  }, [communities, onSelectCommunity]);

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
