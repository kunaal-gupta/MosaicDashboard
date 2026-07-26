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

const GOOGLE_LIBRARIES: (
  | 'marker'
  | 'places'
)[] = ['marker', 'places'];

const DEFAULT_CENTER = {
  lat: 53.52737772688452,
  lng: -113.4967814485938,
};

const EDMONTON_NEIGHBOURHOOD_API =
  'https://data.edmonton.ca/resource/65fr-66s6.geojson';

const GEOCODING_CACHE_VERSION = 'v3';

const MINIMUM_SEARCH_RADIUS = 3000;
const MAXIMUM_SEARCH_RADIUS = 8000;
const COMMUNITY_SEARCH_PADDING = 2000;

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

type PropertyCoordinateFields = {
  lat?: unknown;
  lng?: unknown;
  latitude?: unknown;
  longitude?: unknown;
};

type GeocodedMapItem = PropertyMapItem & {
  lat: number;
  lng: number;
  geocodingSource:
    | 'database'
    | 'cache'
    | 'google';
};

type NearbyPlaceCategory =
  | 'school'
  | 'mall'
  | 'restaurant';

type NearbyPlaceItem = {
  id: string;
  name: string;
  address: string;
  category: NearbyPlaceCategory;
  googleMapsURI?: string;
  lat: number;
  lng: number;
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

const PLACE_CATEGORY_CONFIGS: Array<{
  category: NearbyPlaceCategory;
  label: string;
  markerLabel: string;
  color: string;
  placeTypes: string[];
}> = [
  {
    category: 'school',
    label: 'Schools',
    markerLabel: 'S',
    color: '#2563eb',
    placeTypes: ['school'],
  },
  {
    category: 'mall',
    label: 'Shopping Malls',
    markerLabel: 'M',
    color: '#7c3aed',
    placeTypes: ['shopping_mall'],
  },
  {
    category: 'restaurant',
    label: 'Restaurants',
    markerLabel: 'R',
    color: '#ea580c',
    placeTypes: ['restaurant'],
  },
];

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

const getPropertyPinColor = (
  mode: PropertyMapMode,
) =>
  mode === 'analytics'
    ? '#db2777'
    : '#059669';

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
    !Number.isFinite(lng) ||
    (lat === 0 && lng === 0)
  ) {
    return null;
  }

  return { lat, lng };
};

const getDistanceInMeters = (
  first: google.maps.LatLngLiteral,
  second: google.maps.LatLngLiteral,
) => {
  const earthRadius = 6371000;

  const latitudeDifference =
    ((second.lat - first.lat) * Math.PI) /
    180;

  const longitudeDifference =
    ((second.lng - first.lng) *
      Math.PI) /
    180;

  const firstLatitude =
    (first.lat * Math.PI) / 180;

  const secondLatitude =
    (second.lat * Math.PI) / 180;

  const value =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(firstLatitude) *
      Math.cos(secondLatitude) *
      Math.sin(
        longitudeDifference / 2,
      ) **
        2;

  return (
    2 *
    earthRadius *
    Math.atan2(
      Math.sqrt(value),
      Math.sqrt(1 - value),
    )
  );
};

