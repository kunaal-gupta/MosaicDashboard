import { useJsApiLoader } from '@react-google-maps/api';

// Every map and photo consumer must use identical loader options. Mixing library
// sets makes useLoadScript replace the SDK while existing map objects still live.
const LIBRARIES: ('marker' | 'places')[] = ['marker', 'places'];
const OPTIONS = {
  id: 'mosaic-google-maps-api',
  googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '',
  libraries: LIBRARIES,
  version: 'weekly',
};

export const useGoogleMapsApi = () => useJsApiLoader(OPTIONS);
