import { useJsApiLoader, type Libraries } from '@react-google-maps/api';

const GOOGLE_MAPS_SCRIPT_ID = 'mosaic-google-maps-api';
const GOOGLE_MAPS_LIBRARIES: Libraries = ['drawing'];

export const useGoogleMapsApi = () => {
  return useJsApiLoader({
    id: GOOGLE_MAPS_SCRIPT_ID,
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '',
    libraries: GOOGLE_MAPS_LIBRARIES,
  });
};
