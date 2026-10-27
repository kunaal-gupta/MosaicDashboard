import React, { useId, useRef, useState } from 'react';
import { FileText, Play } from 'lucide-react';
import { FloorPlanPdf } from './FloorPlanPdf';
import { VirtualTour } from './VirtualTour';

const usableUrl = (value?: string | null) => {
  if (!value?.trim()) return undefined;
  try {
    const url = new URL(value, window.location.origin);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
};

export function ListingMediaViewer({ floorPlanUrl, tourUrl, address }: {
  floorPlanUrl?: string | null;
  tourUrl?: string | null;
  address: string;
}) {
  const id = useId();
  const [selection, setSelection] = useState<'plan' | 'tour'>('plan');
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const plan = usableUrl(floorPlanUrl);
  const tour = usableUrl(tourUrl);
  if (!plan && !tour) return null;
  if (!plan) return <VirtualTour url={tour} address={address} />;
  if (!tour) return <FloorPlanPdf url={plan} address={address} />;
  const tabs = [
    { key: 'plan' as const, label: 'Floor Plan', icon: FileText },
    { key: 'tour' as const, label: '3D Tour', icon: Play }
  ];
  return (
    <div className="space-y-3">
      <div role="tablist" aria-label="Property floor plan and virtual tour" className="inline-flex gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
        {tabs.map(({ key, label, icon: Icon }, index) => <button
          key={key}
          ref={element => { buttons.current[index] = element; }}
          id={`${id}-${key}-tab`}
          role="tab"
          type="button"
          aria-selected={selection === key}
          aria-controls={`${id}-${key}-panel`}
          tabIndex={selection === key ? 0 : -1}
          onClick={() => setSelection(key)}
          onKeyDown={event => {
            let next: number;
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') next = 1 - index;
            else if (event.key === 'Home') next = 0;
            else if (event.key === 'End') next = 1;
            else return;
            event.preventDefault();
            setSelection(tabs[next].key);
            buttons.current[next]?.focus();
          }}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${selection === key ? 'bg-white text-emerald-800 shadow-sm dark:bg-slate-900 dark:text-emerald-300' : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'}`}
        ><Icon className="h-4 w-4" />{label}</button>)}
      </div>
      <div id={`${id}-plan-panel`} role="tabpanel" aria-labelledby={`${id}-plan-tab`} hidden={selection !== 'plan'} tabIndex={0}>
        {selection === 'plan' && <FloorPlanPdf url={plan} address={address} />}
      </div>
      <div id={`${id}-tour-panel`} role="tabpanel" aria-labelledby={`${id}-tour-tab`} hidden={selection !== 'tour'} tabIndex={0}>
        {selection === 'tour' && <VirtualTour url={tour} address={address} />}
      </div>
    </div>
  );
}
