import { useGuestSearch } from "./api/useAnonymousUsage";
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowRight, Building2, MapPin, Search, X } from 'lucide-react';
import { InventoryItem, SalesItem } from '../types';

type SearchableProperty = InventoryItem | SalesItem;

interface PropertySearchBarProps {
  properties: SearchableProperty[];
  onSelect: (property: SearchableProperty) => void;
  onViewAll: (matches: SearchableProperty[], query: string) => void;
}

export const propertyMatchesQuery = (property: SearchableProperty, query: string) => {
  const searchableValues = Object.values(property).flatMap((value) => {
    if (value == null) return [];
    if (typeof value === 'object') return Object.values(value).map(String);
    return [String(value)];
  });

  return searchableValues.some((value) => value.toLowerCase().includes(query));
};

const formatFieldLabel = (field: string) => field
  .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
  .replace(/[_-]+/g, ' ')
  .replace(/\b\w/g, (letter) => letter.toUpperCase());

const getMatchedDetail = (property: SearchableProperty, query: string) => {
  for (const [field, rawValue] of Object.entries(property)) {
    if (rawValue == null) continue;
    const values = typeof rawValue === 'object' ? Object.values(rawValue).map(String) : [String(rawValue)];
    const value = values.find((candidate) => candidate.toLowerCase().includes(query.toLowerCase()));
    if (value) return { label: formatFieldLabel(field), value };
  }
  return null;
};

