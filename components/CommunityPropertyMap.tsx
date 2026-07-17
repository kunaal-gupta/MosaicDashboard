import React, {
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  GoogleMap,
  InfoWindow,
  Marker,
  Polygon,
  useLoadScript,
} from '@react-google-maps/api';
import {
  Community,
  InventoryItem,
  SalesItem,
} from '../types';

const GOOGLE_LIBRARIES: ('marker')[] = [
  'marker',
];

const DEFAULT_CENTER = {
  lat: 53.52737772688452,
  lng: -113.4967814485938,
};

const EDMONTON_NEIGHBOURHOOD_API =
  'https://data.edmonton.ca/resource/65fr-66s6.geojson';

/*
 * Increment this whenever the geocoding logic changes.
 * This prevents old, incorrect coordinates from being reused.
 */
const GEOCODING_CACHE_VERSION = 'v3';

const ADDRESS_RESULT_TYPES = [
  'street_address',
  'premise',
  'subpremise',
  'establishment',
];

type PropertyMapMode =
  | 'inventory'
  | 'analytics';

type PropertyMapItem =
  | InventoryItem
  | SalesItem;

type GeocodedMapItem = PropertyMapItem & {
  lat: number;
  lng: number;
  geocodingSource:
    | 'database'
    | 'cache'
    | 'google';
};

type PropertyCoordinateFields = {
  lat?: unknown;
  lng?: unknown;
  latitude?: unknown;
  longitude?: unknown;
};

type GeoJsonGeometry =
  | {
      type: 'Polygon';
      coordinates: number[][][];
    }
  | {
      type: 'MultiPolygon';
      coordinates: number[][][][];
    };

interface EdmontonBoundaryResponse {
  features?: Array<{
    geometry?: GeoJsonGeometry | null;
  }>;
}

interface CachedCoordinates {
  lat?: number;
  lng?: number;
  formattedAddress?: string;
}

interface CommunityPropertyMapProps {
  community: Community;
  items: PropertyMapItem[];
  mode: PropertyMapMode;
  onPropertyLink?: (
    propertyId: string,
  ) => void;
}

const formatCurrency = (
  value: number | null | undefined,
) =>
  typeof value === 'number'
    ? `$${value.toLocaleString('en-CA')}`
    : '—';

const getPrice = (
  item: PropertyMapItem,
  mode: PropertyMapMode,
) =>
  mode === 'analytics'
    ? (item as SalesItem).soldPrice
    : (item as InventoryItem).listPrice;

const getMapPinColor = (
  mode: PropertyMapMode,
) =>
  mode === 'analytics'
    ? '#db2777'
    : '#059669';

/*
 * Use coordinates already attached to the property
 * whenever they are available.
 *
 * This supports either:
 *   lat/lng
 * or:
 *   latitude/longitude
 */
const getStoredPropertyCoordinates = (
  item: PropertyMapItem,
): {
  lat: number;
  lng: number;
} | null => {
  const coordinateItem =
    item as PropertyMapItem &
      PropertyCoordinateFields;

  const lat = Number(
    coordinateItem.lat ??
      coordinateItem.latitude,
  );

  const lng = Number(
    coordinateItem.lng ??
      coordinateItem.longitude,
  );

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng)
  ) {
    return null;
  }

  /*
   * Reject empty/default coordinate values.
   */
  if (lat === 0 && lng === 0) {
    return null;
  }

  return { lat, lng };
};

export const CommunityPropertyMap: React.FC<
  CommunityPropertyMapProps
