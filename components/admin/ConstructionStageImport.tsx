import React, { useCallback, useEffect, useState } from 'react';

const fields = [
  ['stageLabel', 'Stage'],
  ['saleStatus', 'Status'],
  ['newListPrice', 'List price'],
  ['notes', 'Notes'],
] as const;
type Cell = typeof fields[number][0];
type RowFilter = 'all' | 'changed' | 'unchanged';
type Comparison = { field: string; before: string | number | null; after: string | number | null; changed: boolean };
type ImportRow = Partial<Record<Cell, string>> & {
  description: string;
  sheet?: string;
  rowNumber?: number;
  propertyId?: string;
  community: string;
  blockLot: string;
  address: string;
  matchedAddress: string | null;
  status: string;
  message: string;
  changes: Comparison[];
  expectedVersion?: string | null;
};
type Preview = { fileName: string; rows: ImportRow[]; unaffectedRows: ImportRow[]; ignoredSheets: string[] };
type ImportLog = { id: string; fileName: string; actorId: string; importedAt: string; updated: number; added: number };
type LogDetail = { propertyId: string; address: string; community: string; action: string; changes: Comparison[] };

const endpoint = '/api/admin-data/construction-stages';
const headers = () => ({ Authorization: `Bearer ${localStorage.getItem('mozaic_token') || ''}` });
const request = async (path: string, options?: RequestInit) => {
  const result = await fetch(endpoint + path, { ...options, headers: { ...headers(), ...options?.headers } });
  if (!result.ok) {
    const body = await result.json().catch(() => null);
    throw new Error(body?.error || 'Variance Sheet request failed');
  }
  return result.json();
};
const post = (path: string, data: unknown) => request(path, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
});
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Variance Sheet request failed';
const money = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 2 });
const formatValue = (field: string, value: string | number | null) =>
  value == null ? '—' : field === 'List price' && typeof value === 'number' ? money.format(value) : value;

const changedText = 'text-emerald-700 dark:text-emerald-400';
const FieldValues = ({ comparison, proposed, edited }: { comparison: Comparison; proposed?: React.ReactNode; edited?: boolean }) => (
  <div className="min-w-28 space-y-2 whitespace-pre-line break-words">
    <div>
      <p className="text-xs text-slate-500 dark:text-slate-400">Original</p>
      <p className="text-slate-950 dark:text-slate-100">{formatValue(comparison.field, comparison.before)}</p>
    </div>
    <div>
      <p className="text-xs text-slate-500 dark:text-slate-400">Proposed</p>
      <div className={comparison.changed || edited ? changedText : 'text-slate-950 dark:text-slate-100'}>
        {proposed ?? <p className="font-semibold">{formatValue(comparison.field, comparison.after)}</p>}
      </div>
    </div>
    <p className={comparison.changed || edited ? `text-xs font-medium ${changedText}` : 'text-xs text-slate-500 dark:text-slate-400'}>
      {edited ? 'Edited' : comparison.changed ? 'Changed' : 'Unchanged'}
    </p>
  </div>
);

const editableRow = (row: ImportRow) => ['Ready', 'New property', 'Unchanged', 'Invalid', 'Unmatched', 'No transaction'].includes(row.status);
const changedRow = (row: ImportRow) => ['Ready', 'New property'].includes(row.status);
const unchangedRow = (row: ImportRow) => ['Unchanged', 'Not in sheet'].includes(row.status);
const rowOrder = (row: ImportRow) => changedRow(row) ? 0 : unchangedRow(row) ? 2 : 1;

const rowAction = (row: ImportRow, selected: boolean, saved: boolean, applied: boolean) => {
  if (unchangedRow(row)) return 'No change';
  if (!changedRow(row)) return row.status;
  const isNew = row.status === 'New property';
  if (applied) return saved ? (isNew ? 'Added' : 'Updated') : 'Skipped';
  return selected ? (isNew ? 'Add new' : 'Update') : 'Skip';
};

const panel = 'rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900';
const button = 'rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50';
const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800';

