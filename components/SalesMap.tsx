import React, { useEffect, useRef } from 'react';
import { COMMUNITIES } from '../constants';
import { Community } from '../types';
import { loadGoogleMaps } from './googleMaps';

interface SalesMapProps { onSelectCommunity: (community: Community) => void; }

export const SalesMap: React.FC<SalesMapProps> = ({ onSelectCommunity }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let markers: any[] = [];
    loadGoogleMaps().then((maps) => {
      if (!mapContainerRef.current) return;
      const map = new maps.Map(mapContainerRef.current, { center: { lat: 53.5, lng: -113.55 }, zoom: 10, mapTypeControl: false, streetViewControl: false, fullscreenControl: false });
      COMMUNITIES.forEach((c: Community) => {
        if (!c.soldCount) return;
        const marker = new maps.Marker({ position: { lat: c.lat, lng: c.lng }, map, label: { text: String(c.soldCount), color: 'white', fontWeight: '700' } });
        marker.addListener('click', () => onSelectCommunity(c));
        markers.push(marker);
      });
    }).catch(console.error);
    return () => { markers.forEach(m => m.setMap(null)); };
  }, [onSelectCommunity]);
  return <div className="relative w-full h-full bg-slate-100 overflow-hidden rounded-[2rem]"><div ref={mapContainerRef} className="absolute inset-0 z-0" /></div>;
};
