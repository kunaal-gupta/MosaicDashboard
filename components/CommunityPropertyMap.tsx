import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GoogleMap, InfoWindow, Marker, Polygon, useLoadScript } from '@react-google-maps/api';
import { Community, InventoryItem, SalesItem } from '../types';

const GOOGLE_LIBRARIES: ('marker')[] = ['marker'];
const DEFAULT_CENTER = { lat: 53.52737772688452, lng: -113.4967814485938 };

type PropertyMapMode = 'inventory' | 'analytics';
type PropertyMapItem = InventoryItem | SalesItem;

type GeocodedMapItem = PropertyMapItem & {
  lat: number;
  lng: number;
};

type BoundaryPath = google.maps.LatLngLiteral[];

interface CommunityPropertyMapProps {
  community: Community;
  items: PropertyMapItem[];
  mode: PropertyMapMode;
  onPropertyLink?: (propertyId: string) => void;
}

const formatCurrency = (value: number | null | undefined) => (typeof value === 'number' ? `$${value.toLocaleString('en-CA')}` : '—');

const getPrice = (item: PropertyMapItem, mode: PropertyMapMode) => (
  mode === 'analytics' ? (item as SalesItem).soldPrice : (item as InventoryItem).listPrice
);

const getMapPinColor = (mode: PropertyMapMode) => (mode === 'analytics' ? '#db2777' : '#059669');

const getGeoJsonPathArea = (path: BoundaryPath) => {
  if (path.length < 3) return 0;
  return Math.abs(path.reduce((sum, point, index) => {
    const nextPoint = path[(index + 1) % path.length];
    return sum + point.lng * nextPoint.lat - nextPoint.lng * point.lat;
  }, 0));
};

const coordinatesToPath = (coordinates: number[][]): BoundaryPath => coordinates
  .map(([lng, lat]) => ({ lat: Number(lat), lng: Number(lng) }))
  .filter((point) => Number.isFinite(point.lat) && Number.isFinite(point.lng));

const extractBoundaryPath = (geoJson: any): BoundaryPath => {
  if (!geoJson) return [];

  if (geoJson.type === 'Polygon') {
    return coordinatesToPath(geoJson.coordinates?.[0] ?? []);
  }

  if (geoJson.type === 'MultiPolygon') {
    const rings = (geoJson.coordinates ?? [])
      .map((polygon: number[][][]) => coordinatesToPath(polygon?.[0] ?? []))
      .filter((path: BoundaryPath) => path.length >= 3);

    return rings.sort((a: BoundaryPath, b: BoundaryPath) => getGeoJsonPathArea(b) - getGeoJsonPathArea(a))[0] ?? [];
  }

  return [];
};

