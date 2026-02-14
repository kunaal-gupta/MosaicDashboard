import React, { useMemo, useState } from 'react';
import { GoogleMap, InfoWindowF, MarkerF, useJsApiLoader } from '@react-google-maps/api';
import { Community } from '../types';

interface InventoryMapProps {
  onSelectCommunity: (community: Community) => void;
  communities: Community[];
}

const defaultCenter = { lat: 53.52737772688452, lng: -113.4967814485938 };
const mapContainerStyle = { width: '100%', height: '100%' };

export const InventoryMap: React.FC<InventoryMapProps> = ({ onSelectCommunity, communities }) => {
  const [hoveredCommunityId, setHoveredCommunityId] = useState<string | null>(null);
  const { isLoaded } = useJsApiLoader({
    id: 'google-map-script-inventory',
    googleMapsApiKey: (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY || ''
  });

  const activeCommunities = useMemo(
    () => communities.filter((community) => (community.inventoryCount || 0) > 0),
    [communities]
  );

  if (!isLoaded) {
    return <div className="w-full h-full rounded-[2rem] bg-slate-100 flex items-center justify-center text-slate-500">Loading map…</div>;
  }

  return (
    <div className="relative w-full h-full bg-slate-100 overflow-hidden group rounded-[2rem]">
      <GoogleMap
        mapContainerStyle={mapContainerStyle}
        center={defaultCenter}
        zoom={10}
        options={{
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          gestureHandling: 'greedy'
        }}
      >
        {activeCommunities.map((community) => (
          <MarkerF
            key={community.id}
            position={{ lat: community.lat, lng: community.lng }}
            onClick={() => onSelectCommunity(community)}
            onMouseOver={() => setHoveredCommunityId(community.id)}
            onMouseOut={() => setHoveredCommunityId((current) => (current === community.id ? null : current))}
            label={{
              text: String(community.inventoryCount || 0),
              color: '#ffffff',
              fontWeight: '700',
              fontSize: '11px'
            }}
            icon={{
              path: window.google.maps.SymbolPath.CIRCLE,
              scale: 14,
              fillColor: '#2563eb',
              fillOpacity: 1,
              strokeColor: '#ffffff',
              strokeWeight: 3
            }}
          >
            {hoveredCommunityId === community.id && (
              <InfoWindowF options={{ disableAutoPan: true }} onCloseClick={() => setHoveredCommunityId(null)}>
                <div className="p-2 min-w-[170px]">
                  <h3 className="font-bold text-slate-900 text-sm mb-1 font-serif tracking-tight">{community.name}</h3>
                  <div className="flex items-center justify-between gap-3 text-xs border-t border-slate-100 pt-2 mt-1">
                    <span className="font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">{community.inventoryCount} Homes</span>
                    <span className="text-slate-500 font-medium">from {community.minPrice}</span>
                  </div>
                </div>
              </InfoWindowF>
            )}
          </MarkerF>
        ))}
      </GoogleMap>

      <div className="absolute bottom-6 left-6 z-[1000]">
        <div className="bg-white/90 backdrop-blur-md shadow-lg shadow-slate-200/50 rounded-full border border-white/50 px-5 py-3 flex items-center gap-3">
          <div className="w-5 h-5 rounded-md bg-[#2563eb] text-white flex items-center justify-center shadow-sm"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-3 h-3"><path d="M12 3.172 4 10.222V21h6v-6h4v6h6V10.222l-8-7.05ZM11 19v-6h2v6h-2Z" /></svg></div>
          <span className="text-[10px] font-bold text-slate-700 uppercase tracking-widest">Active Community</span>
        </div>
      </div>
    </div>
  );
};