const getPlaceCategoryConfig = (
  category: NearbyPlaceCategory,
) =>
  PLACE_CATEGORY_CONFIGS.find(
    (config) =>
      config.category === category,
  ) ?? PLACE_CATEGORY_CONFIGS[0];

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
    boundaryCommunityName,
    setBoundaryCommunityName,
  ] = useState<string | null>(null);

  const [
    geocodedItems,
    setGeocodedItems,
  ] = useState<GeocodedMapItem[]>([]);

  const [
    nearbyPlaces,
    setNearbyPlaces,
  ] = useState<NearbyPlaceItem[]>([]);

  const [
    selectedItemId,
    setSelectedItemId,
  ] = useState<string | null>(null);

  const [
    selectedPlaceId,
    setSelectedPlaceId,
  ] = useState<string | null>(null);

  const [
    isGeocoding,
    setIsGeocoding,
  ] = useState(false);

  const [
    isLoadingBoundary,
    setIsLoadingBoundary,
  ] = useState(false);

  const [
    isLoadingPlaces,
    setIsLoadingPlaces,
  ] = useState(false);

  const [
    placesError,
    setPlacesError,
  ] = useState<string | null>(null);

  const propertyPinColor =
    getPropertyPinColor(mode);

  const {
    isLoaded,
    loadError,
  } = useLoadScript({
    googleMapsApiKey:
      import.meta.env
        .VITE_GOOGLE_MAPS_API_KEY,
    libraries: GOOGLE_LIBRARIES,
  });

  const communityName = useMemo(
    () =>
      String(community.name ?? '').trim(),
    [community.name],
  );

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

  useEffect(() => {
    setSelectedItemId(null);
    setSelectedPlaceId(null);
    setNearbyPlaces([]);
    setPlacesError(null);
  }, [communityName]);

  /*
   * Load the official community boundary.
   */
  useEffect(() => {
    if (!communityName) {
      setCommunityBoundary([]);
      setBoundaryCommunityName('');
      setIsLoadingBoundary(false);
      return;
    }

    const controller =
      new AbortController();

    const loadBoundary = async () => {
      setIsLoadingBoundary(true);
      setBoundaryCommunityName(null);
      setCommunityBoundary([]);

      const escapedCommunityName =
        communityName
          .toUpperCase()
          .replace(/'/g, "''");

      const query = new URLSearchParams({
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
            `No official boundary found for "${communityName}".`,
          );

          setCommunityBoundary([]);
          return;
        }

        const polygons =
          geometry.type === 'Polygon'
            ? [geometry.coordinates]
            : geometry.coordinates;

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
                .map(([lng, lat]) => ({
                  lat,
                  lng,
                })),
            ),
          );

        if (!controller.signal.aborted) {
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
        if (!controller.signal.aborted) {
          setBoundaryCommunityName(
            communityName,
          );

          setIsLoadingBoundary(false);
        }
      }
    };

    void loadBoundary();

    return () => {
      controller.abort();
    };
  }, [communityName]);

  /*
   * Calculate a search radius that includes the
   * complete community plus approximately 2 km.
   */
  const nearbySearchRadius =
    useMemo(() => {
      const coordinates =
        communityBoundary.flatMap(
          (polygon) =>
            polygon.flatMap(
              (ring) => ring,
            ),
        );

      if (coordinates.length === 0) {
        return 4000;
      }

      const maximumBoundaryDistance =
        coordinates.reduce(
          (maximum, coordinate) =>
            Math.max(
              maximum,
              getDistanceInMeters(
                communityCenter,
                coordinate,
              ),
            ),
          0,
        );

      return Math.min(
        MAXIMUM_SEARCH_RADIUS,
        Math.max(
          MINIMUM_SEARCH_RADIUS,
          maximumBoundaryDistance +
            COMMUNITY_SEARCH_PADDING,
        ),
      );
    }, [
      communityBoundary,
      communityCenter,
    ]);

  /*
   * Load properties.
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
            'Property has no address:',
            item,
          );

          continue;
        }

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
              Number.isFinite(cachedLat) &&
              Number.isFinite(cachedLng)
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

          const coordinates = {
            lat: location.lat(),
            lng: location.lng(),
          };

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

  /*
   * Load Google Places around the community.
   */
  useEffect(() => {
    if (
      !isLoaded ||
      boundaryCommunityName !==
        communityName
    ) {
      return;
    }

    let cancelled = false;

    const loadNearbyPlaces =
      async () => {
        setIsLoadingPlaces(true);
        setPlacesError(null);
        setNearbyPlaces([]);

        try {
          const {
            Place,
            SearchNearbyRankPreference,
          } =
            await google.maps.importLibrary(
              'places',
            );

          const categoryResults =
            await Promise.all(
              PLACE_CATEGORY_CONFIGS.map(
                async (config) => {
                  try {
                    const { places } =
                      await Place.searchNearby(
                        {
                          fields: [
                            'id',
                            'displayName',
                            'location',
                            'formattedAddress',
                            'googleMapsURI',
                            'primaryType',
                          ],
                          locationRestriction: {
                            center:
                              communityCenter,
                            radius:
                              nearbySearchRadius,
                          },
                          includedPrimaryTypes:
                            config.placeTypes,
                          maxResultCount: 20,
                          rankPreference:
                            SearchNearbyRankPreference.DISTANCE,
                        },
                      );

                    return places.flatMap(
                      (
                        place,
                        index,
                      ): NearbyPlaceItem[] => {
                        if (!place.location) {
                          return [];
                        }

                        return [
                          {
                            id:
                              place.id ??
                              `${config.category}-${index}`,
                            name:
                              place.displayName ??
                              config.label,
                            address:
                              place.formattedAddress ??
                              '',
                            category:
                              config.category,
                            googleMapsURI:
                              place.googleMapsURI ??
                              undefined,
                            lat:
                              place.location.lat(),
                            lng:
                              place.location.lng(),
                          },
                        ];
                      },
                    );
                  } catch (error) {
                    console.error(
                      `Could not load ${config.label}:`,
                      error,
                    );

                    return [];
                  }
                },
              ),
            );

          const uniquePlaces =
            new Map<
              string,
              NearbyPlaceItem
            >();

          categoryResults
            .flat()
            .forEach((place) => {
              if (
                !uniquePlaces.has(
                  place.id,
                )
              ) {
                uniquePlaces.set(
                  place.id,
                  place,
                );
              }
            });

          if (!cancelled) {
            setNearbyPlaces(
              Array.from(
                uniquePlaces.values(),
              ),
            );
          }
        } catch (error) {
          console.error(
            'Google Places could not load:',
            error,
          );

          if (!cancelled) {
            setPlacesError(
              'Nearby places could not be loaded. Make sure Places API (New) is enabled.',
            );
          }
        } finally {
          if (!cancelled) {
            setIsLoadingPlaces(false);
          }
        }
      };

    void loadNearbyPlaces();

    return () => {
      cancelled = true;
    };
  }, [
    boundaryCommunityName,
    communityCenter,
    communityName,
    isLoaded,
    nearbySearchRadius,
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

  const selectedPlace = useMemo(
    () =>
      nearbyPlaces.find(
        (place) =>
          place.id === selectedPlaceId,
      ) ?? null,
    [
      nearbyPlaces,
      selectedPlaceId,
    ],
  );

  const uniqueLocationCount =
    useMemo(
      () =>
        new Set(
          geocodedItems.map(
            (item) =>
              `${item.lat.toFixed(6)},${item.lng.toFixed(6)}`,
          ),
        ).size,
      [geocodedItems],
    );

  const placeCounts = useMemo(() => {
    const counts: Record<
      NearbyPlaceCategory,
      number
    > = {
      school: 0,
      mall: 0,
      restaurant: 0,
    };

    nearbyPlaces.forEach((place) => {
      counts[place.category] += 1;
    });

    return counts;
  }, [nearbyPlaces]);

  /*
   * Include the boundary, properties and nearby
   * places in the initial map viewport.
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

    nearbyPlaces.forEach((place) => {
      bounds.extend({
        lat: place.lat,
        lng: place.lng,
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
    nearbyPlaces,
  ]);

  if (loadError) {
    return (
      <div className="flex h-[620px] items-center justify-center p-8 text-center text-sm font-bold text-slate-500">
        Google Maps could not load. Check
        the Maps API key configuration.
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
        {/* Community boundary */}
        {communityBoundary.map(
          (
            polygonPaths,
            index,
          ) => (
            <Polygon
              key={`${communityName}-boundary-${index}`}
              paths={polygonPaths}
              options={{
                clickable: false,
                fillColor:
                  propertyPinColor,
                fillOpacity: 0.08,
                strokeColor:
                  propertyPinColor,
                strokeOpacity: 0.95,
                strokeWeight: 3,
              }}
            />
          ),
        )}

        {/* Property markers */}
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
              title={item.address}
              zIndex={1000}
              icon={{
                path:
                  google.maps.SymbolPath
                    .CIRCLE,
                fillColor:
                  propertyPinColor,
                fillOpacity: 1,
                strokeColor: '#ffffff',
                strokeOpacity: 1,
                strokeWeight: 2,
                scale: 12,
              }}
              label={{
                text: 'H',
                color: '#ffffff',
                fontSize: '10px',
                fontWeight: '900',
              }}
              onClick={() => {
                setSelectedPlaceId(null);
                setSelectedItemId(
                  item.id,
                );
              }}
            />
          ),
        )}

        {/* Nearby-place markers */}
        {nearbyPlaces.map((place) => {
          const config =
            getPlaceCategoryConfig(
              place.category,
            );

          return (
            <Marker
              key={`${place.category}-${place.id}`}
              position={{
                lat: place.lat,
                lng: place.lng,
              }}
              title={place.name}
              zIndex={500}
              icon={{
                path:
                  google.maps.SymbolPath
                    .CIRCLE,
                fillColor: config.color,
                fillOpacity: 1,
                strokeColor: '#ffffff',
                strokeOpacity: 1,
                strokeWeight: 2,
                scale: 10,
              }}
              label={{
                text:
                  config.markerLabel,
                color: '#ffffff',
                fontSize: '9px',
                fontWeight: '900',
              }}
              onClick={() => {
                setSelectedItemId(null);
                setSelectedPlaceId(
                  place.id,
                );
              }}
            />
          );
        })}

        {/* Property information */}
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
                  color:
                    propertyPinColor,
                }}
              >
                Property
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
                    propertyPinColor,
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

              {/*{onPropertyLink && (*/}
              {/*  <button*/}
              {/*    type="button"*/}
              {/*    onClick={() =>*/}
              {/*      onPropertyLink(*/}
              {/*        selectedItem.id,*/}
              {/*      )*/}
              {/*    }*/}
              {/*    className="mt-3 w-full rounded-xl bg-slate-900 px-3 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700"*/}
              {/*  >*/}
              {/*    Open property*/}
              {/*  </button>*/}
              {/*)}*/}
            </div>
          </InfoWindow>
        )}

        {/* Nearby-place information */}
        {selectedPlace &&
          (() => {
            const config =
              getPlaceCategoryConfig(
                selectedPlace.category,
              );

            return (
              <InfoWindow
                position={{
                  lat: selectedPlace.lat,
                  lng: selectedPlace.lng,
                }}
                onCloseClick={() =>
                  setSelectedPlaceId(
                    null,
                  )
                }
              >
                <div className="w-[250px] rounded-xl bg-white text-slate-900">
                  <p
                    className="text-[10px] font-black uppercase tracking-[0.16em]"
                    style={{
                      color:
                        config.color,
                    }}
                  >
                    {config.label}
                  </p>

                  <p className="mt-1 text-sm font-black leading-snug">
                    {selectedPlace.name}
                  </p>

                  {selectedPlace.address && (
                    <p className="mt-2 text-xs font-medium leading-relaxed text-slate-600">
                      {
                        selectedPlace.address
                      }
                    </p>
                  )}

                  {selectedPlace.googleMapsURI && (
                    <a
                      href={
                        selectedPlace.googleMapsURI
                      }
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 block w-full rounded-xl px-3 py-2 text-center text-xs font-black uppercase tracking-wider text-white transition hover:opacity-90"
                      style={{
                        backgroundColor:
                          config.color,
                      }}
                    >
                      Open in Google Maps
                    </a>
                  )}
                </div>
              </InfoWindow>
            );
          })()}
      </GoogleMap>

      {/* Property summary */}
      <div className="absolute left-5 top-5 z-[400] rounded-2xl bg-white/95 px-4 py-3 shadow-xl ring-1 ring-slate-200 backdrop-blur dark:bg-slate-900/95 dark:ring-slate-700">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
          {communityName} map
        </p>

        <p className="mt-1 text-sm font-black text-slate-900 dark:text-white">
          {geocodedItems.length} pinned /{' '}
          {items.length} listings
        </p>

        {!isGeocoding &&
          uniqueLocationCount <
            geocodedItems.length && (
            <p className="mt-1 text-xs font-bold text-amber-600">
              {uniqueLocationCount} unique
              listing locations
            </p>
          )}
      </div>

      {/* Legend */}
      <div className="absolute bottom-5 left-5 z-[400] min-w-[185px] rounded-2xl bg-white/95 px-4 py-3 shadow-xl ring-1 ring-slate-200 backdrop-blur dark:bg-slate-900/95 dark:ring-slate-700">
        <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
          Nearby places
        </p>

        <p className="mt-1 text-[10px] font-bold text-slate-400">
          Within approximately{' '}
          {(
            nearbySearchRadius / 1000
          ).toFixed(1)}{' '}
          km
        </p>

        <div className="mt-3 space-y-2">
          <div className="flex items-center justify-between gap-4 text-xs font-bold text-slate-700 dark:text-slate-200">
            <span className="flex items-center gap-2">
              <span
                className="flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-black text-white ring-2 ring-white"
                style={{
                  backgroundColor:
                    propertyPinColor,
                }}
              >
                H
              </span>
              Properties
            </span>

            <span>
              {geocodedItems.length}
            </span>
          </div>

          {PLACE_CATEGORY_CONFIGS.map(
            (config) => (
              <div
                key={config.category}
                className="flex items-center justify-between gap-4 text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                <span className="flex items-center gap-2">
                  <span
                    className="flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-black text-white ring-2 ring-white"
                    style={{
                      backgroundColor:
                        config.color,
                    }}
                  >
                    {
                      config.markerLabel
                    }
                  </span>

                  {config.label}
                </span>

                <span>
                  {
                    placeCounts[
                      config.category
                    ]
                  }
                </span>
              </div>
            ),
          )}
        </div>
      </div>

      {/* Places error */}
      {placesError && (
        <div className="absolute right-5 top-5 z-[400] max-w-[300px] rounded-xl bg-red-50 px-4 py-3 text-xs font-bold text-red-700 shadow-xl ring-1 ring-red-200">
          {placesError}
        </div>
      )}

      {/* Loading status */}
      {(isGeocoding ||
        isLoadingBoundary ||
        isLoadingPlaces) && (
        <div className="absolute bottom-5 left-1/2 z-[400] -translate-x-1/2 rounded-full bg-slate-900/85 px-5 py-2 text-[10px] font-black uppercase tracking-widest text-white shadow-xl backdrop-blur">
          {isLoadingBoundary
            ? 'Loading community boundary…'
            : isGeocoding
              ? 'Mapping community listings…'
              : 'Loading nearby places…'}
        </div>
      )}
    </div>
  );
};