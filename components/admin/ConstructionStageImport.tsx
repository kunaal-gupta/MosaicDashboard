import React, { useState } from 'react';

type ImportRow = {
  sheet: string; rowNumber: number; project: string; description: string; stageLabel: string;
  community: string; blockLot: string; address: string; stage: number | null;
  currentStage: number | null; propertyId: string | null; transactionId: string | null;
  expectedVersion: string | null; status: string; message: string;
};
type Preview = { fileName: string; rows: ImportRow[]; ignoredSheets: string[] };
const headers = () => ({ Authorization: `Bearer ${localStorage.getItem('mozaic_token') || ''}` });
const response = async (result: Response) => {
  const body = await result.json();
  if (!result.ok) throw new Error(body.error || 'Import request failed');
  return body;
};

export const ConstructionStageImport = ({ onApplied }: { onApplied: () => Promise<void> }) => {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [applied, setApplied] = useState(false);
  const ready = preview?.rows.flatMap((row, index) => row.status === 'Ready' ? [index] : []) ?? [];
  const previewFile = async () => {
    if (!file) return;
    setBusy(true); setError(''); setSuccess(''); setPreview(null); setSelected([]); setApplied(false);
    try {
      const form = new FormData(); form.append('file', file);
      const data: Preview = await fetch('/api/admin-data/construction-stages/preview', { method: 'POST', headers: headers(), body: form }).then(response);
      setPreview(data);
      setSelected(data.rows.flatMap((row, index) => row.status === 'Ready' ? [index] : []));
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not preview workbook'); }
    finally { setBusy(false); }
  };
  const apply = async () => {
    if (!preview || !selected.length || applied) return;
    setBusy(true); setError('');
    try {
      const result = await fetch('/api/admin-data/construction-stages/apply', {
        method: 'POST', headers: { ...headers(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: selected.map(index => preview.rows[index]) })
      }).then(response);
      setApplied(true); setSelected([]);
      setSuccess(`Updated ${result.updated} ${result.updated === 1 ? 'property' : 'properties'}. Construction stages and possession are saved.`);
      await onApplied();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not apply stages'); }
    finally { setBusy(false); }
  };
  const panel = 'rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900';
  const button = 'rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50';
  return <div className="space-y-5">
    <section className={panel}>
      <h2 className="text-lg font-bold text-slate-900 dark:text-white">Construction Stage Import</h2>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Upload your Excel price sheet to update stages for existing inventory properties. Review matches before saving.</p>
      <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        <p><strong>Project (column A):</strong> resolves the community, e.g. Glenridding Ravine Townhomes → Glenridding Ravine.</p>
        <p><strong>Description (column B):</strong> U 10-09, 34 Cheval Close → block/lot 10-09 and address 34 Cheval Close.</p>
        <p><strong>Current Stage:</strong> Initial → 1; Completed → 20; Stage1–Stage20 → the corresponding stage.</p>
        <p>Each match requires the community, block/lot, and address. Unmatched, invalid, duplicate, and ambiguous rows are excluded. Unchanged stages keep their weekly timer. Changed stages start a new seven-day timer and update possession. Buildbase possession is preserved.</p>
      </div>
      <div className="mt-5 flex flex-wrap items-end gap-3">
        <label className="flex min-w-0 flex-col gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">Excel workbook (.xlsx, up to 10 MB)
          <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={busy} onChange={event => {
            setFile(event.target.files?.[0] ?? null); setPreview(null); setSelected([]); setError(''); setSuccess(''); setApplied(false);
          }} className="max-w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 dark:file:bg-slate-700 dark:file:text-white" />
        </label>
        <button type="button" disabled={!file || busy} onClick={previewFile} className={button}>{busy ? 'Processing…' : 'Preview matches'}</button>
      </div>
    </section>
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200">{error}</p>}
    {success && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{success}</p>}
    {preview && <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><h3 className="font-bold text-slate-900 dark:text-white">{preview.fileName}</h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{preview.rows.length} rows · {ready.length} ready · {preview.rows.filter(row => row.status === 'Unchanged').length} unchanged · {preview.rows.filter(row => !['Ready', 'Unchanged'].includes(row.status)).length} excluded</p>
        </div>
        <button type="button" disabled={busy || applied || !selected.length} onClick={apply} className={button}>{applied ? 'Import complete' : `Apply ${selected.length} selected ${selected.length === 1 ? 'update' : 'updates'}`}</button>
      </div>
      {!!preview.ignoredSheets.length && <p className="mt-3 text-sm text-slate-500">Sheets without Project, Description, and Current Stage columns were ignored: {preview.ignoredSheets.join(', ')}.</p>}
      {!ready.length && <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">No stage changes are ready to apply. Review the row details below.</p>}
      <div className="mt-4 max-h-[65vh] overflow-auto rounded-xl border border-slate-200 dark:border-slate-700">
        <table className="w-full text-left text-sm text-slate-700 dark:text-slate-200">
          <thead className="sticky top-0 bg-slate-100 text-xs uppercase dark:bg-slate-800"><tr>
            <th className="p-3"><input aria-label="Select all ready rows" type="checkbox" disabled={busy || applied || !ready.length} checked={ready.length > 0 && selected.length === ready.length} onChange={event => setSelected(event.target.checked ? ready : [])} /></th>
            {['Sheet / Row', 'Project → Community', 'Block / Lot', 'Address', 'Current → Import', 'Result'].map(label => <th key={label} className="p-3 whitespace-nowrap">{label}</th>)}
          </tr></thead>
          <tbody>{preview.rows.map((row, index) => <tr key={`${row.sheet}-${row.rowNumber}`} className="border-t border-slate-100 dark:border-slate-800">
            <td className="p-3"><input aria-label={`Select ${row.address || `row ${row.rowNumber}`}`} type="checkbox" disabled={busy || applied || row.status !== 'Ready'} checked={selected.includes(index)} onChange={event => setSelected(prev => event.target.checked ? [...prev, index] : prev.filter(value => value !== index))} /></td>
            <td className="p-3 whitespace-nowrap">{row.sheet} / {row.rowNumber}</td>
            <td className="p-3"><p>{row.project}</p><p className="font-semibold">→ {row.community}</p></td>
            <td className="p-3 whitespace-nowrap">{row.blockLot || '—'}</td>
            <td className="p-3 min-w-48">{row.address || row.description}</td>
            <td className="p-3 whitespace-nowrap">{row.currentStage ?? 'Unassigned'} → {row.stage ?? 'Invalid'}<p className="text-xs text-slate-500">{row.stageLabel}</p></td>
            <td className="min-w-64 p-3"><span className={`font-semibold ${row.status === 'Ready' ? 'text-emerald-700 dark:text-emerald-400' : row.status === 'Unchanged' ? '' : 'text-amber-700 dark:text-amber-400'}`}>{row.status}</span><p className="mt-1 text-xs">{row.message}</p></td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>}
  </div>;
};
