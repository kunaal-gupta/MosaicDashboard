import React, { useEffect, useRef } from 'react';
import { Community } from '../types';

declare const L: any;

interface InventoryMapProps {
  onSelectCommunity: (community: Community) => void;
  communities: Community[];
}

const MAP_STYLES = `
  .leaflet-pane { z-index: 10; }
  .leaflet-top, .leaflet-bottom { z-index: 50; }
  .custom-map-marker { background: transparent; border: none; }
  .inventory-cluster-marker {
    background: radial-gradient(circle at 35% 25%, #93c5fd 0%, #2563eb 50%, #1d4ed8 100%);
    color: #ffffff;
    border-radius: 999px;
    border: 3px solid rgba(255,255,255,0.95);
    box-shadow: 0 12px 28px rgba(37, 99, 235, 0.45);
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 800;
    letter-spacing: 0.01em;
    transform-origin: center;
    transition: transform 0.25s ease;
  }
  .inventory-cluster-marker:hover { transform: scale(1.08); }
`;

const getInventoryTone = (inventoryCount: number) => {
  if (inventoryCount >= 30) {
    return {
      markerBg: 'linear-gradient(145deg,#1d4ed8,#1e40af)',
      badgeBg: '#dbeafe',
      badgeText: '#1e3a8a',
      shadow: '0 14px 34px rgba(30,64,175,0.45)',
      size: 56
    };
  }

  if (inventoryCount >= 15) {
    return {
      markerBg: 'linear-gradient(145deg,#2563eb,#1d4ed8)',
      badgeBg: '#eff6ff',
      badgeText: '#1d4ed8',
      shadow: '0 12px 30px rgba(37,99,235,0.4)',
      size: 50
    };
  }

  return {
    markerBg: 'linear-gradient(145deg,#38bdf8,#0284c7)',
    badgeBg: '#f0f9ff',
    badgeText: '#075985',
    shadow: '0 10px 24px rgba(2,132,199,0.35)',
    size: 44
  };
};

export const InventoryMap: React.FC<InventoryMapProps> = ({ onSelectCommunity, communities }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const markerClusterRef = useRef<any>(null);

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
    if (markerClusterRef.current) {
      markerClusterRef.current.clearLayers();
      markerClusterRef.current.remove();
    }

    const markerCluster = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 60,
      spiderfyOnMaxZoom: true,
      animate: true,
      animateAddingMarkers: true,
      iconCreateFunction: (cluster: any) => {
        const count = cluster.getChildCount();
        const size = count > 100 ? 60 : count > 35 ? 54 : 48;

        return L.divIcon({
          html: `<div class="inventory-cluster-marker" style="width:${size}px;height:${size}px;font-size:${count > 99 ? 14 : 15}px;">${count}</div>`,
          className: 'custom-map-marker',
          iconSize: [size, size]
        });
      }
    });

    communities.forEach((community: Community) => {
      if (!community.inventoryCount) return;

      const tone = getInventoryTone(community.inventoryCount);

      const markerHtml = `
        <div class="relative group cursor-pointer" style="width:${tone.size}px;height:${tone.size}px;">
          <div class="relative rounded-[18px] text-white flex items-center justify-center border-[3px] border-white transition-transform duration-200 group-hover:scale-110 group-hover:-translate-y-1" style="width:${tone.size}px;height:${tone.size}px;background:${tone.markerBg};box-shadow:${tone.shadow};">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="w-6 h-6">
              <path d="M12 3.172 4 10.222V21h6v-6h4v6h6V10.222l-8-7.05ZM11 19v-6h2v6h-2Z" />
            </svg>
            <span class="absolute -right-2 -top-2 min-w-[22px] h-6 px-1 rounded-full text-[10px] font-black leading-6 text-center border" style="background:${tone.badgeBg};color:${tone.badgeText};border-color:rgba(191,219,254,0.9);">${community.inventoryCount}</span>
          </div>
        </div>
      `;

      const icon = L.divIcon({
        className: 'custom-map-marker',
        html: markerHtml,
        iconSize: [tone.size, tone.size],
        iconAnchor: [tone.size / 2, tone.size]
      });

      const marker = L.marker([community.lat, community.lng], { icon });

      const tooltipContent = `
        <div class="p-3 bg-white/95 backdrop-blur-md rounded-xl shadow-2xl border border-slate-100 min-w-[170px]">
          <h3 class="font-bold text-slate-900 text-sm mb-1 font-serif tracking-tight">${community.name}</h3>
          <div class="flex items-center justify-between gap-3 text-xs border-t border-slate-100 pt-2 mt-1">
            <span class="font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">${community.inventoryCount} Homes</span>
            <span class="text-slate-500 font-medium">from ${community.minPrice}</span>
          </div>
        </div>
      `;

      marker.bindTooltip(tooltipContent, {
        direction: 'top',
        offset: [0, -50],
        className: 'bg-transparent border-0 shadow-none p-0',
        opacity: 1
      });

      marker.on('click', () => onSelectCommunity(community));
      markerCluster.addLayer(marker);
    });

    markerClusterRef.current = markerCluster;
    map.addLayer(markerCluster);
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

  return (
    <div className="relative w-full h-full bg-slate-100 overflow-hidden group rounded-[2rem]">
      <style>{MAP_STYLES}</style>
      <div ref={mapContainerRef} className="absolute inset-0 z-0" style={{ zIndex: 0 }} />

      <div className="absolute bottom-6 left-6 z-[1000]">
        <div className="bg-white/90 backdrop-blur-md shadow-lg shadow-slate-200/50 rounded-full border border-white/50 px-5 py-3 flex items-center gap-3">
          <div className="w-5 h-5 rounded-md bg-[#2563eb] text-white flex items-center justify-center shadow-sm"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-3 h-3"><path d="M12 3.172 4 10.222V21h6v-6h4v6h6V10.222l-8-7.05ZM11 19v-6h2v6h-2Z" /></svg></div>
          <span className="text-[10px] font-bold text-slate-700 uppercase tracking-widest">Inventory clusters auto-expand as you zoom in</span>
        </div>
      </div>
    </div>
  );
};
