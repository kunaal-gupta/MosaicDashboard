import React, { useState } from 'react';
import { CarFront, Ruler, BedDouble } from 'lucide-react';

const dimensions = [
  { key: 'garageType', label: 'Garage types', Icon: CarFront },
  { key: 'floorArea', label: 'Floor area', Icon: Ruler },
  { key: 'beds', label: 'Bedrooms', Icon: BedDouble },
] as const;
const colors = ['#0d9488', '#7c3aed', '#0284c7', '#d97706', '#db2777', '#475569', '#65a30d'];

export function CommunityHomeProfileChart({ mix, status }: {
  mix?: Record<string, [string, number][]>;
  status?: string;
}) {
  const [dimension, setDimension] = useState<(typeof dimensions)[number]['key']>('garageType');
  const [highlight, setHighlight] = useState<string | null>(null);
  const groups = mix?.[dimension] ?? [];
  const total = groups.reduce((sum, [, count]) => sum + count, 0);
  const selected = groups.find(([name]) => name === highlight);
  const Icon = dimensions.find(item => item.key === dimension)!.Icon;
  const percentage = (count: number) => count > 0 && count / total * 100 < 1 ? '<1%' : `${Math.round(count / total * 100)}%`;
  return (
    <div id="community-budget" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 scroll-mt-24">
      <h3 className="flex items-center gap-2 font-semibold"><Icon size={18} className="text-emerald-600" />Community home profiles</h3>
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
      {total > 0 ? (
        <div className="grid items-center gap-4 sm:grid-cols-[160px_minmax(0,1fr)]">
          <div className="relative mx-auto h-40 w-40">
            <svg viewBox="0 0 120 120" className="h-full w-full" role="group" aria-label={`${dimensions.find(item => item.key === dimension)!.label} donut chart`}>
              <circle cx="60" cy="60" r="44" fill="none" strokeWidth="14" className="stroke-slate-100 dark:stroke-slate-800" />
              {groups.map(([name, count], index) => {
                const before = groups.slice(0, index).reduce((sum, [, n]) => sum + n, 0);
                return (
                  <circle key={name} role="button" tabIndex={0} aria-pressed={selected?.[0] === name}
                    aria-label={`${name}: ${count} homes, ${percentage(count)}`}
                    cx="60" cy="60" r="44" fill="none" stroke={colors[index % colors.length]}
                    strokeWidth={selected?.[0] === name ? 18 : 14}
                    strokeDasharray={`${count / total * 276.46} 276.46`} strokeDashoffset={-before / total * 276.46}
                    transform="rotate(-90 60 60)" onMouseEnter={() => setHighlight(name)} onFocus={() => setHighlight(name)}
                    onClick={() => setHighlight(highlight === name ? null : name)}
                    onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setHighlight(highlight === name ? null : name); } }}
                    className="cursor-pointer transition-[stroke-width] motion-reduce:transition-none">
                    <title>{name}: {count.toLocaleString()} homes · {percentage(count)}</title>
                  </circle>
                );
              })}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center" aria-live="polite">
              <strong className="text-2xl font-bold tabular-nums">{(selected?.[1] ?? total).toLocaleString()}</strong>
              <span className="mt-1 max-w-24 text-[10px] leading-4 text-slate-500 dark:text-slate-300">{selected?.[0] || 'Stored homes'}</span>
            </div>
          </div>
          <div className="max-h-56 space-y-1 overflow-auto pr-1">
            {groups.map(([name, count], index) => (
              <button key={name} type="button" aria-pressed={selected?.[0] === name}
                onClick={() => setHighlight(highlight === name ? null : name)} onMouseEnter={() => setHighlight(name)}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left text-xs transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500 dark:hover:bg-slate-800">
                <span className="inline-flex min-w-0 items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: colors[index % colors.length] }} /><span>{name}</span></span>
                <span className="shrink-0 tabular-nums text-slate-500 dark:text-slate-300">{count.toLocaleString()} · {percentage(count)}</span>
              </button>
            ))}
          </div>
        </div>
      ) : <p className="text-sm text-slate-600 dark:text-slate-300">{status || 'No home attributes have been recorded for this community yet.'}</p>}
      <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">All stored active, pending and sold homes across all dates. Each home counts once. Unspecified attributes stay visible.</p>
    </div>
  );
}
