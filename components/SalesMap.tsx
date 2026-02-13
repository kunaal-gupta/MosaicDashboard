import React, { useEffect, useRef } from 'react';
import { Community } from '../types';

declare const L: any;

interface SalesMapProps {
  onSelectCommunity: (community: Community) => void;
  communities: Community[];
}

const MAP_STYLES = `
  .leaflet-pane { z-index: 10; }
  .leaflet-top, .leaflet-bottom { z-index: 50; }
  .custom-sales-marker { background: transparent; border: none; }
`;

export const SalesMap: React.FC<SalesMapProps> = ({
  onSelectCommunity,
  communities
}) => {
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

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapInstanceRef.current) return;

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];

    communities.forEach((community) => {
      if (!community.soldCount) return;

      const icon = L.divIcon({
        className: 'custom-sales-marker',
        html: `
          <div class="relative group cursor-pointer">
            <div class="w-12 h-12 rounded-full bg-pink-600 text-white flex items-center justify-center shadow-xl border-[3px] border-white font-bold text-sm">
              ${community.soldCount}
            </div>
          </div>
        `,
        iconSize: [48, 48],
        iconAnchor: [24, 48]
      });

      const marker = L.marker([community.lat, community.lng], { icon }).addTo(mapInstanceRef.current);

      marker.bindTooltip(
        `
        <div class="p-4 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border min-w-[260px]">
          <h3 class="font-serif font-semibold text-2xl">${community.name}</h3>
          <p class="text-[11px] uppercase tracking-widest text-slate-400 mb-2">
            Historical Sold Performance
          </p>
          <div class="text-2xl font-bold">${community.avgSoldPrice}</div>
          <div class="text-xs text-rose-600 mt-1">
            ${community.soldCount} verified sales
          </div>
        </div>
        `,
        {
          direction: 'top',
          offset: [0, -50],
          className: 'bg-transparent border-0 shadow-none p-0',
          opacity: 1
        }
      );

      marker.on('click', () => onSelectCommunity(community));
      markersRef.current.push(marker);
    });
  }, [communities]);

  return (
    <div className="relative w-full h-full bg-slate-100 overflow-hidden rounded-[2rem]">
      <style>{MAP_STYLES}</style>
      <div ref={mapContainerRef} className="absolute inset-0 z-0" />
    </div>
  );
};
