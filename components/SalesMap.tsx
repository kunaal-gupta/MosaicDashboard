
import React, { useEffect, useRef, useState } from 'react';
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
  const [activeCommunity, setActiveCommunity] = useState<Community | null>(null);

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

    COMMUNITIES.forEach(c => {
        if (c.soldCount === 0) return;
        const iconHtml = `
            <div class="relative group cursor-pointer">
                <div class="w-12 h-12 rounded-full bg-pink-600 text-white flex items-center justify-center shadow-xl border-[3px] border-white font-bold text-sm z-20 relative transition-transform duration-200 group-hover:scale-110 group-hover:-translate-y-2">
                    ${c.soldCount}
                </div>
                <div class="absolute -bottom-3 left-1/2 -translate-x-1/2 w-8 h-2 bg-black/30 blur-md rounded-full transition-all duration-200"></div>
            </div>`;
        const icon = L.divIcon({ className: 'custom-sales-marker', html: iconHtml, iconSize: [48, 48], iconAnchor: [24, 48] });
        const marker = L.marker([c.lat, c.lng], { icon }).addTo(map);
        marker.on('click', (e: any) => { L.DomEvent.stopPropagation(e); setActiveCommunity(c); });
        markersRef.current.push(marker);
    });

    map.on('click', () => setActiveCommunity(null));

    return () => {
        if (mapInstanceRef.current) {
            mapInstanceRef.current.remove();
            mapInstanceRef.current = null;
        }
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (activeCommunity) {
      map.setView([activeCommunity.lat, activeCommunity.lng], 12, { animate: true });
    } else {
      map.setView([53.50, -113.55], 10, { animate: true });
    }
  }, [activeCommunity]);

  return (
    <div className="relative w-full h-full bg-slate-100 overflow-hidden rounded-[2rem]">
      <style>{MAP_STYLES}</style>
      <div ref={mapContainerRef} className="absolute inset-0 z-0" />
      {activeCommunity && (
           <div className="absolute top-6 left-6 z-[1000] animate-slide-up">
               <div className="bg-white/90 backdrop-blur-xl p-6 rounded-2xl shadow-2xl border border-white/50 min-w-[280px]">
                  <h3 className="font-bold font-serif text-3xl text-slate-900 leading-tight mb-1">{activeCommunity.name}</h3>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">Historical Sold Data</p>
                  <div className="space-y-1">
                      <div className="flex items-baseline gap-1 text-slate-900">
                          <span className="text-sm font-medium text-slate-400">avg sold</span>
                          <span className="font-bold text-xl">{activeCommunity.avgSoldPrice}</span>
                      </div>
                      <div className="flex items-center gap-2 text-pink-600 font-bold bg-pink-50 w-fit px-2 py-1 rounded-md">
                          <span className="w-2 h-2 rounded-full bg-pink-500"></span>
                          <span className="text-xs">{activeCommunity.soldCount} Units Recorded</span>
                      </div>
                  </div>
                  <button onClick={() => onSelectCommunity(activeCommunity)} className="w-full mt-6 bg-slate-900 hover:bg-black text-white py-3 rounded-xl text-xs font-bold uppercase tracking-widest shadow-lg transition-all flex items-center justify-center gap-2 group/btn active:scale-[0.98]">
                      Analyze Cluster <span className="transition-transform group-hover/btn:translate-x-1">→</span>
                  </button>
               </div>
           </div>
      )}
    </div>
  );
};
