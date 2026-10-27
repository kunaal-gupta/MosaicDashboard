import React from 'react';
import { ExternalLink, FileText } from 'lucide-react';

export function FloorPlanPdf({ url, address }: { url?: string | null; address: string }) {
  if (!url?.trim()) return null;
  let source: string;
  let original: string;
  try {
    const parsed = new URL(url, window.location.origin);
    if (!['https:', 'http:'].includes(parsed.protocol)) return null;
    original = parsed.href;
    source = original;
    if (parsed.hostname === 'drive.google.com') {
      const id = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/)?.[1] || parsed.searchParams.get('id');
      if (id && /^[a-zA-Z0-9_-]+$/.test(id)) source = `https://drive.google.com/file/d/${id}/preview`;
    }
  } catch {
    return null;
  }
  return (
    <section aria-label="Floor plan PDF" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6">
        <h2 className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight"><FileText className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />Floor plan</h2>
        <a href={original} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">Open PDF <ExternalLink className="h-3.5 w-3.5" /></a>
      </div>
      <iframe key={source} src={source} title={`${address} floor-plan PDF`} loading="lazy" className="w-full border-0 bg-slate-100 dark:bg-slate-800" style={{ height: 'min(75vh, 850px)', minHeight: 400 }} />
      <p className="px-5 py-3 text-xs text-slate-500 sm:px-6">If the document does not display, use Open PDF to view it in a new tab.</p>
    </section>
  );
}
