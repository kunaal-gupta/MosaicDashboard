import type {CommunityChartFilters,ChartFilterKey} from "../backend/shared/communityChartFilters";
import { orderHomeProfileGroups } from "./utils/homeProfileOrder";
import React, { useState } from 'react';
import { CarFront, Ruler, BedDouble } from 'lucide-react';

const dimensions = [
  { key: 'garageType', label: 'Garage types', Icon: CarFront },
  { key: 'floorArea', label: 'Floor area', Icon: Ruler },
  { key: 'beds', label: 'Bedrooms', Icon: BedDouble },
] as const;
const colors = ['#0d9488', '#7c3aed', '#0284c7', '#d97706', '#db2777', '#475569', '#65a30d'];

export function CommunityHomeProfileChart({ mix, status, baselineMix, filters, onFilterToggle }: {
  mix?: Record<string, [string, number][]>;
  status?: string;
  baselineMix?: Record<string,[string,number][]>;
  filters?: CommunityChartFilters;
  onFilterToggle?: (key:ChartFilterKey,value:string)=>void;
}) {
  const [dimension, setDimension] = useState<(typeof dimensions)[number]['key']>('garageType');
  const [valueMode, setValueMode] = useState<'count' | 'percent'>('count');
  const [highlight, setHighlight] = useState<string | null>(null);
  const source=baselineMix?.[dimension] ?? mix?.[dimension] ?? [];
  const groups = orderHomeProfileGroups(source.map(([name])=>[name,mix?.[dimension]?.find(([key])=>key===name)?.[1] ?? 0]), dimension);
  const total = groups.reduce((sum, [, count]) => sum + count, 0);
  const selected = groups.find(([name]) => name === highlight);
  const Icon = dimensions.find(item => item.key === dimension)!.Icon;
  const percentage = (count: number) => total > 0 && count > 0 && count / total * 100 < 1 ? '<1%' : `${total > 0 ? Math.round(count / total * 100) : 0}%`;
  const formatValue = (count: number) => valueMode === 'percent' ? percentage(count) : count.toLocaleString();
  return (
    <div id="community-budget" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 scroll-mt-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-semibold"><Icon size={18} className="text-emerald-600" />Community home profiles</h3>
        <div role="group" aria-label="Chart value display" className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {([['count', 'Count'], ['percent', '%']] as const).map(([mode, label]) => (
            <button key={mode} type="button" aria-pressed={valueMode === mode}
              aria-label={mode === 'count' ? 'Show home counts' : 'Show percentages'}
              onClick={() => setValueMode(mode)}
              className={`rounded-md px-3 py-1 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500 ${valueMode === mode ? 'bg-white text-emerald-800 shadow-sm dark:bg-slate-700 dark:text-emerald-200' : 'text-slate-600 dark:text-slate-300'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Explore garage types, floor areas and bedroom counts across stored homes.</p>
      <div className="my-4 flex flex-wrap gap-2" role="group" aria-label="Home profile dimension">
        {dimensions.map(({ key, label }) => (
          <button key={key} type="button" aria-pressed={dimension === key}
            onClick={() => { setDimension(key); setHighlight(null); }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500 ${dimension === key ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>
            {label}
          </button>
        ))}
      </div>
      {status && groups.length > 0 && <p role="status" className="mb-3 text-xs text-slate-500 dark:text-slate-400">{status}</p>}
      {groups.length > 0 ? (
        <div className="grid items-center gap-4 sm:grid-cols-[160px_minmax(0,1fr)]">
          <div className="relative mx-auto h-40 w-40">
            <svg viewBox="0 0 120 120" className="h-full w-full" role="group" aria-label={`${dimensions.find(item => item.key === dimension)!.label} donut chart`}>
              <circle cx="60" cy="60" r="44" fill="none" strokeWidth="14" className="stroke-slate-100 dark:stroke-slate-800" />
              {groups.map(([name, count], index) => {
                const before = groups.slice(0, index).reduce((sum, [, n]) => sum + n, 0);
                return (
                  <circle key={name} role="button" tabIndex={0} aria-pressed={filters?.[dimension].includes(name) ?? selected?.[0] === name}
                    aria-label={`${name}: ${formatValue(count)}${valueMode === 'count' ? ' homes' : ''}`}
                    cx="60" cy="60" r="44" fill="none" stroke={colors[index % colors.length]}
                    strokeWidth={filters?.[dimension].includes(name) || selected?.[0] === name ? 18 : 14}
                    strokeDasharray={`${count / Math.max(1,total) * 276.46} 276.46`} strokeDashoffset={-before / Math.max(1,total) * 276.46}
                    transform="rotate(-90 60 60)" onMouseEnter={() => setHighlight(name)} onFocus={() => setHighlight(name)}
                    onClick={() => {setHighlight(highlight === name ? null : name);onFilterToggle?.(dimension,name);}}
                    onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setHighlight(highlight === name ? null : name);onFilterToggle?.(dimension,name); } }}
                    className="cursor-pointer transition-[stroke-width] motion-reduce:transition-none">
                    <title>{name}: {formatValue(count)}{valueMode === 'count' ? ' homes' : ''}</title>
                  </circle>
                );
              })}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center" aria-live="polite">
              <strong className="text-2xl font-bold tabular-nums">{formatValue(selected?.[1] ?? total)}</strong>
              <span className="mt-1 max-w-24 text-[10px] leading-4 text-slate-500 dark:text-slate-300">{selected?.[0] || 'Stored homes'}</span>
            </div>
          </div>
          <div className="community-chart-legend max-h-56 space-y-1 overflow-auto pr-1">
            {groups.map(([name, count], index) => (
              <button key={name} type="button" aria-pressed={filters?.[dimension].includes(name) ?? selected?.[0] === name}
                onClick={() => {setHighlight(highlight === name ? null : name);onFilterToggle?.(dimension,name);}} onMouseEnter={() => setHighlight(name)}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left text-xs transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500 dark:hover:bg-slate-800 ${filters?.[dimension].includes(name) ? 'bg-emerald-50 ring-1 ring-emerald-200 dark:bg-emerald-950 dark:ring-emerald-800' : ''}`}>
                <span className="inline-flex min-w-0 items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: colors[index % colors.length] }} /><span>{name}</span></span>
                <span className="shrink-0 tabular-nums text-slate-500 dark:text-slate-300">{formatValue(count)}</span>
              </button>
            ))}
          </div>
        </div>
      ) : <p className="text-sm text-slate-600 dark:text-slate-300">{status || 'No home attributes have been recorded for this community yet.'}</p>}
      {groups.length > 0 && total === 0 && !status && <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">No homes match these chart filters. Remove a filter or clear all to broaden the results.</p>}
      <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">Stored active, pending and sold homes matching the chart filters. Each home counts once. Unspecified attributes stay visible.</p>
    </div>
  );
}
