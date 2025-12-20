
import React, { useEffect, useRef, useState } from 'react';
import { COMMUNITIES } from '../constants';
import { Community } from '../types';

declare const L: any;

interface SalesMapProps {
  onSelectCommunity: (community: Community) => void;
}

const MAP_STYLES = `
  .boundary-glow-sales { filter: drop-shadow(0 0 8px rgba(236, 72, 153, 0.6)); }
  .floating-label-sales { transform: translateY(-8px); }
  .custom-sales-marker { background: transparent; border: none; }
`;

const getMockBoundary = (lat: number, lng: number) => [
    [lat + 0.008, lng - 0.006], [lat + 0.007, lng + 0.002], [lat + 0.004, lng + 0.009],
    [lat - 0.002, lng + 0.011], [lat - 0.006, lng + 0.006], [lat - 0.008, lng - 0.003],
    [lat - 0.005, lng - 0.009], [lat + 0.002, lng - 0.010]
];

export const SalesMap: React.FC<SalesMapProps> = ({ onSelectCommunity }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const landmarkLayerRef = useRef<any>(null);
  const boundaryLayerRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]); 
  const [activeCommunity, setActiveCommunity] = useState<Community | null>(null);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [53.50, -113.55],
      zoom: 10,
      zoomControl: false,
      attributionControl: false,
      zoomAnimation: false
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png').addTo(map);
    
    boundaryLayerRef.current = L.featureGroup().addTo(map);
    landmarkLayerRef.current = L.featureGroup().addTo(map);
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
    landmarkLayerRef.current.clearLayers();
    boundaryLayerRef.current.clearLayers();

    if (activeCommunity) {
      const boundaryPoints = getMockBoundary(activeCommunity.lat, activeCommunity.lng);
      const polygon = L.polygon(boundaryPoints, { color: '#ec4899', weight: 3, opacity: 1, dashArray: '10, 8', fillColor: '#ec4899', fillOpacity: 0.1, className: 'boundary-glow-sales' }).addTo(boundaryLayerRef.current);
      map.fitBounds(polygon.getBounds(), { padding: [50, 50], animate: false });
      
      const labelIcon = L.divIcon({
          className: 'area-label-marker',
          html: `
            <div class="flex flex-col items-center floating-label-sales">
                <div class="px-4 py-2 bg-slate-900/90 text-white font-serif font-bold rounded-full shadow-2xl border border-white/20 text-sm whitespace-nowrap mb-1">
                    ${activeCommunity.name} (Sold)
                </div>
                <div class="w-px h-8 bg-pink-500 opacity-50"></div>
            </div>`,
          iconSize: [200, 80], 
          iconAnchor: [100, 80]
      });
      L.marker([activeCommunity.lat, activeCommunity.lng], { icon: labelIcon, zIndexOffset: 1000 }).addTo(landmarkLayerRef.current);
    } else {
      map.setView([53.50, -113.55], 10, { animate: false });
    }
  }, [activeCommunity]);

  return (
    <div className="relative w-full h-full bg-slate-100 overflow-hidden rounded-[2rem]">
      <style>{MAP_STYLES}</style>
      <div ref={mapContainerRef} className="absolute inset-0 z-0" />
      {activeCommunity && (
           <div className="absolute top-6 left-6 z-[1000]">
               <div className="bg-white/80 backdrop-blur-xl p-6 rounded-2xl shadow-2xl border border-white/50 min-w-[260px]">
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
                  <button onClick={() => onSelectCommunity(activeCommunity)} className="w-full mt-6 bg-slate-900 hover:bg-black text-white py-3 rounded-xl text-xs font-bold uppercase tracking-widest shadow-lg transition-all flex items-center justify-center gap-2 group/btn">
                      Analyze Data <span className="transition-transform group-hover/btn:translate-x-1">→</span>
                  </button>
               </div>
           </div>
      )}
    </div>
  );
};
