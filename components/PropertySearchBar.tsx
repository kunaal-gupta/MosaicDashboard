import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowRight, Building2, MapPin, Search, X } from 'lucide-react';
import { InventoryItem, SalesItem } from '../types';

type SearchableProperty = InventoryItem | SalesItem;

interface PropertySearchBarProps {
  properties: SearchableProperty[];
  onSelect: (property: SearchableProperty) => void;
  onViewAll: (query: string) => void;
}

export const PropertySearchBar: React.FC<PropertySearchBarProps> = ({ properties, onSelect, onViewAll }) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputId = useId();
  const listId = useId();

  const matches = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (normalized.length < 2) return [];

    return properties.filter((property) =>
      [property.address, property.community, property.model, property.propertyStyle, property.propertyBuilder]
        .some((value) => String(value ?? '').toLowerCase().includes(normalized))
    ).slice(0, 6);
  }, [properties, query]);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  const selectProperty = (property: SearchableProperty) => {
    setQuery('');
    setOpen(false);
    onSelect(property);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const normalized = query.trim();
    if (!normalized) return;
    if (matches.length === 1) selectProperty(matches[0]);
    else {
      setOpen(false);
      onViewAll(normalized);
    }
  };

  const showResults = open && query.trim().length >= 2;

  return (
    <div ref={rootRef} className="relative mt-10 w-full max-w-3xl text-left">
      <div className="mb-3 flex items-center justify-between px-1">
        <label htmlFor={inputId} className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
          Find a property
        </label>
        <span className="hidden text-xs text-slate-500 dark:text-slate-400 sm:block">Address, community, builder or model</span>
      </div>
      <form onSubmit={submit} role="search" className="relative">
        <Search className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          id={inputId}
          type="search"
          value={query}
          autoComplete="off"
          aria-autocomplete="list"
          aria-controls={showResults ? listId : undefined}
          aria-expanded={showResults}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); }}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
          placeholder="Search properties..."
          className="h-16 w-full rounded-2xl border border-white/20 bg-white/95 pl-14 pr-28 text-base font-semibold text-slate-950 shadow-[0_18px_50px_-18px_rgba(15,23,42,0.55)] outline-none transition placeholder:font-normal placeholder:text-slate-400 hover:bg-white focus:border-emerald-400 focus:ring-4 focus:ring-emerald-400/20 dark:border-slate-700 dark:bg-slate-900/95 dark:text-white dark:hover:bg-slate-900"
        />
        {query ? (
          <button type="button" onClick={() => { setQuery(''); setOpen(false); }} aria-label="Clear property search" className="absolute right-20 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white">
            <X className="h-4 w-4" />
          </button>
        ) : null}
        <button type="submit" aria-label="Search all matching properties" className="absolute right-2 top-2 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-950 text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-emerald-600 focus:outline-none focus:ring-4 focus:ring-emerald-400/30 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400">
          <ArrowRight className="h-5 w-5" />
        </button>
      </form>

      {showResults && (
        <div id={listId} className="absolute left-0 right-0 top-[calc(100%+0.5rem)] z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl ring-1 ring-slate-950/5 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
          {matches.length ? (
            <ul className="max-h-[360px] overflow-y-auto p-2" role="listbox">
              {matches.map((property) => (
                <li key={property.id}>
                  <button type="button" role="option" onClick={() => selectProperty(property)} className="group flex w-full items-center gap-4 rounded-xl px-3 py-3 text-left transition hover:bg-emerald-50 focus:bg-emerald-50 focus:outline-none dark:hover:bg-emerald-500/10 dark:focus:bg-emerald-500/10">
                    <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition group-hover:bg-emerald-100 group-hover:text-emerald-700 dark:bg-slate-800 dark:text-slate-300 dark:group-hover:bg-emerald-500/15 dark:group-hover:text-emerald-300"><Building2 className="h-5 w-5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{property.address}</span>
                      <span className="mt-1 flex items-center gap-1 truncate text-xs text-slate-500 dark:text-slate-400"><MapPin className="h-3 w-3 flex-none" />{property.community}{property.model ? ` · ${property.model}` : ''}{property.propertyBuilder ? ` · ${property.propertyBuilder}` : ''}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 flex-none text-slate-300 transition group-hover:translate-x-1 group-hover:text-emerald-500" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="px-5 py-6 text-center">
              <p className="text-sm font-semibold">No quick matches found</p>
              <button type="button" onClick={() => { setOpen(false); onViewAll(query.trim()); }} className="mt-2 text-xs font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400">Open advanced property search →</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
