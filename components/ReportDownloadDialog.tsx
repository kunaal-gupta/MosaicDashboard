import React, { useEffect, useState } from 'react';

export type ReportDataScope = 'all' | 'filtered';
export type ReportLayout = 'list' | 'tiles';

interface ReportDownloadDialogProps {
  open: boolean;
  filteredCount: number;
  allCount: number;
  accent?: 'emerald' | 'pink';
  onClose: () => void;
  onDownload: (scope: ReportDataScope, layout: ReportLayout) => void;
}

export const ReportDownloadDialog: React.FC<ReportDownloadDialogProps> = ({
  open, filteredCount, allCount, accent = 'emerald', onClose, onDownload,
}) => {
  const [scope, setScope] = useState<ReportDataScope>('filtered');
  const [layout, setLayout] = useState<ReportLayout>('list');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  const active = accent === 'pink' ? 'border-pink-500 bg-pink-50 text-pink-800 dark:bg-pink-500/10 dark:text-pink-200' : 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200';
  const button = accent === 'pink' ? 'bg-pink-600 hover:bg-pink-700 focus:ring-pink-400' : 'bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-400';

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center bg-slate-950/35 px-4 pt-24 backdrop-blur-[2px]" role="presentation" onMouseDown={onClose}>
      <section role="dialog" aria-modal="true" aria-labelledby="report-download-title" onMouseDown={(event) => event.stopPropagation()} className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/70 bg-white shadow-[0_24px_70px_rgba(15,23,42,0.28)] dark:border-slate-700 dark:bg-slate-900">
        <div className="h-1 bg-gradient-to-r from-emerald-400 via-sky-500 to-pink-500" />
        <div className="p-5">
          <div className="flex items-start justify-between gap-4">
            <div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Export report</p><h2 id="report-download-title" className="mt-1 text-lg font-black text-slate-950 dark:text-white">Choose what to download</h2></div>
            <button type="button" onClick={onClose} aria-label="Close download options" className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800">✕</button>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setScope('filtered')} className={`rounded-xl border p-3 text-left transition ${scope === 'filtered' ? active : 'border-slate-200 hover:border-slate-400 dark:border-slate-700'}`}><span className="block text-sm font-black">Filtered data</span><span className="mt-1 block text-xs opacity-70">{filteredCount.toLocaleString()} properties</span></button>
            <button type="button" onClick={() => setScope('all')} className={`rounded-xl border p-3 text-left transition ${scope === 'all' ? active : 'border-slate-200 hover:border-slate-400 dark:border-slate-700'}`}><span className="block text-sm font-black">All data</span><span className="mt-1 block text-xs opacity-70">{allCount.toLocaleString()} properties</span></button>
          </div>
          <div className="mt-5"><p className="mb-2 text-xs font-black uppercase tracking-wider text-slate-500">PDF format</p><div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"><button type="button" onClick={() => setLayout('list')} className={`rounded-lg px-4 py-2.5 text-sm font-bold transition ${layout === 'list' ? 'bg-white text-slate-950 shadow-sm dark:bg-slate-700 dark:text-white' : 'text-slate-500'}`}>List view</button><button type="button" onClick={() => setLayout('tiles')} className={`rounded-lg px-4 py-2.5 text-sm font-bold transition ${layout === 'tiles' ? 'bg-white text-slate-950 shadow-sm dark:bg-slate-700 dark:text-white' : 'text-slate-500'}`}>Tiles view</button></div></div>
          <div className="mt-6 flex justify-end gap-3"><button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">Cancel</button><button type="button" onClick={() => onDownload(scope, layout)} className={`${button} rounded-lg px-5 py-2.5 text-sm font-black text-white shadow-lg focus:outline-none focus:ring-2 focus:ring-offset-2`}>Download PDF</button></div>
        </div>
      </section>
    </div>
  );
};

export const ReportGenerationLoader = ({ label = 'Preparing your professional report…' }: { label?: string }) => (
  <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/45 px-4 backdrop-blur-sm" role="status" aria-live="polite">
    <div className="flex items-center gap-4 rounded-2xl border border-white/70 bg-white px-6 py-5 shadow-[0_24px_70px_rgba(15,23,42,0.3)] dark:border-slate-700 dark:bg-slate-900"><span className="relative flex h-10 w-10 items-center justify-center"><span className="absolute h-10 w-10 animate-ping rounded-full bg-emerald-400/25" /><span className="h-8 w-8 animate-spin rounded-full border-[3px] border-slate-200 border-t-emerald-500" /></span><div><p className="font-black text-slate-950 dark:text-white">Creating PDF</p><p className="text-xs text-slate-500">{label}</p></div></div>
  </div>
);
