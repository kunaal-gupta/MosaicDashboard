import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';

interface FilterMultiSelectProps {
  label: string;
  placeholder: string;
  options: string[];
  values: string[];
  onChange: (values: string[]) => void;
  accent?: 'emerald' | 'pink';
}

export const FilterMultiSelect: React.FC<FilterMultiSelectProps> = ({
  label,
  placeholder,
  options,
  values,
  onChange,
  accent = 'emerald',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const accentClasses = accent === 'pink'
    ? 'focus-visible:ring-pink-500/30 focus-visible:border-pink-500'
    : 'focus-visible:ring-emerald-500/30 focus-visible:border-emerald-500';
  const selectedClasses = accent === 'pink'
    ? 'bg-pink-50 text-pink-700 dark:bg-pink-500/15 dark:text-pink-200'
    : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200';

  useEffect(() => {
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, []);

  const toggle = (option: string) => {
    onChange(values.includes(option) ? values.filter(value => value !== option) : [...values, option]);
  };

  return (
    <div ref={containerRef} className="relative min-w-0">
      <label className="mb-2 block text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">{label}</label>
      <button
        type="button"
        onClick={() => setOpen(current => !current)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex min-h-12 w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-sm shadow-sm outline-none transition hover:border-slate-300 focus-visible:ring-4 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-slate-600 ${accentClasses}`}
      >
        <span className={`min-w-0 flex-1 truncate ${values.length ? 'font-semibold text-slate-800 dark:text-slate-100' : 'text-slate-400'}`}>
          {values.length === 0 ? placeholder : values.length === 1 ? values[0] : `${values.length} selected`}
        </span>
        {values.length > 0 && (
          <span
            role="button"
            tabIndex={0}
            aria-label={`Clear ${label}`}
            onClick={event => { event.stopPropagation(); onChange([]); }}
            onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); onChange([]); } }}
            className={`rounded-full p-1 ${selectedClasses}`}
          ><X className="h-3.5 w-3.5" /></span>
        )}
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute z-[1100] mt-2 w-full min-w-[220px] overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-slate-800">
          <div role="listbox" aria-multiselectable="true" className="max-h-56 overflow-y-auto overscroll-contain">
            {options.map(option => {
              const selected = values.includes(option);
              return (
                <button key={option} type="button" role="option" aria-selected={selected} onClick={() => toggle(option)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ${selected ? selectedClasses : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700/60'}`}>
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${selected ? 'border-transparent bg-current/10' : 'border-slate-300 dark:border-slate-600'}`}>{selected && <Check className="h-3.5 w-3.5" />}</span>
                  <span className="truncate font-medium">{option}</span>
                </button>
              );
            })}
            {options.length === 0 && <p className="px-3 py-4 text-center text-sm text-slate-400">No options available</p>}
          </div>
        </div>
      )}
    </div>
  );
};
