import { useEffect, useState } from 'react';
import type { ListingMedia } from '../../backend/services/listingMedia';
export type { ListingMedia } from '../../backend/services/listingMedia';
export const normalizeMediaName = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
const cache = new Map<string, { expires: number; promise: Promise<ListingMedia> }>();
export function loadListingGallery(model: string, interior?: string | null, builder?: string | null) {
  const key = JSON.stringify([normalizeMediaName(model), normalizeMediaName(interior || ''), normalizeMediaName(builder || '')]);
  const previous = cache.get(key);
  if (previous && previous.expires > Date.now()) return previous.promise;
  const promise = fetch(
    `/api/inventory/model-gallery?${new URLSearchParams({ model, interior: interior || '', builder: builder || '' })}`
  )
    .then(async (response) => {
      if (!response.ok) throw new Error('Photos are temporarily unavailable.');
      const data = await response.json();
      if (!Array.isArray(data.galleries)) throw new Error('Photos are temporarily unavailable.');
      return data as ListingMedia;
    })
    .catch((error) => {
      cache.delete(key);
      throw error;
    });
  cache.set(key, { promise, expires: Date.now() + 120000 });
  return promise;
}
export function useListingGallery(model?: string | null, interior?: string | null, builder?: string | null) {
  const requestedKey = JSON.stringify([model || '', interior || '', builder || '']);
  const [state, setState] = useState<{
    forModel?: string | null;
    data: ListingMedia | null;
    loading: boolean;
    error: string;
  }>({ forModel: requestedKey, data: null, loading: !!model, error: '' });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setState({ forModel: requestedKey, data: null, loading: !!model, error: '' });
    if (model)
      loadListingGallery(model, interior, builder)
        .then((data) => {
          if (active) setState({ forModel: requestedKey, data, loading: false, error: '' });
        })
        .catch((error) => {
          if (active)
            setState({ forModel: requestedKey, data: null, loading: false, error: error.message });
        });
    return () => {
      active = false;
    };
  }, [model, interior, builder, revision]);
  return {
    ...state,
    data: state.forModel === requestedKey ? state.data : null,
    loading: state.forModel === requestedKey ? state.loading : !!model,
    error: state.forModel === requestedKey ? state.error : '',
    reload: () => {
      if (model)
        cache.delete(
          JSON.stringify([normalizeMediaName(model), normalizeMediaName(interior || ''), normalizeMediaName(builder || '')])
        );
      setRevision((value) => value + 1);
    }
  };
}
