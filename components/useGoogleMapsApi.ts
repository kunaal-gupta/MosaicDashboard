import { useEffect, useState } from 'react';

const GOOGLE_MAPS_SCRIPT_ID = 'mosaic-google-maps-api';
const GOOGLE_MAPS_SCRIPT_SRC = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '')}&v=weekly&libraries=drawing&loading=async`;

let googleMapsLoadPromise: Promise<void> | null = null;

const ensureDrawingLibrary = async () => {
  if (window.google?.maps?.drawing?.DrawingManager) return;

  if (window.google?.maps?.importLibrary) {
    await window.google.maps.importLibrary('drawing');
  }
};

const loadGoogleMapsScript = () => {
  if (googleMapsLoadPromise) return googleMapsLoadPromise;

  googleMapsLoadPromise = new Promise<void>((resolve, reject) => {
    if (window.google?.maps) {
      ensureDrawingLibrary().then(resolve).catch(reject);
      return;
    }

    const existingScript = document.getElementById(GOOGLE_MAPS_SCRIPT_ID) as HTMLScriptElement | null;

    if (existingScript) {
      existingScript.addEventListener('load', () => ensureDrawingLibrary().then(resolve).catch(reject), { once: true });
      existingScript.addEventListener('error', () => reject(new Error('Google Maps failed to load')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.id = GOOGLE_MAPS_SCRIPT_ID;
    script.src = GOOGLE_MAPS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => ensureDrawingLibrary().then(resolve).catch(reject);
    script.onerror = () => reject(new Error('Google Maps failed to load'));

    document.head.appendChild(script);
  });

  return googleMapsLoadPromise;
};

export const useGoogleMapsApi = () => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState<Error | undefined>();

  useEffect(() => {
    let cancelled = false;

    loadGoogleMapsScript()
      .then(() => {
        if (!cancelled) setIsLoaded(Boolean(window.google?.maps?.drawing?.DrawingManager));
      })
      .catch((error) => {
        if (!cancelled) setLoadError(error instanceof Error ? error : new Error('Google Maps failed to load'));
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { isLoaded, loadError };
};
