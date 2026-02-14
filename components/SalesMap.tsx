import React, { useMemo, useState } from 'react';
import { GoogleMap, InfoWindowF, MarkerF, useJsApiLoader } from '@react-google-maps/api';
import { Community } from '../types';

interface SalesMapProps {
  onSelectCommunity: (community: Community) => void;
  communities: Community[];
}

const defaultCenter = { lat: 53.5, lng: -113.55 };
const mapContainerStyle = { width: '100%', height: '100%' };

export const SalesMap: React.FC<SalesMapProps> = ({ onSelectCommunity, communities }) => {
  const [hoveredCommunityId, setHoveredCommunityId] = useState<string | null>(null);
  const { isLoaded } = useJsApiLoader({
    id: 'google-map-script-sales',
    googleMapsApiKey: (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY || ''
  });

  const soldCommunities = useMemo(
    () => communities.filter((community) => (community.soldCount || 0) > 0),
    [communities]
  );

  if (!isLoaded) {
    return <div className="w-full h-full rounded-[2rem] bg-slate-100 flex items-center justify-center text-slate-500">Loading map…</div>;
  }

  return (
    <div className="relative w-full h-full bg-slate-100 overflow-hidden rounded-[2rem]">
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
        {soldCommunities.map((community) => (
          <MarkerF
            key={community.id}
            position={{ lat: community.lat, lng: community.lng }}
            onClick={() => onSelectCommunity(community)}
            onMouseOver={() => setHoveredCommunityId(community.id)}
            onMouseOut={() => setHoveredCommunityId((current) => (current === community.id ? null : current))}
            label={{
              text: String(community.soldCount || 0),
              color: '#ffffff',
              fontWeight: '700',
              fontSize: '11px'
            }}
            icon={{
              path: window.google.maps.SymbolPath.CIRCLE,
              scale: 14,
              fillColor: '#db2777',
              fillOpacity: 1,
              strokeColor: '#ffffff',
              strokeWeight: 3
            }}
          >
            {hoveredCommunityId === community.id && (
              <InfoWindowF options={{ disableAutoPan: true }} onCloseClick={() => setHoveredCommunityId(null)}>
                <div className="p-2 min-w-[220px]">
                  <h3 className="font-serif font-semibold text-lg">{community.name}</h3>
                  <p className="text-[11px] uppercase tracking-widest text-slate-400 mb-2">Historical Sold Performance</p>
                  <div className="text-lg font-bold">{community.avgSoldPrice}</div>
                  <div className="text-xs text-rose-600 mt-1">{community.soldCount} verified sales</div>
                </div>
              </InfoWindowF>
            )}
          </MarkerF>
        ))}
      </GoogleMap>
    </div>
  );
};
