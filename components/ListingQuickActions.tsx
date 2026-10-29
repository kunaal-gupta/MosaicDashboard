import React from 'react';
import { Bookmark, ExternalLink, MapPin } from 'lucide-react';
import type { InventoryItem } from '../types';
import { listingAddress } from './utils/listingAddress';

export function ListingQuickActions({ item, isHotlisted, onToggleHotlist }: {
  item: InventoryItem;
  isHotlisted?: boolean;
  onToggleHotlist?: () => void;
}) {
  const address = listingAddress(item);
  const button = 'mt-3 flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900';
  return (
    <>
      {address && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`} target="_blank" rel="noopener noreferrer" className={`${button} border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800`}><MapPin aria-hidden="true" className="h-4 w-4" />View on Google Maps<ExternalLink aria-hidden="true" className="h-3.5 w-3.5" /></a>}
      {onToggleHotlist && <button type="button" onClick={onToggleHotlist} aria-pressed={Boolean(isHotlisted)} aria-label={isHotlisted ? 'Remove from hotlist' : 'Add to hotlist'} className={`${button} ${isHotlisted ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200' : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'}`}><Bookmark aria-hidden="true" className={`h-4 w-4 ${isHotlisted ? 'fill-current' : ''}`} />{isHotlisted ? 'In hotlist' : 'Add to hotlist'}</button>}
    </>
  );
}
