import React, {useEffect, useRef} from 'react';
import { Community } from '../types';
import { useGoogleMapsApi } from './useGoogleMapsApi';

interface InventoryMapProps {
  onSelectCommunity: (community: Community) => void;
  communities: Community[];
}

declare global {
  interface Window {
    google?: any;
  }
}

const MARKER_COLORS = {
  high: '#1d4ed8',
  medium: '#2563eb',
  low: '#0284c7'
};

const getMarkerColor = (inventoryCount: number) => {
  if (inventoryCount >= 30) return MARKER_COLORS.high;
  if (inventoryCount >= 15) return MARKER_COLORS.medium;
  return MARKER_COLORS.low;
};

const createAdvancedMarkerContent = (community: Community) => {
  const markerRoot = document.createElement('button');
  markerRoot.type = 'button';
  markerRoot.className = 'group relative flex items-center justify-center focus:outline-none';
  markerRoot.setAttribute('aria-label', `${community.name}, ${community.inventoryCount} homes available`);

  const pinColor = getMarkerColor(community.inventoryCount);

  markerRoot.innerHTML = `
    <div class="relative flex flex-col items-center -translate-y-1 transition-transform duration-200 group-hover:-translate-y-2">
      <div class="relative w-12 h-12 rounded-full border-4 border-white shadow-[0_10px_26px_rgba(15,23,42,0.35)] flex items-center justify-center"
           style="background:${pinColor};">
        <span class="text-white text-sm font-extrabold">${community.inventoryCount}</span>
      </div>
      <div class="-mt-1 w-4 h-4 rotate-45"
           style="background:${pinColor}; border-right:3px solid white; border-bottom:3px solid white;">
      </div>
    </div>
  `;

  return markerRoot;
};

export const InventoryMap: React.FC<InventoryMapProps> = ({ onSelectCommunity, communities }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const infoWindowRef = useRef<any>(null);
  const { isLoaded, loadError } = useGoogleMapsApi();

  useEffect(() => {
    if (!isLoaded || !mapContainerRef.current || mapRef.current) return;

    let cancelled = false;
    let retryTimer: number | undefined;

    const initializeGoogleMap = () => {
      if (cancelled) return;
      if (!window.google?.maps?.Map) {
        retryTimer = window.setTimeout(initializeGoogleMap, 200);
        return;
      }

      const map = new window.google.maps.Map(mapContainerRef.current, {
        center: { lat: 53.52737772688452, lng: -113.4967814485938 },
        zoom: 10,
        clickableIcons: false,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
        gestureHandling: 'greedy',
        minZoom: 8,
        maxZoom: 19,
        mapId: import.meta.env.VITE_GOOGLE_MAP_ID || undefined
      });

      infoWindowRef.current = new window.google.maps.InfoWindow();
      mapRef.current = map;
    };

    initializeGoogleMap();

    return () => {
      cancelled = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      markersRef.current.forEach((marker) => {
        if (typeof marker.setMap === 'function') marker.setMap(null);
        else marker.map = null;
      });
      markersRef.current = [];
      mapRef.current = null;
      infoWindowRef.current = null;
    };
  }, [isLoaded]);

  useEffect(() => {
    if (!mapRef.current || !window.google?.maps) return;

    markersRef.current.forEach((marker) => {
      if (typeof marker.setMap === 'function') marker.setMap(null);
      else marker.map = null;
    });
    markersRef.current = [];

    const map = mapRef.current;
    const bounds = new window.google.maps.LatLngBounds();

    communities.forEach((community: Community) => {
      if (!community.inventoryCount) return;

      const lat = Number(community.lat);
      const lng = Number(community.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      const position = { lat, lng };
      const markerContent = createAdvancedMarkerContent(community);
      const marker = window.google.maps.marker?.AdvancedMarkerElement
        ? new window.google.maps.marker.AdvancedMarkerElement({
          map,
          position,
          title: community.name,
          content: markerContent,
        })
        : new window.google.maps.Marker({
          map,
          position,
          title: community.name,
          icon: {
            path: window.google.maps.SymbolPath.CIRCLE,
            scale: 18,
            fillColor: getMarkerColor(community.inventoryCount),
            fillOpacity: 1,
            strokeColor: '#ffffff',
            strokeWeight: 4,
          },
          label: {
            text: String(community.inventoryCount),
            color: '#ffffff',
            fontSize: '13px',
            fontWeight: '800',
          },
        });

      const infoWindowHtml = `
        <div style="min-width:200px;padding:6px 4px 2px 4px;font-family:'Plus Jakarta Sans',sans-serif;">
          <h3 style="margin:0 0 6px 0;color:#0f172a;font-size:14px;font-weight:800;">${community.name}</h3>
          <div style="display:flex;justify-content:space-between;gap:12px;font-size:12px;">
            <span style="display:inline-flex;align-items:center;background:#ecfeff;color:#155e75;padding:3px 8px;border-radius:9999px;font-weight:700;">${community.inventoryCount} Homes</span>
            <span style="color:#334155;font-weight:600;">From ${community.minPrice}</span>
          </div>
        </div>
      `;

      marker.addListener('click', () => {
        if (infoWindowRef.current) {
          infoWindowRef.current.setContent(infoWindowHtml);
          infoWindowRef.current.open({ map, anchor: marker, shouldFocus: false });
        }
        onSelectCommunity(community);
      });

      markersRef.current.push(marker);
      bounds.extend(position);
    });

    if (!bounds.isEmpty()) {
      map.fitBounds(bounds, 80);
      window.google.maps.event.addListenerOnce(map, 'idle', () => {
        if (map.getZoom() > 14) map.setZoom(14);
      });
    }
  }, [communities, onSelectCommunity]);


  return (
    <div className="relative w-full h-full bg-slate-100 overflow-hidden group rounded-[2rem]">
      <div ref={mapContainerRef} className="absolute inset-0 z-0" style={{ zIndex: 0 }} />
      {loadError && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/90 p-6 text-center text-sm font-bold text-slate-600">
          Google Maps could not load. Please check the Maps API key configuration.
        </div>
      )}

      <div className="absolute bottom-6 left-6 z-[1000]">
        <div className="bg-white/90 backdrop-blur-md shadow-lg shadow-slate-200/50 rounded-full border border-white/50 px-5 py-3 flex items-center gap-3">
          <div className="w-5 h-5 rounded-md bg-[#2563eb] text-white flex items-center justify-center shadow-sm"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-3 h-3"><path d="M12 3.172 4 10.222V21h6v-6h4v6h6V10.222l-8-7.05ZM11 19v-6h2v6h-2Z" /></svg></div>
          <span className="text-[10px] font-bold text-slate-700 uppercase tracking-widest">Google Maps inventory pins auto-fit to visible communities</span>
        </div>
      </div>
    </div>
  );
};
