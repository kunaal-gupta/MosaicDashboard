import React, { useEffect, useRef } from 'react';
import { Community } from '../types';
import { useGoogleMapsApi } from './useGoogleMapsApi';


interface SalesMapProps {
  onSelectCommunity: (community: Community) => void;
  communities: Community[];
}

const MAP_STYLES = `
  .leaflet-pane { z-index: 10; }
  .leaflet-top, .leaflet-bottom { z-index: 50; }
  .custom-sales-marker { background: transparent; border: none; }
  .sales-cluster-marker {
    background: radial-gradient(circle at 35% 25%, #fda4af 0%, #e11d48 50%, #be123c 100%);
    color: #ffffff;
    border-radius: 999px;
    border: 3px solid rgba(255,255,255,0.95);
    box-shadow: 0 12px 28px rgba(225, 29, 72, 0.45);
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 800;
    letter-spacing: 0.01em;
    transform-origin: center;
    transition: transform 0.25s ease;
  }
  .sales-cluster-marker:hover { transform: scale(1.08); }
`;

const getSalesTone = (soldCount: number) => {
  if (soldCount >= 35) {
    return {
      markerBg: 'linear-gradient(145deg,#be123c,#9f1239)',
      badgeBg: '#ffe4e6',
      badgeText: '#9f1239',
      shadow: '0 14px 34px rgba(159,18,57,0.45)',
      size: 56
    };
  }

  if (soldCount >= 18) {
    return {
      markerBg: 'linear-gradient(145deg,#e11d48,#be123c)',
      badgeBg: '#fff1f2',
      badgeText: '#be123c',
      shadow: '0 12px 30px rgba(225,29,72,0.4)',
      size: 50
    };
  }

  return {
    markerBg: 'linear-gradient(145deg,#fb7185,#e11d48)',
    badgeBg: '#fff7ed',
    badgeText: '#be123c',
    shadow: '0 10px 24px rgba(244,63,94,0.35)',
    size: 44
  };
};

export const SalesMap: React.FC<SalesMapProps> = ({
  onSelectCommunity,
  communities
}) => {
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
    const bounds = new window.google.maps.LatLngBounds();

    communities.forEach((community) => {
      if (!community.soldCount) return;
      const lat = Number(community.lat);
      const lng = Number(community.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      const position = { lat, lng };
      const tone = getSalesTone(community.soldCount);
      const markerContent = document.createElement('button');
      markerContent.type = 'button';
      markerContent.className = 'group relative flex items-center justify-center focus:outline-none';
      markerContent.setAttribute('aria-label', `${community.name}, ${community.soldCount} sold properties`);
      markerContent.innerHTML = `
        <div class="sales-cluster-marker" style="width:${tone.size}px;height:${tone.size}px;background:${tone.markerBg};box-shadow:${tone.shadow};">
          <span>${community.soldCount}</span>
        </div>
      `;

      const marker = window.google.maps.marker?.AdvancedMarkerElement
        ? new window.google.maps.marker.AdvancedMarkerElement({
          position,
          map: mapRef.current,
          title: community.name,
          content: markerContent,
        })
        : new window.google.maps.Marker({
          position,
          map: mapRef.current,
          icon: {
            path: window.google.maps.SymbolPath.CIRCLE,
            scale: Math.max(16, tone.size / 3),
            fillColor: '#e11d48',
            fillOpacity: 1,
            strokeColor: '#ffffff',
            strokeWeight: 4,
          },
          label: {
            text: String(community.soldCount),
            color: '#ffffff',
            fontWeight: '800',
            fontSize: '13px',
          },
          title: community.name,
        });

      marker.addListener('click', () => onSelectCommunity(community));
      markersRef.current.push(marker);
      bounds.extend(position);
    });

    if (!bounds.isEmpty()) {
      mapRef.current.fitBounds(bounds, 80);
      window.google.maps.event.addListenerOnce(mapRef.current, 'idle', () => {
        if (mapRef.current?.getZoom() > 14) mapRef.current.setZoom(14);
      });
    }
  }, [communities, onSelectCommunity]);

  return (
    <div className="relative w-full h-full bg-slate-100 overflow-hidden rounded-[2rem]">
      <style>{MAP_STYLES}</style>
      <div ref={mapContainerRef} className="absolute inset-0 z-0" />
      {loadError && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/90 p-6 text-center text-sm font-bold text-slate-600">
          Google Maps could not load. Please check the Maps API key configuration.
        </div>
      )}
      <div className="absolute bottom-6 left-6 z-[1000]">
        <div className="bg-white/90 backdrop-blur-md shadow-lg shadow-slate-200/50 rounded-full border border-white/50 px-5 py-3 flex items-center gap-3">
          <div className="w-5 h-5 rounded-md bg-rose-600 text-white flex items-center justify-center shadow-sm"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-3 h-3"><path d="M12 3.172 4 10.222V21h6v-6h4v6h6V10.222l-8-7.05ZM11 19v-6h2v6h-2Z" /></svg></div>
          <span className="text-[10px] font-bold text-slate-700 uppercase tracking-widest">Sales clusters auto-expand as you zoom in</span>
        </div>
      </div>
    </div>
  );
};