export const ConstructionStageImport = ({ onApplied }: { onApplied: () => Promise<void> }) => {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [edits, setEdits] = useState<Record<number, Partial<Record<Cell, string>>>>({});
  const [editing, setEditing] = useState<{ index: number; cell: Cell } | null>(null);
  const [filter, setFilter] = useState<RowFilter>('all');
  const [selected, setSelected] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [savedRows, setSavedRows] = useState<number[] | null>(null);
  const applied = savedRows !== null;
  const [logs, setLogs] = useState<ImportLog[] | null>(null);
  const [logError, setLogError] = useState('');
  const [openedLog, setOpenedLog] = useState<string | null>(null);
  const [logDetails, setLogDetails] = useState<Record<string, LogDetail[]>>({});
  const dirty = Object.keys(edits).length > 0;
  const readyCount = preview?.rows.filter(row => row.status === 'Ready').length ?? 0;
  const visibleRows = (preview ? [...preview.rows, ...preview.unaffectedRows] : []).map((row, index) => ({ row, index }))
    .filter(({ row }) => filter === 'all' || (filter === 'changed' ? changedRow(row) : unchangedRow(row)))
    .sort((a, b) => rowOrder(a.row) - rowOrder(b.row));
  const ready = visibleRows.flatMap(({ row, index }) => row.status === 'Ready' ? [index] : []);
  const visibleIndexes = new Set(visibleRows.map(({ index }) => index));
  const hiddenSelected = selected.filter(index => !visibleIndexes.has(index)).length;
  const newCount = preview?.rows.filter(row => row.status === 'New property').length ?? 0;
  const unaffected = preview?.unaffectedRows.length ?? 0;
  const unchanged = preview?.rows.filter(row => row.status === 'Unchanged').length ?? 0;

  const loadLogs = useCallback(async () => {
    setLogError('');
    try { setLogs(await request('/logs')); }
    catch (err) { setLogError(errorText(err)); }
  }, []);
  useEffect(() => { void loadLogs(); }, [loadLogs]);

  const openLog = async (id: string) => {
    setOpenedLog(openedLog === id ? null : id);
    if (openedLog === id || logDetails[id]) return;
    setLogError('');
    try {
      const details: LogDetail[] = await request(`/logs/${id}`);
      setLogDetails(current => ({ ...current, [id]: details }));
    } catch (err) {
      setOpenedLog(current => current === id ? null : current);
      setLogError(errorText(err));
    }
  };

  const resetPreview = () => {
    setPreview(null);
    setFilter('all');
    setSelected([]);
    setEdits({});
    setEditing(null);
    setSavedRows(null);
    setError('');
    setSuccess('');
  };

  const previewFile = async () => {
    if (!file) return;
    resetPreview();
    setBusy(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const data: Preview = await request('/preview', { method: 'POST', body: form });
      setPreview(data);
      setSelected(data.rows.flatMap((row, index) => changedRow(row) ? [index] : []));
    } catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  };

  const reviewEdits = async () => {
    if (!preview || !dirty) return;
    setBusy(true);
    setError('');
    try {
      const { rows, unaffectedRows }: Pick<Preview, 'rows' | 'unaffectedRows'> = await post('/preview-edits', {
        rows: preview.rows.map((row, index) => {
          const edit = edits[index];
          // An edited effective price replaces either workbook price column.
          return edit?.newListPrice !== undefined ? { ...row, ...edit, listPrice: '' } : { ...row, ...edit };
        }),
      });
      setSelected(previous => {
        const selectedBefore = new Set(previous);
        return rows.flatMap((row, index) => {
          const before = preview.rows[index];
          if (row.status === 'New property') return before.status !== 'New property' || selectedBefore.has(index) ? [index] : [];
          const keep = row.status === 'Ready' && row.expectedVersion === before.expectedVersion &&
            (before.status === 'Ready' ? selectedBefore.has(index) : Boolean(edits[index]));
          return keep ? [index] : [];
        });
      });
      setPreview({ ...preview, rows, unaffectedRows });
      setEdits({});
      setEditing(null);
    } catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  };

  const apply = async () => {
    if (!preview || !selected.length || applied || dirty) return;
    setBusy(true);
    setError('');
    try {
      const { updated, added } = await post('/apply', {
        fileName: preview.fileName, rows: selected.map(index => preview.rows[index]),
      });
      setSavedRows(selected);
      setSelected([]);
      setEditing(null);
      setSuccess(`Import saved. ${updated} updated · ${added} added.`);
      await Promise.all([onApplied(), loadLogs()]);
    } catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  };

  const selectRow = (index: number, checked: boolean) => setSelected(previous =>
    checked ? [...new Set([...previous, index])] : previous.filter(value => value !== index));

  return <div className="space-y-5">
    <section className={panel}>
      <h2 className="text-lg font-bold text-slate-900 dark:text-white">Variance Sheet</h2>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Upload an Excel workbook to review construction stages, sale status, list prices and property notes.</p>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Available imports as Active and Conditional imports as Pending. New List Price takes priority when filled in. Blank cells leave saved values unchanged.</p>
      <div className="mt-5 flex flex-wrap items-end gap-3">
        <label className="flex min-w-0 flex-col gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">Excel workbook (.xlsx, up to 10 MB)
          <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={busy} onChange={event => {
            setFile(event.target.files?.[0] ?? null);
            resetPreview();
          }} className="max-w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 dark:file:bg-slate-700 dark:file:text-white" />
        </label>
        <button type="button" disabled={!file || busy} onClick={previewFile} className={button}>{busy && !preview ? 'Processing…' : 'Preview workbook'}</button>
      </div>
    </section>

    {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200">{error}</p>}
    {success && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{success}</p>}
    {preview && <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-slate-900 dark:text-white">{preview.fileName}</h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{readyCount} changed · {newCount} new · {unchanged} unchanged in workbook · {unaffected} Rohit Homes lots absent · {preview.rows.length - readyCount - newCount - unchanged} need attention</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {dirty && <button type="button" disabled={busy} onClick={reviewEdits} className={button}>Review edited cells</button>}
          <button type="button" disabled={busy || applied || dirty || !selected.length} onClick={apply} className={button}>{applied ? 'Import complete' : `Apply ${selected.length} selected`}</button>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm font-medium">
          Show
          <select className={input} value={filter} onChange={event => { setFilter(event.target.value as RowFilter); setEditing(null); }}>
            <option value="all">All rows</option>
            <option value="changed">Rows with changes</option>
            <option value="unchanged">Unchanged rows</option>
          </select>
        </label>
        {hiddenSelected > 0 && <p className="text-sm text-slate-500">{hiddenSelected} selected outside this filter will also be applied.</p>}
      </div>
      {!!preview.ignoredSheets.length && <p className="mt-3 text-sm text-slate-500">Skipped sheets without supported headers ({preview.ignoredSheets.join(', ')}).</p>}
      {dirty && <p role="status" className="mt-3 text-sm text-amber-800 dark:text-amber-300">Review your edited cells to refresh the matches and comparisons before applying.</p>}
      {visibleRows.length === 0 && <p className="mt-3 text-sm text-slate-500">No rows match this filter.</p>}
      <div className="mt-4 max-h-[65vh] overflow-auto rounded-xl border border-slate-200 dark:border-slate-700">
        <table className="w-full text-left text-sm text-slate-700 dark:text-slate-200">
          <thead className="sticky top-0 bg-slate-100 text-xs uppercase dark:bg-slate-800"><tr>
            <th className="p-3">
              <label className="flex items-center gap-2 whitespace-nowrap">
                <input type="checkbox" disabled={busy || applied || dirty || !ready.length}
                  checked={ready.length > 0 && ready.every(index => selected.includes(index))}
                  onChange={event => setSelected(previous => event.target.checked
                    ? [...new Set([...previous, ...ready])] : previous.filter(index => !ready.includes(index)))} />
                Select updates
              </label>
            </th>
            {['Property', 'Stage', 'Status', 'List price', 'Notes', 'Import action'].map(label => <th key={label} className="whitespace-nowrap p-3">{label}</th>)}
          </tr></thead>
          <tbody>{visibleRows.map(({ row, index }) => (
            <tr key={row.status === 'Not in sheet' ? `inventory-${row.propertyId}` : `${row.sheet}-${row.rowNumber}`} className="border-t border-slate-100 align-top dark:border-slate-800">
              <td className="p-3">
                {row.status === 'New property' ? <select aria-label={`Import choice for ${row.address}`} className={input} disabled={busy || applied || dirty} value={selected.includes(index) ? 'add' : 'skip'}
                  onChange={event => selectRow(index, event.target.value === 'add')}>
                  <option value="skip">Skip</option><option value="add">Add</option>
                </select> : row.status === 'Ready' && <input aria-label={`Select update for ${row.matchedAddress || row.address || row.blockLot}`} type="checkbox" disabled={busy || applied || dirty} checked={selected.includes(index)} onChange={event => selectRow(index, event.target.checked)} />}
              </td>
              <td className="min-w-48 p-3">
                <p className="font-semibold">{row.matchedAddress || row.address || row.description || 'Missing description'}</p>
                <p>{row.community} {row.blockLot && `· ${row.blockLot}`}</p>
                <p className="mt-1 text-xs text-slate-500">{row.status === 'Not in sheet' ? 'Inventory only' : `${row.sheet} · Row ${row.rowNumber}`}</p>
              </td>
              {fields.map(([cell, field]) => {
                const comparison = row.changes.find(change => change.field === field);
                const draft = edits[index]?.[cell];
                const label = `Proposed ${field.toLowerCase()} for ${row.community}, lot ${row.blockLot}`;
                const isEditing = editing?.index === index && editing.cell === cell;
                const editProps = {
                  className: input,
                  disabled: busy,
                  value: draft ?? comparison?.after ?? '',
                  'aria-label': label,
                  onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                    const value = event.target.value;
                    setEdits(previous => ({ ...previous, [index]: { ...previous[index], [cell]: value } }));
                  },
                  onBlur: () => setEditing(null),
                };
                const proposedText = draft === undefined ? formatValue(field, comparison?.after ?? null)
                  : !draft.trim() ? formatValue(field, comparison?.before ?? null) : draft;
                let proposed: React.ReactNode;
                if (!applied && editableRow(row)) {
                  proposed = isEditing
                    ? (cell === 'notes' ? <textarea {...editProps} rows={3} autoFocus /> : <input {...editProps} autoFocus />)
                    : <button type="button" aria-label={`Edit ${label}`} disabled={busy} onClick={() => setEditing({ index, cell })}
                        className="w-full rounded-md border border-dashed border-slate-300 px-2 py-1 text-left font-semibold hover:border-emerald-600 dark:border-slate-600">
                        {proposedText}
                      </button>;
                }
                return <td key={cell} className={`p-3 ${cell === 'notes' ? 'min-w-48 max-w-80' : 'min-w-32'}`}>
                  {comparison && <FieldValues comparison={comparison} proposed={proposed} edited={draft !== undefined} />}
                </td>;
              })}
              <td className="min-w-52 p-3">
                <p className={`font-semibold ${changedRow(row) && (savedRows ?? selected).includes(index) ? changedText : ''}`}>
                  {edits[index] ? 'Edited' : rowAction(row, selected.includes(index), Boolean(savedRows?.includes(index)), applied)}
                </p>
                {(!applied || !changedRow(row)) && <p className="mt-1 text-xs">{row.message}</p>}
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </section>}

    <section className={panel}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Import log</h2>
        <button type="button" onClick={loadLogs} className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">Refresh</button>
      </div>
      {logError && <p role="alert" className="mt-3 text-sm text-rose-700 dark:text-rose-300">{logError}</p>}
      {!logError && !logs && <p className="mt-3 text-sm text-slate-500">Loading import log…</p>}
      {logs?.length === 0 && <p className="mt-3 text-sm text-slate-500">No Variance Sheet imports have been recorded yet.</p>}
      <ul className="mt-3 divide-y divide-slate-200 dark:divide-slate-700">
        {logs?.map(log => <li key={log.id} className="py-3">
          <button type="button" aria-expanded={openedLog === log.id} onClick={() => openLog(log.id)} className="flex w-full flex-wrap items-center justify-between gap-2 text-left text-sm">
            <span className="font-semibold">{log.fileName}</span>
            <span className="text-slate-500 dark:text-slate-400">{new Date(log.importedAt).toLocaleString()} · {log.updated} updated · {log.added} added</span>
          </button>
          {openedLog === log.id && <div className="mt-3 space-y-2">
            {!logDetails[log.id] && <p className="text-sm text-slate-500">Loading changes…</p>}
            {logDetails[log.id]?.map(detail => <div key={detail.propertyId} className="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-800">
              <p className="font-semibold">{detail.address} · {detail.community} · {detail.action}</p>
              <dl className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {detail.changes.map(comparison => <div key={comparison.field}>
                  <dt className="font-medium">{comparison.field}</dt>
                  <dd><FieldValues comparison={comparison} /></dd>
                </div>)}
              </dl>
            </div>)}
          </div>}
        </li>)}
      </ul>
    </section>
  </div>;
};
