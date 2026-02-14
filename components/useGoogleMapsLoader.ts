import { Libraries, useJsApiLoader } from '@react-google-maps/api';

const GOOGLE_MAPS_LOADER_ID = 'google-map-script';
const GOOGLE_MAPS_LIBRARIES: Libraries = ['drawing'];

export const useGoogleMapsLoader = () => {
  return useJsApiLoader({
    id: GOOGLE_MAPS_LOADER_ID,
    googleMapsApiKey: (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY || '',
    libraries: GOOGLE_MAPS_LIBRARIES
  });
};
