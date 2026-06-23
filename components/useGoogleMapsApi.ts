import { useEffect, useState } from 'react';

const GOOGLE_MAPS_SCRIPT_ID = 'mosaic-google-maps-api';
const GOOGLE_MAPS_SCRIPT_SRC = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '')}&v=weekly&loading=async`;

let googleMapsLoadPromise: Promise<void> | null = null;

const ensureGoogleMapsLibraries = async () => {
  if (!window.google?.maps) return;

  if (window.google.maps.importLibrary) {
    await Promise.all([
      window.google.maps.importLibrary('maps'),
      window.google.maps.importLibrary('marker'),
      window.google.maps.importLibrary('geocoding'),
    ]);
  }
};

const isGoogleMapsReady = () => Boolean(
  window.google?.maps?.Map &&
  window.google?.maps?.Marker &&
  window.google?.maps?.Geocoder
);

const loadGoogleMapsScript = () => {
  if (googleMapsLoadPromise) return googleMapsLoadPromise;

  googleMapsLoadPromise = new Promise<void>((resolve, reject) => {
    const resolveWhenReady = () => {
      ensureGoogleMapsLibraries()
        .then(() => {
          if (isGoogleMapsReady()) resolve();
          else reject(new Error('Google Maps core libraries failed to load'));
        })
        .catch(reject);
    };

    if (window.google?.maps) {
      resolveWhenReady();
      return;
    }

    const existingScript = document.getElementById(GOOGLE_MAPS_SCRIPT_ID) as HTMLScriptElement | null;

    if (existingScript) {
      existingScript.addEventListener('load', resolveWhenReady, { once: true });
      existingScript.addEventListener('error', () => reject(new Error('Google Maps failed to load')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.id = GOOGLE_MAPS_SCRIPT_ID;
    script.src = GOOGLE_MAPS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = resolveWhenReady;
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
        if (!cancelled) setIsLoaded(isGoogleMapsReady());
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
