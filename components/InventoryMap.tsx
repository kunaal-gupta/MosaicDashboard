import React, { useEffect, useRef } from 'react';
import { COMMUNITIES } from '../constants';
import { Community } from '../types';
import { loadGoogleMaps } from './googleMaps';

interface InventoryMapProps { isDarkMode: boolean; onSelectCommunity: (community: Community) => void; }

export const InventoryMap: React.FC<InventoryMapProps> = ({ onSelectCommunity }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let markers: any[] = [];
    let map: any;

    loadGoogleMaps().then((maps) => {
      if (!mapContainerRef.current) return;
      map = new maps.Map(mapContainerRef.current, { center: { lat: 53.5, lng: -113.55 }, zoom: 10, mapTypeControl: false, streetViewControl: false, fullscreenControl: false });

      COMMUNITIES.forEach((c: Community) => {
        const marker = new maps.Marker({ position: { lat: c.lat, lng: c.lng }, map, label: { text: String(c.inventoryCount), color: 'white', fontWeight: '700' } });
        marker.addListener('click', () => onSelectCommunity(c));
        markers.push(marker);
      });
    }).catch(console.error);

    return () => { markers.forEach(m => m.setMap(null)); };
  }, [onSelectCommunity]);

  return <div className="relative w-full h-full bg-slate-100 overflow-hidden group rounded-[2rem]"><div ref={mapContainerRef} className="absolute inset-0 z-0" /></div>;
};