const HighlightedText: React.FC<{ text: string; query: string }> = ({ text, query }) => {
  const normalized = query.trim();
  if (!normalized) return <>{text}</>;

  const parts = text.split(new RegExp(`(${normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
  return <>{parts.map((part, index) => part.toLowerCase() === normalized.toLowerCase() ? (
    <mark key={`${part}-${index}`} className="rounded bg-amber-200 px-0.5 font-extrabold text-slate-950 ring-1 ring-amber-300 dark:bg-[#ccff00] dark:ring-[#ccff00]">{part}</mark>
  ) : <React.Fragment key={`${part}-${index}`}>{part}</React.Fragment>)}</>;
};

export const PropertySearchBar: React.FC<PropertySearchBarProps> = ({ properties, onSelect, onViewAll }) => {
  const [query, setQuery] = useState('');
  useGuestSearch(query);
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const [popup,setPopup]=useState({above:false,height:420});
  const inputId = useId();
  const listId = useId();

  const matches = useMemo(() => {
    const normalized = debouncedQuery.trim().toLowerCase();
    if (normalized.length < 1) return [];

    return properties.filter((property) => propertyMatchesQuery(property, normalized));
  }, [properties, debouncedQuery]);

  useEffect(() => {
    const normalized = query.trim();
    if (!normalized) {
      setDebouncedQuery('');
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const timer = window.setTimeout(() => {
      setDebouncedQuery(normalized);
      setIsSearching(false);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query]);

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
    setOpen(false);
    const currentMatches = properties.filter((property) => propertyMatchesQuery(property, normalized.toLowerCase()));
    onViewAll(currentMatches, normalized);
  };

  const showResults = open && query.trim().length >= 1;

  useEffect(()=>{
    if(!showResults)return;
    const position=()=>{const rect=rootRef.current?.getBoundingClientRect();if(!rect)return;const viewportBottom=(window.visualViewport?.height||window.innerHeight)+(window.visualViewport?.offsetTop||0);const below=viewportBottom-rect.bottom-16;const above=rect.top-96;const opensAbove=below<300&&above>below;setPopup({above:opensAbove,height:Math.max(100,Math.min(420,opensAbove?above:below))});};
    position();window.addEventListener('resize',position);window.addEventListener('scroll',position,true);window.visualViewport?.addEventListener('resize',position);
    return()=>{window.removeEventListener('resize',position);window.removeEventListener('scroll',position,true);window.visualViewport?.removeEventListener('resize',position);};
  },[showResults]);
  return (
    <div ref={rootRef} className={`relative mt-10 w-full max-w-3xl text-left ${showResults ? 'z-[70]' : 'z-10'}`}>
      <div className="mb-3 flex items-center justify-between px-1">
        <label htmlFor={inputId} className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
          Find a property
        </label>
        <span className="hidden text-xs text-slate-500 dark:text-slate-400 sm:block">Search every property detail</span>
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
          placeholder="Search address, price, status, builder, model, or any detail..."
          className={`h-16 w-full text-ellipsis [&::-webkit-search-cancel-button]:hidden rounded-2xl border border-white/20 bg-white/95 pl-14 ${query ? "pr-36" : "pr-16 sm:pr-36"} text-base font-semibold text-slate-950 shadow-[0_18px_50px_-18px_rgba(15,23,42,0.55)] outline-none transition placeholder:font-normal placeholder:text-slate-400 hover:bg-white focus:border-emerald-400 focus:ring-4 focus:ring-emerald-400/20 dark:border-slate-700 dark:bg-slate-900/95 dark:text-white dark:hover:bg-slate-900`}
        />
        {isSearching ? <span className="absolute right-20 top-1/2 h-5 w-5 -translate-y-1/2 animate-spin rounded-full border-2 border-slate-300 border-t-emerald-500" role="status" aria-label="Searching properties" /> : null}
        {query ? (
          <button type="button" onClick={() => { setQuery(''); setOpen(false); }} aria-label="Clear property search" className={`absolute top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white ${isSearching ? 'right-28' : 'right-20'}`}>
            <X className="h-4 w-4" />
          </button>
        ) : null}
        <button type="submit" aria-label="Search all matching properties" className="absolute right-2 top-2 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-950 text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-emerald-600 focus:outline-none focus:ring-4 focus:ring-emerald-400/30 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400">
          <ArrowRight className="h-5 w-5" />
        </button>
      </form>

      {showResults && (
        <div id={listId} style={{...(popup.above?{bottom:"calc(100% + 0.5rem)"}:{top:"calc(100% + 0.5rem)"}),maxHeight:popup.height}} className="absolute left-0 right-0 z-[80] overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl ring-1 ring-slate-950/5 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
          {isSearching ? (
            <div className="flex items-center justify-center gap-3 px-5 py-8 text-sm font-semibold text-slate-500 dark:text-slate-300"><span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-emerald-500" />Searching all property details…</div>
          ) : matches.length ? (
            <>
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3 dark:border-slate-800">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">{matches.length.toLocaleString()} matched {matches.length === 1 ? 'property' : 'properties'}</span>
              <button type="button" onClick={() => { setOpen(false); onViewAll(matches, query.trim()); }} className="text-xs font-bold text-emerald-600 transition hover:text-emerald-700 dark:text-emerald-400">View all matches →</button>
            </div>
            <ul style={{maxHeight:Math.max(48,popup.height-56)}} className="overflow-y-auto overscroll-contain p-2 [scrollbar-gutter:stable]" role="listbox">
              {matches.map((property, index) => {
                const matchedDetail = getMatchedDetail(property, query.trim());
                return (
                <li key={property.id}>
                  <button type="button" role="option" onClick={() => selectProperty(property)} className="group flex w-full items-center gap-4 rounded-xl px-3 py-3 text-left transition hover:bg-emerald-50 focus:bg-emerald-50 focus:outline-none dark:hover:bg-emerald-500/10 dark:focus:bg-emerald-500/10">
                    <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition group-hover:bg-emerald-100 group-hover:text-emerald-700 dark:bg-slate-800 dark:text-slate-300 dark:group-hover:bg-emerald-500/15 dark:group-hover:text-emerald-300"><Building2 className="h-5 w-5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold"><HighlightedText text={property.address || `Property ${index + 1}`} query={query} /></span>
                      <span className="mt-1 flex items-center gap-1 truncate text-xs text-slate-500 dark:text-slate-400"><MapPin className="h-3 w-3 flex-none" /><HighlightedText text={`${property.community}${property.model ? ` · ${property.model}` : ''}${property.propertyBuilder ? ` · ${property.propertyBuilder}` : ''}`} query={query} /></span>
                      {matchedDetail && ![property.address, property.community, property.model, property.propertyBuilder].some((value) => String(value ?? '').toLowerCase().includes(query.trim().toLowerCase())) ? (
                        <span className="mt-1 block truncate text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">Matched {matchedDetail.label}: <HighlightedText text={matchedDetail.value} query={query} /></span>
                      ) : null}
                    </span>
                    <ArrowRight className="h-4 w-4 flex-none text-slate-300 transition group-hover:translate-x-1 group-hover:text-emerald-500" />
                  </button>
                </li>
                );
              })}
            </ul>
            </>
          ) : (
            <div className="px-5 py-6 text-center">
              <p className="text-sm font-semibold">No quick matches found</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Try another address, price, status, builder, model, or property detail.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
