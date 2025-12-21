
import React, { useEffect, useRef, useState } from 'react';
import { COMMUNITIES } from '../constants';
import { Community } from '../types';

declare const L: any;

const MAP_STYLES = `
  .custom-map-marker { background: transparent; border: none; }
  .leaflet-pane { z-index: 10; }
  .leaflet-top, .leaflet-bottom { z-index: 50; }
`;

export const InventoryMap: React.FC<{ isDarkMode: boolean; onSelectCommunity: (c: Community) => void }> = ({ isDarkMode, onSelectCommunity }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]); 
  const [activeCommunity, setActiveCommunity] = useState<Community | null>(null);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;
    const map = L.map(mapContainerRef.current, { center: [53.50, -113.55], zoom: 10, zoomControl: false, scrollWheelZoom: false, attributionControl: false });
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    mapInstanceRef.current = map;
    initializeMarkers(map);
    map.on('click', () => setActiveCommunity(null));
    return () => { if (mapInstanceRef.current) { mapInstanceRef.current.remove(); mapInstanceRef.current = null; } };
  }, []);

  const initializeMarkers = (map: any) => {
      markersRef.current.forEach(m => m.remove());
      markersRef.current = [];
      COMMUNITIES.forEach((c: Community) => {
        const markerHtml = `
          <div class="relative group cursor-pointer">
            <div class="w-12 h-12 rounded-full bg-[#3b82f6] text-white flex items-center justify-center shadow-[0_10px_20px_rgba(37,99,235,0.4)] border-[3px] border-white font-bold text-sm z-20 relative transition-transform duration-200 group-hover:scale-110 group-hover:bg-[#2563eb]">
              ${c.inventoryCount}
            </div>
            <div class="absolute -bottom-3 left-1/2 -translate-x-1/2 w-8 h-2 bg-black/30 blur-md rounded-full"></div>
          </div>`;
        const icon = L.divIcon({ className: 'custom-map-marker', html: markerHtml, iconSize: [48, 48], iconAnchor: [24, 48] });
        const marker = L.marker([c.lat, c.lng], { icon: icon }).addTo(map);
        marker.on('click', (e: any) => { L.DomEvent.stopPropagation(e); setActiveCommunity(c); });
        markersRef.current.push(marker);
      });
  };

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (activeCommunity) {
      map.setView([activeCommunity.lat, activeCommunity.lng], 12, { animate: true });
    } else {
      map.setView([53.50, -113.55], 10, { animate: true });
    }
  }, [activeCommunity]);

  useEffect(() => {
    if (!mapInstanceRef.current) return;
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { attribution: '&copy; CARTO', subdomains: 'abcd', maxZoom: 20 }).addTo(mapInstanceRef.current);
  }, []);

  return (
    <div className="relative w-full h-full bg-slate-100 overflow-hidden rounded-[2rem]">
      <style>{MAP_STYLES}</style>
      <div ref={mapContainerRef} className="absolute inset-0 z-0" />
      {activeCommunity && (
           <div className="absolute top-6 left-6 z-[1000] animate-slide-up">
               <div className="bg-white/90 backdrop-blur-xl p-6 rounded-2xl shadow-2xl border border-white/50 min-w-[280px]">
                  <h3 className="font-bold font-serif text-3xl text-slate-900 mb-1">{activeCommunity.name}</h3>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">{activeCommunity.type}</p>
                  <div className="space-y-1">
                      <div className="flex items-baseline gap-1 text-slate-900"><span className="text-sm font-medium text-slate-400">from</span><span className="font-bold text-xl">{activeCommunity.minPrice}</span></div>
                      <div className="flex items-center gap-2 text-emerald-600 font-bold bg-emerald-50 w-fit px-2 py-1 rounded-md"><span className="w-2 h-2 rounded-full bg-emerald-500"></span><span className="text-xs">{activeCommunity.inventoryCount} Homes Available</span></div>
                  </div>
                  <button onClick={() => onSelectCommunity(activeCommunity)} className="w-full mt-6 bg-slate-900 hover:bg-black text-white py-3 rounded-xl text-xs font-bold uppercase tracking-widest shadow-lg flex items-center justify-center gap-2 transition-all active:scale-[0.98]">View Community →</button>
               </div>
           </div>
      )}
    </div>
  );
};
