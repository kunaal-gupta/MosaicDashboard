import React from 'react';
import { ExternalLink, Play } from 'lucide-react';

export function VirtualTour({ url, address }: { url?: string | null; address: string }) {
  if (!url?.trim()) return null;
  let source: string;
  try {
    const parsed = new URL(url, window.location.origin);
    if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password) return null;
    source = parsed.href;
  } catch {
    return null;
  }
  return (
    <section aria-label="3D virtual tour" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6">
        <h2 className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight"><Play className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />3D virtual tour</h2>
        <a href={source} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">Open tour <ExternalLink className="h-3.5 w-3.5" /></a>
      </div>
      <iframe key={source} src={source} title={`${address} 3D virtual tour`} loading="lazy" allow="fullscreen; xr-spatial-tracking; accelerometer; gyroscope" allowFullScreen className="w-full border-0 bg-slate-100 dark:bg-slate-800" style={{ height: 'min(70vh, 720px)', minHeight: 400 }} />
      <p className="px-5 py-3 text-xs text-slate-500 sm:px-6">If the tour does not display, use Open tour to view it in a new tab.</p>
    </section>
  );
}
