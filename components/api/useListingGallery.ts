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
function load(model: string) {
  const key = normalizeMediaName(model);
  const previous = cache.get(key);
  if (previous && previous.expires > Date.now()) return previous.promise;
  const promise = fetch(`/api/inventory/model-gallery?${new URLSearchParams({ model })}`)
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
export function useListingGallery(model?: string | null) {
  const [state, setState] = useState<{
    forModel?: string | null;
    data: ListingMedia | null;
    loading: boolean;
    error: string;
  }>({ forModel: model, data: null, loading: !!model, error: '' });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setState({ forModel: model, data: null, loading: !!model, error: '' });
    if (model)
      load(model)
        .then((data) => {
          if (active) setState({ forModel: model, data, loading: false, error: '' });
        })
        .catch((error) => {
          if (active)
            setState({ forModel: model, data: null, loading: false, error: error.message });
        });
    return () => {
      active = false;
    };
  }, [model, revision]);
  return {
    ...state,
    data: state.forModel === model ? state.data : null,
    loading: state.forModel === model ? state.loading : !!model,
    error: state.forModel === model ? state.error : '',
    reload: () => {
      if (model) cache.delete(normalizeMediaName(model));
      setRevision((value) => value + 1);
    }
  };
}
