import React from 'react';
import { ExternalLink, MapPin } from 'lucide-react';
import type { InventoryItem } from '../types';
import { listingAddress } from './utils/listingAddress';

export function ListingAddressRow({ item }: { item: InventoryItem }) {
  const address = listingAddress(item);
  if (!address) return null;
  const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  return (
    <div className="mt-5 border-t border-slate-200 pt-5 dark:border-slate-700">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Property address</p>
      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-2 rounded-md text-sm font-semibold leading-6 text-emerald-700 underline decoration-emerald-300 underline-offset-4 transition hover:text-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-emerald-300 dark:hover:text-emerald-200" aria-label={`${address} — open Google Maps in a new tab`}>
        <MapPin className="mt-1 h-4 w-4 shrink-0" /><span>{address}</span><ExternalLink className="mt-1 h-4 w-4 shrink-0" />
      </a>
    </div>
  );
}
