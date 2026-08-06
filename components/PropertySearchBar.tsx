import React, { useMemo, useRef, useState, useEffect } from 'react';
import { InventoryItem, SalesItem } from '../types';

type SearchableProperty = InventoryItem | SalesItem;

interface PropertySearchBarProps {
  properties: SearchableProperty[];
  onSelect: (property: SearchableProperty) => void;
  onViewAll: (query: string) => void;
  embedded?: boolean;
}

export const PropertySearchBar: React.FC<PropertySearchBarProps> = ({ properties, onSelect, onViewAll, embedded = false }) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const matches = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (normalized.length < 2) return [];

    return properties.filter((property) =>
      [property.address, property.community, property.model, property.propertyStyle, property.propertyBuilder]
        .some((value) => String(value ?? '').toLowerCase().includes(normalized))
    ).slice(0, 7);
  }, [properties, query]);

  useEffect(() => {
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, []);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (matches[0]) onSelect(matches[0]);
    else if (query.trim()) onViewAll(query.trim());
    setOpen(false);
  };

  return (
    <div className={embedded ? 'relative z-40 mb-10 w-full' : 'relative z-40 border-b border-slate-200/80 bg-white/95 px-4 py-3 shadow-sm backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/95'} ref={rootRef}>
      <form onSubmit={submit} className={embedded ? 'mx-auto max-w-3xl' : 'mx-auto max-w-4xl'} role="search">
        <label htmlFor="global-property-search" className="sr-only">Search properties</label>
        <div className="group relative">
          <svg className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-4.35-4.35m1.1-5.4a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" /></svg>
          <input id="global-property-search" type="search" autoComplete="off" value={query} onFocus={() => setOpen(true)} onChange={(event) => { setQuery(event.target.value); setOpen(true); }} placeholder="Search by address, community, builder or model…" className="h-12 w-full rounded-2xl border border-slate-200 bg-slate-50 pl-12 pr-28 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:border-slate-600 dark:focus:border-emerald-400 dark:focus:bg-slate-900" />
          <span className="pointer-events-none absolute right-4 top-1/2 hidden -translate-y-1/2 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 sm:block dark:border-slate-700 dark:bg-slate-800">Live search</span>
        </div>
      </form>

      {open && query.trim().length >= 2 && (
        <div className={`absolute top-[calc(100%-4px)] mx-auto overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl ring-1 ring-slate-950/5 dark:border-slate-700 dark:bg-slate-900 dark:ring-white/10 ${embedded ? 'left-0 right-0 max-w-3xl' : 'left-4 right-4 max-w-4xl'}`}>
          {matches.length ? (
            <ul className="max-h-[min(420px,60vh)] overflow-y-auto py-2" role="listbox">
              {matches.map((property) => (
                <li key={property.id}>
                  <button type="button" onClick={() => { onSelect(property); setQuery(''); setOpen(false); }} className="flex w-full items-center gap-4 px-4 py-3 text-left transition hover:bg-emerald-50 focus:bg-emerald-50 focus:outline-none dark:hover:bg-emerald-500/10 dark:focus:bg-emerald-500/10">
                    <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">⌂</span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-slate-900 dark:text-white">{property.address}</span><span className="block truncate text-xs text-slate-500 dark:text-slate-400">{property.community}{property.model ? ` · ${property.model}` : ''}{property.propertyBuilder ? ` · ${property.propertyBuilder}` : ''}</span></span>
                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">View →</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <div className="px-5 py-6 text-center text-sm text-slate-500 dark:text-slate-400">No live matches. Press Enter to open advanced search.</div>}
        </div>
      )}
    </div>
  );
};