> = ({
  community,
  items,
  mode,
  onPropertyLink,
}) => {
  const [
    map,
    setMap,
  ] = useState<google.maps.Map | null>(
    null,
  );

  const [
    communityBoundary,
    setCommunityBoundary,
  ] = useState<
    google.maps.LatLngLiteral[][][]
  >([]);

  const [
    geocodedItems,
    setGeocodedItems,
  ] = useState<GeocodedMapItem[]>([]);

  const [
    selectedItemId,
    setSelectedItemId,
  ] = useState<string | null>(null);

  const [
    isGeocoding,
    setIsGeocoding,
  ] = useState(false);

  const [
    isLoadingBoundary,
    setIsLoadingBoundary,
  ] = useState(false);

  const pinColor = getMapPinColor(mode);

  const {
    isLoaded,
    loadError,
  } = useLoadScript({
    googleMapsApiKey:
      import.meta.env
        .VITE_GOOGLE_MAPS_API_KEY,
    libraries: GOOGLE_LIBRARIES,
  });

  const communityCenter = useMemo(() => {
    const lat = Number(community.lat);
    const lng = Number(community.lng);

    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng)
    ) {
      return { lat, lng };
    }

    return DEFAULT_CENTER;
  }, [
    community.lat,
    community.lng,
  ]);

  /*
   * Reset selection whenever the community changes.
   */
  useEffect(() => {
    setSelectedItemId(null);
  }, [community.name]);

  /*
   * Load the official Edmonton community boundary.
   */
  useEffect(() => {
    const communityName = String(
      community.name ?? '',
    ).trim();

    if (!communityName) {
      setCommunityBoundary([]);
      setIsLoadingBoundary(false);
      return;
    }

    const controller =
      new AbortController();

    const loadCommunityBoundary =
      async () => {
        setIsLoadingBoundary(true);
        setCommunityBoundary([]);

        const escapedCommunityName =
          communityName
            .toUpperCase()
            .replace(/'/g, "''");

        const query =
          new URLSearchParams({
            $select:
              'descriptive_name,geometry_multipolygon',
            $where:
              `upper(descriptive_name) = '${escapedCommunityName}'`,
            $limit: '1',
          });

        try {
          const response = await fetch(
            `${EDMONTON_NEIGHBOURHOOD_API}?${query.toString()}`,
            {
              signal: controller.signal,
            },
          );

          if (!response.ok) {
            throw new Error(
              `Boundary request failed with status ${response.status}`,
            );
          }

          const data =
            (await response.json()) as EdmontonBoundaryResponse;

          const geometry =
            data.features?.[0]?.geometry;

          if (!geometry) {
            console.warn(
              `No official Edmonton boundary found for "${communityName}".`,
            );

            setCommunityBoundary([]);
            return;
          }

          const polygons =
            geometry.type === 'Polygon'
              ? [geometry.coordinates]
              : geometry.coordinates;

          /*
           * GeoJSON uses [longitude, latitude].
           * Google Maps uses { lat, lng }.
           */
          const googleMapPaths =
            polygons.map((polygon) =>
              polygon.map((ring) =>
                ring
                  .filter(
                    (coordinate) =>
                      Number.isFinite(
                        coordinate[0],
                      ) &&
                      Number.isFinite(
                        coordinate[1],
                      ),
                  )
                  .map(
                    ([lng, lat]) => ({
                      lat,
                      lng,
                    }),
                  ),
              ),
            );

          if (
            !controller.signal.aborted
          ) {
            setCommunityBoundary(
              googleMapPaths,
            );
          }
        } catch (error) {
          if (
            (error as Error).name !==
            'AbortError'
          ) {
            console.error(
              `Could not load boundary for "${communityName}":`,
              error,
            );

            setCommunityBoundary([]);
          }
        } finally {
          if (
            !controller.signal.aborted
          ) {
            setIsLoadingBoundary(false);
          }
        }
      };

    void loadCommunityBoundary();

    return () => {
      controller.abort();
    };
  }, [community.name]);

  /*
   * Map every property.
   *
   * Priority:
   * 1. Coordinates already saved on the property.
   * 2. Coordinates from the v3 local cache.
   * 3. Google address geocoding.
   */
  useEffect(() => {
    if (
      !isLoaded ||
      items.length === 0
    ) {
      setGeocodedItems([]);
      setIsGeocoding(false);
      return;
    }

    const geocoder =
      new google.maps.Geocoder();

    let cancelled = false;

    const runGeocoding = async () => {
      setIsGeocoding(true);
      setGeocodedItems([]);

      const results: GeocodedMapItem[] =
        [];

      for (const item of items) {
        if (cancelled) break;

        /*
         * Prefer saved coordinates.
         */
        const storedCoordinates =
          getStoredPropertyCoordinates(item);

        if (storedCoordinates) {
          results.push({
            ...item,
            ...storedCoordinates,
            geocodingSource: 'database',
          });

          continue;
        }

        const propertyAddress = String(
          item.address ?? '',
        ).trim();

        if (!propertyAddress) {
          console.warn(
            'Property has no address and cannot be mapped:',
            item,
          );

          continue;
        }

        /*
         * Do not append the community name.
         * Google may interpret that as a request
         * for the neighbourhood centre.
         */
        const normalizedAddress = [
          propertyAddress,
          'Edmonton',
          'Alberta',
          'Canada',
        ].join(', ');

        const cacheKey = [
          'community-map-geo',
          GEOCODING_CACHE_VERSION,
          String(item.id),
          normalizedAddress.toLowerCase(),
        ].join(':');

        try {
          const cached =
            localStorage.getItem(cacheKey);

          if (cached) {
            const cachedCoordinates =
              JSON.parse(
                cached,
              ) as CachedCoordinates;

            const cachedLat = Number(
              cachedCoordinates.lat,
            );

            const cachedLng = Number(
              cachedCoordinates.lng,
            );

            if (
              Number.isFinite(
                cachedLat,
              ) &&
              Number.isFinite(
                cachedLng,
              )
            ) {
              results.push({
                ...item,
                lat: cachedLat,
                lng: cachedLng,
                geocodingSource:
                  'cache',
              });

              continue;
            }

            localStorage.removeItem(
              cacheKey,
            );
          }

          /*
           * The bounds bias Google toward Edmonton
           * and the selected community.
           */
          const searchBounds: google.maps.LatLngBoundsLiteral =
            {
              north:
                communityCenter.lat + 0.08,
              south:
                communityCenter.lat - 0.08,
              east:
                communityCenter.lng + 0.12,
              west:
                communityCenter.lng - 0.12,
            };

          const response =
            await geocoder.geocode({
              address: propertyAddress,
              region: 'CA',
              bounds: searchBounds,
              componentRestrictions: {
                country: 'CA',
                administrativeArea: 'AB',
                locality: 'Edmonton',
              },
            });

          /*
           * Prefer a result that represents an
           * address or building.
           */
          const addressResult =
            response.results.find(
              (result) =>
                ADDRESS_RESULT_TYPES.some(
                  (type) =>
                    result.types.includes(
                      type,
                    ),
                ),
            ) ??
            response.results.find(
              (result) =>
                result.types.includes(
                  'route',
                ),
            ) ??
            response.results[0];

          if (!addressResult) {
            console.warn(
              'No Google geocoding result:',
              normalizedAddress,
            );

            continue;
          }

          const location =
            addressResult.geometry.location;

          const locationType =
            addressResult.geometry
              .location_type;

          const coordinates = {
            lat: location.lat(),
            lng: location.lng(),
          };

          /*
           * This warning helps identify when Google
           * returns a neighbourhood centre instead
           * of an exact property location.
           */
          if (
            locationType ===
              'APPROXIMATE' ||
            addressResult.types.includes(
              'neighborhood',
            )
          ) {
            console.warn(
              'Google returned an approximate location:',
              {
                propertyId: item.id,
                inputAddress:
                  propertyAddress,
                resultAddress:
                  addressResult.formatted_address,
                resultTypes:
                  addressResult.types,
                locationType,
                coordinates,
              },
            );
          }

          localStorage.setItem(
            cacheKey,
            JSON.stringify({
              ...coordinates,
              formattedAddress:
                addressResult.formatted_address,
            }),
          );

          results.push({
            ...item,
            ...coordinates,
            geocodingSource: 'google',
          });
        } catch (error) {
          console.warn(
            'Property geocoding failed:',
            {
              propertyId: item.id,
              address:
                normalizedAddress,
              error,
            },
          );
        }
      }

      if (!cancelled) {
        /*
         * Report coordinates shared by multiple
         * listings. These markers will overlap.
         */
        const coordinateGroups =
          new Map<
            string,
            GeocodedMapItem[]
          >();

        results.forEach((item) => {
          const coordinateKey =
            `${item.lat.toFixed(6)},${item.lng.toFixed(6)}`;

          const existing =
            coordinateGroups.get(
              coordinateKey,
            ) ?? [];

          existing.push(item);

          coordinateGroups.set(
            coordinateKey,
            existing,
          );
        });

        coordinateGroups.forEach(
          (group, coordinates) => {
            if (group.length > 1) {
              console.warn(
                `${group.length} listings share coordinates ${coordinates}. Their markers will overlap:`,
                group.map((item) => ({
                  id: item.id,
                  address: item.address,
                })),
              );
            }
          },
        );

        console.table(
          results.map((item) => ({
            id: item.id,
            address: item.address,
            lat: item.lat,
            lng: item.lng,
            source:
              item.geocodingSource,
          })),
        );

        setGeocodedItems(results);
        setIsGeocoding(false);
      }
    };

    void runGeocoding();

    return () => {
      cancelled = true;
    };
  }, [
    communityCenter,
    isLoaded,
    items,
  ]);

  const selectedItem = useMemo(
    () =>
      geocodedItems.find(
        (item) =>
          item.id === selectedItemId,
      ) ?? null,
    [
      geocodedItems,
      selectedItemId,
    ],
  );

  const uniqueLocationCount =
    useMemo(() => {
      const locations = new Set(
        geocodedItems.map(
          (item) =>
            `${item.lat.toFixed(6)},${item.lng.toFixed(6)}`,
        ),
      );

      return locations.size;
    }, [geocodedItems]);

  /*
   * Fit the map around the official community
   * boundary and every mapped listing.
   */
  useEffect(() => {
    if (
      !map ||
      !window.google?.maps
    ) {
      return;
    }

    const bounds =
      new google.maps.LatLngBounds();

    let hasCoordinates = false;

    communityBoundary.forEach(
      (polygon) => {
        polygon.forEach((ring) => {
          ring.forEach((coordinate) => {
            bounds.extend(coordinate);
            hasCoordinates = true;
          });
        });
      },
    );

    geocodedItems.forEach((item) => {
      bounds.extend({
        lat: item.lat,
        lng: item.lng,
      });

      hasCoordinates = true;
    });

    if (!hasCoordinates) {
      map.setCenter(communityCenter);
      map.setZoom(13);
      return;
    }

    map.fitBounds(bounds, 72);

    const idleListener =
      google.maps.event.addListenerOnce(
        map,
        'idle',
        () => {
          if (
            (map.getZoom() ?? 13) > 16
          ) {
            map.setZoom(16);
          }
        },
      );

    return () => {
      idleListener.remove();
    };
  }, [
    map,
    communityBoundary,
    communityCenter,
    geocodedItems,
  ]);

  if (loadError) {
    return (
      <div className="flex h-[620px] items-center justify-center p-8 text-center text-sm font-bold text-slate-500">
        Google Maps could not load. Please
        check the Maps API key configuration.
      </div>
    );
  }

  if (!isLoaded) {
    return (
      <div className="flex h-[620px] items-center justify-center text-sm font-bold text-slate-500">
        Loading map…
      </div>
    );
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
        onLoad={(loadedMap) => {
          setMap(loadedMap);

          loadedMap.setCenter(
            communityCenter,
          );

          loadedMap.setZoom(13);
        }}
        onUnmount={() => {
          setMap(null);
        }}
      >
        {/* Official community boundary */}
        {communityBoundary.map(
          (
            polygonPaths,
            index,
          ) => (
            <Polygon
              key={`${community.name}-boundary-${index}`}
              paths={polygonPaths}
              options={{
                clickable: false,
                fillColor: pinColor,
                fillOpacity: 0.12,
                strokeColor: pinColor,
                strokeOpacity: 0.95,
                strokeWeight: 3,
              }}
            />
          ),
        )}

        {/* Every successfully mapped listing */}
        {geocodedItems.map(
          (item, index) => (
            <Marker
              key={[
                String(item.id),
                item.lat,
                item.lng,
                index,
              ].join('-')}
              position={{
                lat: item.lat,
                lng: item.lng,
              }}
              optimized
              title={item.address}
              onClick={() =>
                setSelectedItemId(
                  item.id,
                )
              }
            />
          ),
        )}

        {/* Selected listing information */}
        {selectedItem && (
          <InfoWindow
            position={{
              lat: selectedItem.lat,
              lng: selectedItem.lng,
            }}
            onCloseClick={() =>
              setSelectedItemId(null)
            }
          >
            <div className="w-[250px] rounded-xl bg-white text-slate-900">
              <p
                className="text-[10px] font-black uppercase tracking-[0.16em]"
                style={{
                  color: pinColor,
                }}
              >
                {community.name}
              </p>

              <p className="mt-1 text-sm font-black leading-snug">
                {selectedItem.address}
              </p>

              <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <span className="rounded-lg bg-slate-50 px-2 py-1.5 font-bold">
                  🛏{' '}
                  {selectedItem.beds ?? '—'}
                </span>

                <span className="rounded-lg bg-slate-50 px-2 py-1.5 font-bold">
                  🛁{' '}
                  {selectedItem.baths ?? '—'}
                </span>

                <span className="rounded-lg bg-slate-50 px-2 py-1.5 font-bold">
                  📐{' '}
                  {selectedItem.size ?? '—'}
                </span>
              </div>

              <div
                className="mt-3 rounded-xl px-3 py-2 text-white"
                style={{
                  backgroundColor:
                    pinColor,
                }}
              >
                <p className="text-[9px] font-black uppercase tracking-widest opacity-80">
                  {mode === 'analytics'
                    ? 'Sold Price'
                    : 'List Price'}
                </p>

                <p className="text-base font-black">
                  {formatCurrency(
                    getPrice(
                      selectedItem,
                      mode,
                    ),
                  )}
                </p>
              </div>

              {onPropertyLink && (
                <button
                  type="button"
                  onClick={() =>
                    onPropertyLink(
                      selectedItem.id,
                    )
                  }
                  className="mt-3 w-full rounded-xl bg-slate-900 px-3 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700"
                >
                  Open property
                </button>
              )}
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {/* Mapping summary */}
      <div className="absolute left-5 top-5 z-[400] rounded-2xl bg-white/95 px-4 py-3 shadow-xl ring-1 ring-slate-200 backdrop-blur dark:bg-slate-900/95 dark:ring-slate-700">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
          {community.name} map
        </p>

        <p className="mt-1 text-sm font-black text-slate-900 dark:text-white">
          {geocodedItems.length} pinned /{' '}
          {items.length} listings
        </p>

        {!isGeocoding &&
          geocodedItems.length <
            items.length && (
            <p className="mt-1 text-xs font-bold text-amber-600">
              {items.length -
                geocodedItems.length}{' '}
              could not be mapped
            </p>
          )}

        {!isGeocoding &&
          geocodedItems.length > 0 &&
          uniqueLocationCount <
            geocodedItems.length && (
            <p className="mt-1 text-xs font-bold text-amber-600">
              {uniqueLocationCount} unique map{' '}
              {uniqueLocationCount === 1
                ? 'location'
                : 'locations'}{' '}
              — some pins overlap
            </p>
          )}
      </div>

      {/* Loading message */}
      {(isGeocoding ||
        isLoadingBoundary) && (
        <div className="absolute bottom-5 left-1/2 z-[400] -translate-x-1/2 rounded-full bg-slate-900/85 px-5 py-2 text-[10px] font-black uppercase tracking-widest text-white shadow-xl backdrop-blur">
          {isLoadingBoundary
            ? 'Loading community boundary…'
            : 'Mapping community listings…'}
        </div>
      )}
    </div>
  );
};