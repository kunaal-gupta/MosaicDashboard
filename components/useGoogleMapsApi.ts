import { useEffect, useState } from 'react';
import { useJsApiLoader, type Libraries } from '@react-google-maps/api';

const GOOGLE_MAPS_SCRIPT_ID = 'mosaic-google-maps-api';
const GOOGLE_MAPS_LIBRARIES: Libraries = ['drawing'];

export const useGoogleMapsApi = () => {
  const { isLoaded, loadError } = useJsApiLoader({
    id: GOOGLE_MAPS_SCRIPT_ID,
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '',
    libraries: GOOGLE_MAPS_LIBRARIES,
  });
  const [isDrawingLoaded, setIsDrawingLoaded] = useState(false);

  useEffect(() => {
    if (!isLoaded) {
      setIsDrawingLoaded(false);
      return;
    }

    if (window.google?.maps?.drawing?.DrawingManager) {
      setIsDrawingLoaded(true);
      return;
    }

    let cancelled = false;
    window.google?.maps?.importLibrary?.('drawing')
      .then(() => {
        if (!cancelled) setIsDrawingLoaded(Boolean(window.google?.maps?.drawing?.DrawingManager));
      })
      .catch(() => {
        if (!cancelled) setIsDrawingLoaded(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isLoaded]);

  return {
    isLoaded: isLoaded && isDrawingLoaded,
    loadError,
  };
};
