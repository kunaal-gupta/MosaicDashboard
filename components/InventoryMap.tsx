import React, { useEffect, useMemo, useRef } from 'react';
import { Community } from '../types';
import { getCommunityClusterName } from '../constants';

declare const L: any;
interface InventoryMapProps {
  onSelectCommunity: (community: Community) => void;
  communities: Community[];
}

const MAP_STYLES = `
  .leaflet-pane { z-index: 10; }
  .leaflet-top, .leaflet-bottom { z-index: 50; }
  .custom-map-marker { background: transparent; border: none; }
`;

export const InventoryMap: React.FC<InventoryMapProps> = ({ onSelectCommunity, communities }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]); 
  
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [53.52737772688452, -113.4967814485938],
      zoom: 10,
      zoomControl: false,
      scrollWheelZoom: true,
      attributionControl: true
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    mapInstanceRef.current = map;

    return () => {
        if (mapInstanceRef.current) {
            mapInstanceRef.current.remove();
            mapInstanceRef.current = null;
        }
    };
  }, []);

  const initializeMarkers = (map: any) => {
      markersRef.current.forEach(m => m.remove());
      markersRef.current = [];

        communities.forEach((c: Community) => {
           if (!c.inventoryCount) return;
        const markerHtml = `
          <div class="relative group cursor-pointer">
            <div class="w-10 h-10 rounded-full bg-[#3b82f6] text-white flex items-center justify-center shadow-[0_10px_20px_rgba(37,99,235,0.4)] border-[3px] border-white font-bold text-sm z-20 relative transition-transform duration-200 group-hover:scale-110 group-hover:bg-[#2563eb] group-hover:-translate-y-2">
              ${c.inventoryCount}
            </div>
            <div class="absolute -bottom-3 left-1/2 -translate-x-1/2 w-8 h-2 bg-black/30 blur-md rounded-full transition-all duration-200 group-hover:w-6 group-hover:opacity-70"></div>
            <div class="absolute -top-2 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[8px] border-t-white opacity-0 group-hover:opacity-100 transition-opacity duration-200 transform -translate-y-1"></div>
          </div>
        `;


  
        const icon = L.divIcon({
          className: 'custom-map-marker',
          html: markerHtml,
          iconSize: [48, 48],
          iconAnchor: [24, 48]
        });
  
        const marker = L.marker([c.lat, c.lng], { icon: icon }).addTo(map);
        
        const tooltipContent = `
            <div class="p-3 bg-white/95 backdrop-blur-md rounded-xl shadow-2xl border border-slate-100 min-w-[160px]">
                <h3 class="font-bold text-slate-900 text-sm mb-1 font-serif tracking-tight">${c.name}</h3>
                <div class="flex items-center justify-between gap-3 text-xs border-t border-slate-100 pt-2 mt-1">
                    <span class="font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">${c.inventoryCount} Homes</span>
                    <span class="text-slate-500 font-medium">from ${c.minPrice}</span>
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
  };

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

  useEffect(() => {
  if (!mapInstanceRef.current) return;
  initializeMarkers(mapInstanceRef.current);
}, [communities]);

  const clusteredCommunities = useMemo(() => {
    const grouped = new Map<string, Community[]>();
    communities
      .filter((community) => community.inventoryCount)
      .forEach((community) => {
        const clusterName = getCommunityClusterName(community.id);
        if (!grouped.has(clusterName)) grouped.set(clusterName, []);
        grouped.get(clusterName)!.push(community);
      });

    return Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([clusterName, members]) => ({
        clusterName,
        members: members.sort((a, b) => a.name.localeCompare(b.name))
      }));
  }, [communities]);


  return (
    <div className="relative w-full h-full bg-slate-100 overflow-hidden group rounded-[2rem]">
      <style>{MAP_STYLES}</style>
      <div ref={mapContainerRef} className="absolute inset-0 z-0" style={{ zIndex: 0 }} />

      <div className="absolute top-4 left-4 right-4 z-[1000] max-h-[38%] overflow-y-auto rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-xl backdrop-blur-md dark:border-slate-700/60 dark:bg-slate-900/85">
        <div className="space-y-3">
          {clusteredCommunities.map(({ clusterName, members }) => (
            <div key={clusterName}>
              <h4 className="mb-2 text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-300">
                {clusterName}
              </h4>
              <div className="flex flex-wrap gap-2">
                {members.map((community) => (
                  <button
                    key={community.id}
                    onClick={() => onSelectCommunity(community)}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-400 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {community.name}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      
      <div className="absolute bottom-6 left-6 z-[1000]">
        <div className="bg-white/90 backdrop-blur-md shadow-lg shadow-slate-200/50 rounded-full border border-white/50 px-5 py-3 flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-[#3b82f6] border border-white shadow-sm"></div>
            <span className="text-[10px] font-bold text-slate-700 uppercase tracking-widest">Active Community</span>
        </div>
      </div>
    </div>
  );
};