export const CommunityPropertyMap: React.FC<CommunityPropertyMapProps> = ({ community, items, mode, onPropertyLink }) => {
  const mapRef = useRef<google.maps.Map | null>(null);
  const boundsSyncFrameRef = useRef<number | null>(null);
  const [mapBounds, setMapBounds] = useState<google.maps.LatLngBoundsLiteral | null>(null);
  const [geocodedItems, setGeocodedItems] = useState<GeocodedMapItem[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [communityBoundary, setCommunityBoundary] = useState<BoundaryPath>([]);
  const [isBoundaryLoading, setIsBoundaryLoading] = useState(false);
  const pinColor = getMapPinColor(mode);

  const { isLoaded, loadError } = useLoadScript({
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY,
    libraries: GOOGLE_LIBRARIES,
  });

  useEffect(() => {
    if (!isLoaded || items.length === 0) {
      setGeocodedItems([]);
      return;
    }

    const geocoder = new google.maps.Geocoder();
    let cancelled = false;

    const runGeocoding = async () => {
      setIsGeocoding(true);
      const results: GeocodedMapItem[] = [];

      for (const item of items) {
        const address = [item.address, community.name, 'AB', 'Canada'].filter(Boolean).join(', ');
        const cacheKey = `community-map-geo:${address}`;
        const cached = localStorage.getItem(cacheKey);

        if (cached) {
          const coords = JSON.parse(cached);
          results.push({ ...item, lat: coords.lat, lng: coords.lng });
          continue;
        }

        try {
          const response = await geocoder.geocode({ address });
          const location = response.results[0]?.geometry.location;
          if (!location) continue;

          const coords = { lat: location.lat(), lng: location.lng() };
          localStorage.setItem(cacheKey, JSON.stringify(coords));
          results.push({ ...item, ...coords });
        } catch (error) {
          console.warn('Community map geocode failed:', address, error);
        }
      }

      if (!cancelled) {
        setGeocodedItems(results);
        setIsGeocoding(false);
      }
    };

    runGeocoding();

    return () => {
      cancelled = true;
    };
  }, [community.name, isLoaded, items]);

  const visibleItems = useMemo(() => {
    if (!mapBounds) return geocodedItems;
    return geocodedItems.filter((item) => item.lat <= mapBounds.north && item.lat >= mapBounds.south && item.lng <= mapBounds.east && item.lng >= mapBounds.west);
  }, [geocodedItems, mapBounds]);

  useEffect(() => {
    let cancelled = false;
    const cacheKey = `community-map-boundary:${community.name.toLowerCase()}`;

    const loadBoundary = async () => {
      setCommunityBoundary([]);

      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const cachedBoundary = JSON.parse(cached) as BoundaryPath;
        if (cachedBoundary.length >= 3) setCommunityBoundary(cachedBoundary);
        return;
      }

      setIsBoundaryLoading(true);
      try {
        const query = encodeURIComponent(`${community.name}, Alberta, Canada`);
        const response = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&polygon_geojson=1&limit=5&q=${query}`);
        if (!response.ok) throw new Error(`Boundary search failed with status ${response.status}`);

        const results = await response.json();
        const boundary = (Array.isArray(results) ? results : [])
          .map((result) => extractBoundaryPath(result.geojson))
          .filter((path) => path.length >= 3)
          .sort((a, b) => getGeoJsonPathArea(b) - getGeoJsonPathArea(a))[0] ?? [];

        if (!cancelled && boundary.length >= 3) {
          localStorage.setItem(cacheKey, JSON.stringify(boundary));
          setCommunityBoundary(boundary);
        }
      } catch (error) {
        console.warn('Community boundary lookup failed:', community.name, error);
      } finally {
        if (!cancelled) setIsBoundaryLoading(false);
      }
    };

    loadBoundary();

    return () => {
      cancelled = true;
    };
  }, [community.name]);

  const selectedItem = useMemo(() => geocodedItems.find((item) => item.id === selectedItemId) ?? null, [geocodedItems, selectedItemId]);

  const syncVisibleMapBounds = () => {
    if (boundsSyncFrameRef.current) window.cancelAnimationFrame(boundsSyncFrameRef.current);
    boundsSyncFrameRef.current = window.requestAnimationFrame(() => {
      const bounds = mapRef.current?.getBounds();
      if (bounds) setMapBounds(bounds.toJSON());
    });
  };

  useEffect(() => () => {
    if (boundsSyncFrameRef.current) window.cancelAnimationFrame(boundsSyncFrameRef.current);
  }, []);

  useEffect(() => {
    if (!mapRef.current || !window.google?.maps || (geocodedItems.length === 0 && communityBoundary.length === 0)) return;
    const bounds = new google.maps.LatLngBounds();
    communityBoundary.forEach((point) => bounds.extend(point));
    geocodedItems.forEach((item) => bounds.extend({ lat: item.lat, lng: item.lng }));
    mapRef.current.fitBounds(bounds, 72);
    google.maps.event.addListenerOnce(mapRef.current, 'idle', () => {
      if (mapRef.current && (mapRef.current.getZoom() ?? 13) > 16) mapRef.current.setZoom(16);
      syncVisibleMapBounds();
    });
  }, [communityBoundary, geocodedItems]);

  if (loadError) {
    return <div className="flex h-[620px] items-center justify-center p-8 text-center text-sm font-bold text-slate-500">Google Maps could not load. Please check the Maps API key configuration.</div>;
  }

  if (!isLoaded) {
    return <div className="flex h-[620px] items-center justify-center text-sm font-bold text-slate-500">Loading map…</div>;
  }

  return (
    <div className="relative h-[620px] overflow-hidden bg-slate-100 dark:bg-slate-950">
      <GoogleMap
        mapContainerClassName="absolute inset-0"
        options={{
          minZoom: 8,
          maxZoom: 20,
          clickableIcons: false,
          mapTypeControl: true,
          streetViewControl: false,
          fullscreenControl: true,
          gestureHandling: 'greedy',
        }}
        onLoad={(map) => {
          mapRef.current = map;
          map.setCenter(Number.isFinite(community.lat) && Number.isFinite(community.lng) ? { lat: Number(community.lat), lng: Number(community.lng) } : DEFAULT_CENTER);
          map.setZoom(13);
          syncVisibleMapBounds();
        }}
        onIdle={syncVisibleMapBounds}
      >
        {communityBoundary.length > 0 && (
          <Polygon
            paths={communityBoundary}
            options={{
              clickable: false,
              fillColor: pinColor,
              fillOpacity: 0.08,
              strokeColor: pinColor,
              strokeOpacity: 0.9,
              strokeWeight: 3,
            }}
          />
        )}

        {visibleItems.map((item) => (
          <Marker
            key={item.id}
            position={{ lat: item.lat, lng: item.lng }}
            optimized={true}
            title={item.address}
            onClick={() => setSelectedItemId(item.id)}
          />
        ))}

        {selectedItem && (
          <InfoWindow position={{ lat: selectedItem.lat, lng: selectedItem.lng }} onCloseClick={() => setSelectedItemId(null)}>
            <div className="w-[250px] rounded-xl bg-white text-slate-900">
              <p className="text-[10px] font-black uppercase tracking-[0.16em]" style={{ color: pinColor }}>{community.name}</p>
              <p className="mt-1 text-sm font-black leading-snug">{selectedItem.address}</p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <span className="rounded-lg bg-slate-50 px-2 py-1.5 font-bold">🛏 {selectedItem.beds ?? '—'}</span>
                <span className="rounded-lg bg-slate-50 px-2 py-1.5 font-bold">🛁 {selectedItem.baths ?? '—'}</span>
                <span className="rounded-lg bg-slate-50 px-2 py-1.5 font-bold">📐 {selectedItem.size ?? '—'}</span>
              </div>
              <div className="mt-3 rounded-xl px-3 py-2 text-white" style={{ backgroundColor: pinColor }}>
                <p className="text-[9px] font-black uppercase tracking-widest opacity-80">{mode === 'analytics' ? 'Sold Price' : 'List Price'}</p>
                <p className="text-base font-black">{formatCurrency(getPrice(selectedItem, mode))}</p>
              </div>
              {onPropertyLink && (
                <button type="button" onClick={() => onPropertyLink(selectedItem.id)} className="mt-3 w-full rounded-xl bg-slate-900 px-3 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700">
                  Open property
                </button>
              )}
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      <div className="absolute left-5 top-5 z-[400] rounded-2xl bg-white/95 px-4 py-3 shadow-xl ring-1 ring-slate-200 backdrop-blur dark:bg-slate-900/95 dark:ring-slate-700">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">{community.name} map</p>
        <p className="mt-1 text-sm font-black text-slate-900 dark:text-white">{visibleItems.length} visible / {geocodedItems.length} mapped</p>
        <p className="mt-1 text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500">
          {communityBoundary.length > 0 ? 'Boundary highlighted' : isBoundaryLoading ? 'Loading boundary…' : 'Boundary unavailable'}
        </p>
      </div>

      {isGeocoding && (
        <div className="absolute bottom-5 left-1/2 z-[400] -translate-x-1/2 rounded-full bg-slate-900/85 px-5 py-2 text-[10px] font-black uppercase tracking-widest text-white shadow-xl backdrop-blur">
          Mapping community properties…
        </div>
      )}
    </div>
  );
};
