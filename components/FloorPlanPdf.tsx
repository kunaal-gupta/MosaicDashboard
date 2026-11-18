import React, { useState } from 'react';
import { ExternalLink, FileText } from 'lucide-react';

export function FloorPlanPdf({ url, address, loadOnRequest = false }: {
  url?: string | null;
  address: string;
  loadOnRequest?: boolean;
}) {
  const [requestedSource, setRequestedSource] = useState<string>();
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
      if (id && /^[a-zA-Z0-9_-]+$/.test(id)) {
        const preview = new URL(`https://drive.google.com/file/d/${id}/preview`);
        const resourceKey = parsed.searchParams.get('resourcekey');
        if (resourceKey) preview.searchParams.set('resourcekey', resourceKey);
        source = preview.href;
      }
    }
  } catch {
    return null;
  }
  const showPreview = !loadOnRequest || requestedSource === source;
  const previewUrl = new URL(source);
  const storedPdf = previewUrl.origin === window.location.origin &&
    (previewUrl.pathname.startsWith('/api/inventory/floor-plan-pdf/') ||
      /^\/uploads\/.*\.pdf$/i.test(previewUrl.pathname));
  const drivePreview = previewUrl.hostname === 'drive.google.com' && /\/preview$/.test(previewUrl.pathname);
  return (
    <section aria-label="Floor plan PDF" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6">
        <h2 className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight"><FileText className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />Floor plan</h2>
        {(!loadOnRequest || storedPdf || drivePreview) && (
          <a href={loadOnRequest ? source : original} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">Open PDF <ExternalLink className="h-3.5 w-3.5" /></a>
        )}
      </div>
      {showPreview ? (
        <iframe key={source} src={source} title={`${address} floor-plan PDF`} loading="lazy"
          sandbox={loadOnRequest && !storedPdf ? (drivePreview ? 'allow-scripts allow-same-origin' : '') : undefined}
          className="w-full border-0 bg-slate-100 dark:bg-slate-800" style={{ height: 'min(75vh, 850px)', minHeight: 400 }} />
      ) : (
        <button type="button" onClick={() => setRequestedSource(source)} className="m-5 mt-0 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white sm:mx-6">
          Preview floor plan
        </button>
      )}
    </section>
  );
}
