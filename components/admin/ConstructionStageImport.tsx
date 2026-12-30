import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, BadgeCheck, Check, ChevronDown, CirclePlus, FileSpreadsheet, ListChecks, Pencil, RefreshCw, Search, TriangleAlert, Upload, X } from 'lucide-react';

const fields = [
  ['stageLabel', 'Stage'],
  ['saleStatus', 'Status'],
  ['newListPrice', 'List price'],
  ['notes', 'Notes'],
] as const;
type Cell = typeof fields[number][0];
type Comparison = { field: string; before: string | number | null; after: string | number | null; changed: boolean };
type ImportRow = Partial<Record<Cell, string>> & {
  description: string;
  listPrice?: string;
  sheet?: string;
  rowNumber?: number;
  propertyId: string | null;
  community: string;
  blockLot: string;
  address: string;
  matchedAddress: string | null;
  status: string;
  message: string;
  caution: string | null;
  choice: string | null;
  changes: Comparison[];
  expectedVersion: string | null;
};
type PreviewRows = { rows: ImportRow[]; soldRows: ImportRow[]; unaffectedRows: ImportRow[] };
type Preview = PreviewRows & { fileName: string; ignoredSheets: string[]; otherLots: unknown[] };
type ImportLog = { id: string; fileName: string; actorId: string; importedAt: string; updated: number; added: number; sold: number };
type LogDetail = { propertyId: string; address: string; community: string; action: string; changes: Comparison[] };

// `index` is the position in preview.rows, which edits refer to. Inventory-only rows have none.
type Entry = { key: string; index: number | null; row: ImportRow };
type ActionGroup = 'update' | 'add' | 'sold';
type Group = ActionGroup | 'choose' | 'attention' | 'unchanged';

const actionGroups: ActionGroup[] = ['update', 'add', 'sold'];
const groupOrder: Group[] = ['choose', ...actionGroups, 'attention', 'unchanged'];
const groups: Record<Group, { title: string; rule: string; done: string; icon: React.ElementType; tone: string }> = {
  choose: { title: 'Choose a row', rule: 'Listed more than once with different data. The lowest price is selected, or the first row if prices match.', done: '', icon: ListChecks,
    tone: 'bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300' },
  update: { title: 'Update listings', rule: 'In the workbook and on Radar', done: 'Updated', icon: RefreshCw,
    tone: 'bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300' },
  add: { title: 'Add new listings', rule: 'In the workbook, not on Radar', done: 'Added', icon: CirclePlus,
    tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' },
  sold: { title: 'Mark as sold', rule: 'On Radar, not in the workbook', done: 'Marked sold', icon: BadgeCheck,
    tone: 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300' },
  attention: { title: 'Needs attention', rule: 'Cannot be imported until fixed', done: '', icon: TriangleAlert,
    tone: 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300' },
  unchanged: { title: 'No change', rule: 'Already up to date or off the market', done: '', icon: Check,
    tone: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
};
const outcomeOf = (row: ImportRow): Group => {
  switch (row.status) {
    case 'Ready': return 'update';
    case 'New property': return 'add';
    case 'Mark sold': return 'sold';
    case 'Unchanged':
    case 'Repeated':
    case 'Not in sheet': return 'unchanged';
    default: return 'attention';
  }
};
const groupOf = (row: ImportRow): Group => row.choice ? 'choose' : outcomeOf(row);
const editableRow = (row: ImportRow) => ['Ready', 'New property', 'Unchanged', 'Invalid', 'Unmatched', 'No transaction'].includes(row.status);
const isAction = (row: ImportRow) => actionGroups.includes(outcomeOf(row) as ActionGroup);
// Choosing the row that already matches Radar is a valid way to settle a lot.
const choosable = (row: ImportRow) => isAction(row) || row.status === 'Unchanged';
const rowKey = (index: number) => `row-${index}`;
const inventoryKey = (row: ImportRow) => `inventory-${row.propertyId}`;
const entriesOf = (preview: PreviewRows): Entry[] => [
  ...preview.rows.map((row, index) => ({ key: rowKey(index), index, row })),
  ...[...preview.soldRows, ...preview.unaffectedRows].map(row => ({ key: inventoryKey(row), index: null, row })),
];
const preselected = (row: ImportRow) => isAction(row) && !row.caution && !row.choice;
const rowName = (row: ImportRow) => row.matchedAddress || row.address || row.description || 'Missing description';
const byChoice = (entries: Entry[]) => {
  const lots = new Map<string, Entry[]>();
  for (const entry of entries) lots.set(entry.row.choice!, [...(lots.get(entry.row.choice!) ?? []), entry]);
  return [...lots.values()];
};
const priceOf = (row: ImportRow) => {
  const price = row.changes.find(change => change.field === 'List price')?.after;
  return typeof price === 'number' ? price : Infinity;
};
// Strictly lower wins, so the first workbook row is kept when prices match.
const lowestPriced = (lot: Entry[]) => lot.filter(({ row }) => choosable(row) && !row.caution)
  .reduce<Entry | null>((best, entry) => !best || priceOf(entry.row) < priceOf(best.row) ? entry : best, null);
const defaultChoices = (entries: Entry[]) => byChoice(entries.filter(({ row }) => row.choice)).flatMap(lot => lowestPriced(lot)?.key ?? []);
const blankInWorkbook = (row: ImportRow, cell: Cell) =>
  !(cell === 'newListPrice' ? row.newListPrice?.trim() || row.listPrice?.trim() : row[cell]?.trim());
const differences = (rows: ImportRow[]) => {
  const differs = (read: (row: ImportRow) => unknown) => new Set(rows.map(row => String(read(row) ?? '').trim().toLowerCase())).size > 1;
  return [
    ...(differs(row => row.address) ? ['Address'] : []),
    ...fields.flatMap(([, field]) => differs(row => row.changes.find(change => change.field === field)?.after) ? [field] : []),
  ];
};
const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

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
// A backend that was not restarted after an update omits the sold listings.
const checkPreview = <T extends PreviewRows>(data: T): T => {
  if (!Array.isArray(data.soldRows) || data.rows.some(row => row.choice === undefined)) throw new Error('The Radar backend is running an older version. Restart it, then upload the workbook again.');
  return data;
};
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Variance Sheet request failed';
const money = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const formatValue = (field: string, value: string | number | null) => {
  if (value == null || value === '') return '—';
  if (typeof value !== 'number') return value;
  return field === 'List price' ? money.format(value) : field === 'Stage' ? `Stage ${value}` : String(value);
};

const panel = 'rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900';
const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900';
const button = `inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;
const secondaryButton = `inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 ${focusRing}`;
const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100';
const checkbox = 'h-4 w-4 shrink-0 accent-emerald-700';
const muted = 'text-slate-500 dark:text-slate-400';
const rowGrid = 'lg:grid lg:grid-cols-[1.25rem_minmax(9rem,1.3fr)_minmax(8rem,.9fr)_minmax(8rem,.9fr)_minmax(9.5rem,1fr)_minmax(10rem,1.6fr)] lg:gap-x-4';

const GroupIcon = ({ group }: { group: Group }) => {
  const Icon = groups[group].icon;
  return <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${groups[group].tone}`}><Icon className="h-4 w-4" aria-hidden="true" /></span>;
};

const statusTone: Record<string, string> = {
  active: 'bg-emerald-500', pending: 'bg-amber-500', sold: 'bg-rose-500',
};
const oldValue = 'bg-red-50 text-red-800 dark:bg-red-950/50 dark:text-red-300';
const newValue = 'bg-green-50 text-green-900 dark:bg-green-950/60 dark:text-green-200';

const Value = ({ field, value }: { field: string; value: string | number | null }) => {
  const dot = field === 'Status' ? statusTone[String(value).toLowerCase()] : undefined;
  return <span className={`whitespace-pre-line break-words ${field === 'Notes' ? '' : 'tabular-nums'}`}>
    {dot && <span aria-hidden="true" className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle ${dot}`} />}{formatValue(field, value)}
  </span>;
};

// One joined block: what Radar has now above what it will have.
const Diff = ({ field, before, after }: { field: string; before: string | number | null; after: string | number | null }) => {
  const difference = field === 'List price' && typeof before === 'number' && typeof after === 'number' ? after - before : 0;
  return <span className="block w-full overflow-hidden rounded-lg text-[13px] leading-5">
    {before != null && before !== '' && <span className={`block px-2.5 py-1 ${oldValue}`}>
      <span className="sr-only">On Radar: </span><del><Value field={field} value={before} /></del>
    </span>}
    <span className={`block px-2.5 py-1 font-semibold ${newValue}`}>
      <span className="sr-only">After import: </span><Value field={field} value={after} />
      {difference !== 0 && <span className="block text-xs font-normal">{money.format(Math.abs(difference))} {difference > 0 ? 'higher' : 'lower'}</span>}
    </span>
  </span>;
};
// `isNew` listings have nothing to compare with, so their values stand alone.
const Change = ({ comparison: { field, before, after, changed }, isNew }: { comparison: Comparison; isNew?: boolean }) => {
  if (changed && !isNew) return <Diff field={field} before={before} after={after} />;
  return <span className={`block py-1 text-[13px] leading-5 ${changed ? 'font-medium text-slate-950 dark:text-white' : muted}`}><Value field={field} value={after} /></span>;
};

export const ConstructionStageImport = ({ onApplied }: { onApplied: () => Promise<void> }) => {
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [edits, setEdits] = useState<Record<number, Partial<Record<Cell, string>>>>({});
  const [editing, setEditing] = useState<{ index: number; cell: Cell } | null>(null);
  const [filter, setFilter] = useState<Group | 'all'>('all');
  const [allFields, setAllFields] = useState(false);
  const [showUnchanged, setShowUnchanged] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmed, setConfirmed] = useState<ActionGroup[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saved, setSaved] = useState<Set<string> | null>(null);
  const applied = saved !== null;
  const [logs, setLogs] = useState<ImportLog[] | null>(null);
  const [logError, setLogError] = useState('');
  const [openedLog, setOpenedLog] = useState<string | null>(null);
  const [logDetails, setLogDetails] = useState<Record<string, LogDetail[]>>({});
  const fileInput = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  const dirty = Object.keys(edits).length > 0;
  const locked = busy || applied || dirty;
  const entries = preview ? entriesOf(preview) : [];
  const inGroup = (group: Group) => entries.filter(({ row }) => groupOf(row) === group);
  // Includes rows picked from "Choose a row", under the change they will make.
  const chosen = (group: ActionGroup) => entries.filter(({ key, row }) => selected.has(key) && outcomeOf(row) === group);
  const lots = byChoice(inGroup('choose'));
  const undecided = lots.filter(lot => !lot.some(({ key }) => selected.has(key))).length;
  const query = search.trim().toLowerCase();
  const matchesSearch = ({ row }: Entry) => !query || [rowName(row), row.address, row.community, row.blockLot].join(' ').toLowerCase().includes(query);
  // A partial workbook is the easiest way to mark the wrong homes sold.
  const workbookCommunities = new Set(preview?.rows.map(row => row.community));
  // Homes on the market today: those to mark sold plus those the workbook still lists.
  const listedHomes = new Set(preview?.rows.flatMap(row => row.propertyId && ['Active', 'Pending'].includes(String(row.changes[1]?.before)) ? [row.propertyId] : [])).size;
  const onMarket = listedHomes + (preview?.soldRows.length ?? 0);
  const manySold = chosen('sold').length >= 10 && chosen('sold').length > onMarket / 4;
  const missingCommunities = [...new Set(chosen('sold').map(({ row }) => row.community))].filter(name => !workbookCommunities.has(name));
  const activeGroups = actionGroups.filter(group => chosen(group).length > 0);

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
    setShowUnchanged(false);
    setSearch('');
    setSelected(new Set());
    setEdits({});
    setEditing(null);
    setSaved(null);
    setError('');
    setSuccess('');
  };

  const chooseFile = async (next: File | undefined) => {
    if (!next || busy) return;
    setFile(next);
    resetPreview();
    if (!/\.xlsx$/i.test(next.name)) { setError('Choose an .xlsx workbook'); return; }
    setBusy(true);
    try {
      const form = new FormData();
      form.append('file', next);
      const data = checkPreview<Preview>(await request('/preview', { method: 'POST', body: form }));
      setPreview(data);
      const loaded = entriesOf(data);
      setSelected(new Set([...loaded.flatMap(({ key, row }) => preselected(row) ? [key] : []), ...defaultChoices(loaded)]));
    } catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  };

  const reviewEdits = async () => {
    if (!preview || !dirty) return;
    setBusy(true);
    setError('');
    try {
      const next = checkPreview<PreviewRows>(await post('/preview-edits', {
        otherLots: preview.otherLots,
        rows: preview.rows.map((row, index) => {
          const edit = edits[index];
          // An edited effective price replaces either workbook price column.
          return edit?.newListPrice !== undefined ? { ...row, ...edit, listPrice: '' } : { ...row, ...edit };
        }),
      }));
      const before = new Map(entries.map(({ key, row }) => [key, row]));
      const nextEntries = entriesOf(next);
      // Lots that only now need a choice get the default. Earlier choices, and skips, stay.
      const settled = new Set(entries.flatMap(({ row }) => row.choice ? [row.choice] : []));
      const newChoices = defaultChoices(nextEntries.filter(({ row }) => row.choice && !settled.has(row.choice)));
      setSelected(new Set([...newChoices, ...nextEntries.flatMap(({ key, index, row }) => {
        if (!choosable(row) || (!row.choice && !isAction(row))) return [];
        const old = before.get(key);
        // Edits can create a conflict between rows, or settle one.
        if (old && old.choice !== row.choice) return preselected(row) ? [key] : [];
        // Keep a choice only while it still means the same thing.
        const same = old && old.status === row.status && old.expectedVersion === row.expectedVersion;
        if (same) return selected.has(key) ? [key] : [];
        return preselected(row) && (index === null || Boolean(edits[index])) ? [key] : [];
      })]));
      setPreview({ ...preview, ...next });
      setEdits({});
      setEditing(null);
    } catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  };

  const openConfirmation = () => {
    setConfirmed([]);
    setError('');
    dialog.current?.showModal();
  };

  const apply = async () => {
    if (!preview || locked || !activeGroups.length || !activeGroups.every(group => confirmed.includes(group))) return;
    setBusy(true);
    setError('');
    try {
      const { updated, added, sold } = await post('/apply', {
        fileName: preview.fileName,
        rows: preview.rows.filter((row, index) => isAction(row) && selected.has(rowKey(index))),
        soldRows: chosen('sold').map(({ row }) => ({ propertyId: row.propertyId, expectedVersion: row.expectedVersion })),
      });
      setSaved(selected);
      setSelected(new Set());
      setEditing(null);
      setSuccess(`Import saved. ${updated} updated, ${added} added, ${sold} marked as sold.`);
      dialog.current?.close();
      await Promise.all([onApplied(), loadLogs()]);
    } catch (err) {
      dialog.current?.close();
      setError(errorText(err));
    } finally { setBusy(false); }
  };

  const select = (keys: string[], checked: boolean) => setSelected(previous => {
    const next = new Set(previous);
    keys.forEach(key => checked ? next.add(key) : next.delete(key));
    return next;
  });

  const choose = (lot: Entry[], key: string | null) => setSelected(previous => {
    const next = new Set(previous);
    lot.forEach(entry => next.delete(entry.key));
    if (key) next.add(key);
    return next;
  });

  const renderCell = ({ row, index }: Entry, cell: Cell, field: string, labelled = false) => {
    const comparison = row.changes.find(change => change.field === field);
    const draft = index === null ? undefined : edits[index]?.[cell];
    const label = `${field.toLowerCase()} for ${rowName(row)}`;
    let content: React.ReactNode = comparison ? <Change comparison={comparison} isNew={row.status === 'New property'} /> : null;
    if (draft !== undefined) {
      const kept = !draft.trim();
      const before = comparison?.before;
      content = <span className="block space-y-1">
        {kept ? <Change comparison={{ field, before: null, after: before ?? null, changed: false }} /> : <Diff field={field} before={before ?? null} after={draft} />}
        <span className="block text-xs text-amber-800 dark:text-amber-300">{kept ? 'Keeping saved value' : 'Edited'}</span>
      </span>;
    }
    if (index !== null && !applied && editableRow(row)) {
      if (editing?.index === index && editing.cell === cell) {
        const props = {
          className: input,
          disabled: busy,
          autoFocus: true,
          value: draft ?? comparison?.after ?? '',
          'aria-label': `New ${label}`,
          onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            const value = event.target.value;
            setEdits(previous => ({ ...previous, [index]: { ...previous[index], [cell]: value } }));
          },
          onBlur: () => setEditing(null),
        };
        content = cell === 'notes' ? <textarea {...props} rows={3} /> : <input {...props} />;
      } else {
        content = <button type="button" aria-label={`Edit ${label}`} disabled={busy} onClick={() => setEditing({ index, cell })}
          className={`group -mx-2 -my-1 flex w-[calc(100%+1rem)] items-start justify-between gap-2 rounded-lg px-2 py-1 text-left hover:bg-slate-100 dark:hover:bg-slate-800 ${focusRing}`}>
          <span className="min-w-0 flex-1">{content}</span>
          <Pencil className="mt-1 h-3 w-3 shrink-0 text-slate-400 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-visible:opacity-100" aria-hidden="true" />
        </button>;
      }
    }
    return <div key={cell} className={`grid grid-cols-[6rem_minmax(0,1fr)] gap-3 text-sm ${labelled ? 'sm:w-72 sm:grid-cols-[4.5rem_minmax(0,1fr)]' : 'lg:block'}`}>
      <span className={`text-xs ${labelled ? 'leading-7' : 'leading-5 lg:hidden'} ${muted}`}>{field}</span>
      <div className="min-w-0">{content}{labelled && draft === undefined && comparison?.before != null && blankInWorkbook(row, cell) &&
        <span className={`block text-xs ${muted}`}>Blank in the workbook, so Radar stays as is</span>}</div>
    </div>;
  };

  const renderRow = (entry: Entry, group: Group, lot?: Entry[]) => {
    const { key, row } = entry;
    const action = isAction(row);
    const picked = (saved ?? selected).has(key);
    const skipped = (action || Boolean(lot)) && !picked;
    const needsFix = lot ? !choosable(row) : group === 'attention';
    return <li key={key} className={`relative grid gap-2 px-4 py-3.5 pl-12 transition-colors sm:px-5 sm:pl-14 lg:gap-y-1 lg:py-2.5 lg:pl-5 hover:bg-slate-50 dark:hover:bg-slate-800/40 ${rowGrid} ${lot ? (picked ? 'bg-emerald-50/60 dark:bg-emerald-900/20' : '') : skipped ? 'bg-slate-50 dark:bg-slate-950/40' : ''}`}>
      <div className="absolute left-4 top-4 sm:left-5 lg:static lg:pt-1.5">
        {lot && !applied && <input type="radio" name={`variance-${row.choice}`} className={checkbox} disabled={locked || !choosable(row)} checked={picked}
          aria-label={`Option ${lot.indexOf(entry) + 1} for ${rowName(row)}`} onChange={() => choose(lot, key)} />}
        {!lot && action && !applied && <input type="checkbox" className={checkbox} disabled={locked} checked={selected.has(key)}
          aria-label={`${groups[group].title}: ${rowName(row)}`} onChange={event => select([key], event.target.checked)} />}
        {saved?.has(key) && <Check className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />}
      </div>
      <div className="min-w-0 text-sm lg:py-1">
        <p className="font-semibold text-slate-950 dark:text-white">{(lot && row.address) || rowName(row)}</p>
        <p className={`mt-0.5 text-xs ${muted}`}>{row.community}{row.blockLot && `, block/lot ${row.blockLot}`}</p>
        {applied && (action || lot) && <p className="mt-1 text-xs font-semibold">{skipped ? 'Skipped' : groups[outcomeOf(row)].done || 'Already matched Radar'}</p>}
      </div>
      {row.changes.length > 0 ? fields.map(([cell, field]) => renderCell(entry, cell, field))
        : <p className="text-[13px] leading-5 text-amber-800 lg:col-span-4 lg:py-1 dark:text-amber-300">{row.message}</p>}
      {(row.caution || (!action && row.changes.length > 0 && row.status !== 'Unchanged' && row.status !== 'Not in sheet')) && <p className={`flex items-start gap-2 text-xs lg:col-span-5 lg:col-start-2 lg:pb-1 ${row.caution || needsFix ? 'text-amber-800 dark:text-amber-300' : muted}`}>
        {(row.caution || needsFix) && <TriangleAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
        <span>{row.caution ? `${row.caution}${applied ? '' : ' Check it before selecting.'}` : row.message}</span>
      </p>}
    </li>;
  };

  // One row of a repeated lot, limited to the fields that set the rows apart.
  const renderOption = (entry: Entry, lot: Entry[], different: string[]) => {
    const { key, row } = entry;
    const picked = (saved ?? selected).has(key);
    const note = row.caution ?? (choosable(row) ? null : row.message);
    return <li key={key} className={`flex flex-col gap-x-8 gap-y-2 px-4 py-2.5 sm:flex-row sm:flex-wrap sm:px-5 ${picked ? 'bg-emerald-50/60 dark:bg-emerald-900/20' : ''}`}>
      <label className="flex min-w-0 cursor-pointer items-start gap-x-4 gap-y-2">
        {applied ? <span className="mt-1.5 w-4">{picked && <Check className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-label="Used" />}</span>
          : <input type="radio" name={`variance-${row.choice}`} className={`${checkbox} mt-1.5`} disabled={locked || !choosable(row)} checked={picked}
              aria-label={`Option ${lot.indexOf(entry) + 1} for ${rowName(row)}`} onChange={() => choose(lot, key)} />}
        <span className="flex min-w-0 flex-1 flex-col gap-x-8 gap-y-2 sm:flex-row sm:flex-wrap">
          {different.includes('Address') && <span className="py-1 text-sm">{row.address || 'No address'}</span>}
          {fields.filter(([, field]) => different.includes(field)).map(([cell, field]) => renderCell(entry, cell, field, true))}
        </span>
      </label>
      {note && <p className="flex w-full items-start gap-2 text-xs text-amber-800 dark:text-amber-300"><TriangleAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />{note}</p>}
    </li>;
  };

  const columnHeadings = <div aria-hidden="true" className={`hidden border-y border-slate-200 bg-slate-50 px-5 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 ${rowGrid}`}>
    <span />{['Property', ...fields.map(([, field]) => field)].map(name => <span key={name}>{name}</span>)}
  </div>;

  const renderChoices = () => {
    const visible = lots.filter(lot => lot.some(matchesSearch));
    if (!lots.length && filter !== 'choose') return null;
    return <section key="choose" aria-labelledby="variance-choose" className={`${panel} overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <GroupIcon group="choose" />
          <div>
            <h3 id="variance-choose" className="font-bold text-slate-950 dark:text-white">{groups.choose.title}</h3>
            <p className={`text-sm ${muted}`}>{groups.choose.rule}</p>
          </div>
        </div>
        {lots.length > 0 && <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <button type="button" aria-pressed={allFields} onClick={() => { setAllFields(!allFields); setEditing(null); }}
            className={`rounded font-semibold text-slate-600 hover:underline dark:text-slate-300 ${focusRing}`}>{allFields ? 'Show only differences' : 'Show all fields'}</button>
          {!applied && <p className="font-medium text-slate-700 dark:text-slate-200">{lots.length - undecided} of {plural(lots.length, 'block/lot')} chosen</p>}
        </div>}
      </div>
      {visible.length > 0 ? <>
        {allFields && columnHeadings}
        {visible.map(lot => {
          const [{ row }] = lot;
          const name = `${rowName(row)}, ${row.community}, block/lot ${row.blockLot}`;
          const different = differences(lot.map(entry => entry.row));
          return <fieldset key={row.choice} className="min-w-0 border-t border-slate-200 lg:[&:nth-of-type(1)]:border-t-0 dark:border-slate-700">
            <legend className="sr-only">Choose the workbook row for {name}</legend>
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-1 pt-3 text-sm sm:px-5">
              <p><span className="font-semibold text-slate-950 dark:text-white">{rowName(row)}</span> <span className={`ml-1 text-xs ${muted}`}>{row.community}, block/lot {row.blockLot}</span></p>
              {!applied && lot.some(({ key }) => selected.has(key)) && <button type="button" disabled={locked} onClick={() => choose(lot, null)}
                className={`rounded font-semibold text-slate-600 hover:underline disabled:opacity-50 dark:text-slate-300 ${focusRing}`}>Skip this home</button>}
            </div>
            {/* Rows can differ only in details the preview does not list, such as the model. Show everything then. */}
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">{lot.map(entry => allFields || !different.length
              ? renderRow(entry, 'choose', lot) : renderOption(entry, lot, different))}</ul>
          </fieldset>;
        })}
      </> : <p className={`border-t border-slate-200 px-5 py-4 text-sm dark:border-slate-700 ${muted}`}>{lots.length ? 'Nothing here matches your search.' : 'Nothing to choose.'}</p>}
    </section>;
  };

  const renderGroup = (group: Group) => {
    if (group === 'choose') return renderChoices();
    const all = inGroup(group);
    const visible = all.filter(matchesSearch);
    const action = actionGroups.includes(group as ActionGroup);
    if (!action && !visible.length && filter !== group) return null;
    const keys = visible.map(({ key }) => key);
    const picked = keys.filter(key => selected.has(key)).length;
    // Nothing to do in this group, so it stays closed until asked for.
    const collapsed = group === 'unchanged' && filter === 'all' && !query && !showUnchanged;
    return <section key={group} aria-labelledby={`variance-${group}`} className={`${panel} overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <GroupIcon group={group} />
          <div>
            <h3 id={`variance-${group}`} className="font-bold text-slate-950 dark:text-white">{groups[group].title} <span className={`font-normal ${muted}`}>{all.length}</span></h3>
            <p className={`text-sm ${muted}`}>{groups[group].rule}</p>
          </div>
        </div>
        {action && !applied && keys.length > 0 && <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
          <input type="checkbox" className={checkbox} disabled={locked} checked={picked === keys.length}
            ref={element => { if (element) element.indeterminate = picked > 0 && picked < keys.length; }}
            onChange={event => select(keys, event.target.checked)} />
          {picked} of {keys.length} selected
        </label>}
        {group === 'unchanged' && filter === 'all' && !query && <button type="button" aria-expanded={!collapsed} onClick={() => setShowUnchanged(!showUnchanged)}
          className={`inline-flex items-center gap-1.5 rounded text-sm font-semibold text-slate-600 dark:text-slate-300 ${focusRing}`}>
          {collapsed ? 'Show' : 'Hide'}<ChevronDown className={`h-4 w-4 ${collapsed ? '' : 'rotate-180'}`} aria-hidden="true" />
        </button>}
      </div>
      {collapsed ? null : visible.length > 0 ? <>
        {columnHeadings}
        <ul className="divide-y divide-slate-100 border-t border-slate-100 lg:border-t-0 dark:divide-slate-800 dark:border-slate-800">
          {visible.map(entry => renderRow(entry, group))}
        </ul>
      </> : <p className={`border-t border-slate-200 px-5 py-4 text-sm dark:border-slate-700 ${muted}`}>{all.length ? 'No listings here match your search.' : 'Nothing to do here.'}</p>}
    </section>;
  };

  const tab = (value: Group | 'all', label: string, count: number) => <button key={value} type="button" aria-pressed={filter === value}
    onClick={() => { setFilter(value); setEditing(null); }}
    className={`-mb-px whitespace-nowrap border-b-2 px-1 py-3 text-sm font-semibold ${focusRing} ${filter === value
      ? 'border-emerald-700 text-slate-950 dark:border-emerald-400 dark:text-white' : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'}`}>
    {label} <span className="ml-1 rounded-full bg-slate-200/70 px-2 py-0.5 text-xs font-medium tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-300">{count}</span>
  </button>;

  return <div className="mx-auto max-w-7xl space-y-5">
    <section className={`${panel} p-5 sm:p-6`}>
      <h2 className="text-xl font-bold text-slate-950 dark:text-white">Rohit Homes inventory</h2>
      {!preview && <>
      <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-300">Upload the full Variance Sheet to bring Radar in line with it. Only Rohit Homes listings are affected, and nothing is saved until you confirm.</p>
      <ul className="mt-5 grid gap-4 sm:grid-cols-3">
        {actionGroups.map(group => <li key={group} className="flex items-center gap-3">
          <GroupIcon group={group} />
          <span className="text-sm"><span className="block font-semibold text-slate-950 dark:text-white">{groups[group].title}</span><span className={muted}>{groups[group].rule}</span></span>
        </li>)}
      </ul>
      </>}
      <div onDragOver={event => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)}
        onDrop={event => { event.preventDefault(); setDragging(false); void chooseFile(event.dataTransfer.files[0]); }}
        className={`${preview ? 'mt-3 p-3' : 'mt-6 p-6'} flex flex-wrap items-center justify-between gap-4 rounded-xl border border-dashed ${dragging ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-900/30' : 'border-slate-300 bg-slate-50/60 dark:border-slate-600 dark:bg-slate-800/30'}`}>
        <div className="flex min-w-0 items-center gap-3">
          <FileSpreadsheet className="h-8 w-8 shrink-0 text-slate-400" aria-hidden="true" />
          <div className="min-w-0 text-sm">
            <p className="break-words font-semibold text-slate-950 dark:text-white">{file?.name ?? 'Drop the workbook here'}</p>
            <p className={muted}>{busy && !preview ? 'Comparing with Radar…' : 'Excel .xlsx, up to 10 MB'}</p>
          </div>
        </div>
        <input ref={fileInput} type="file" className="hidden" aria-label="Variance Sheet workbook" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={event => { void chooseFile(event.target.files?.[0]); event.target.value = ''; }} />
        <button type="button" disabled={busy} onClick={() => fileInput.current?.click()} className={preview ? secondaryButton : button}>
          <Upload className="h-4 w-4" aria-hidden="true" />{file ? 'Choose another file' : 'Choose file'}
        </button>
      </div>
      <p className={`mt-3 text-xs ${muted}`}>Available and Available - Internal Only import as Active, and Conditional as Pending. New List Price is used when filled in. Blank cells keep the saved value.</p>
    </section>

    {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200">{error}</p>}
    {success && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">{success}</p>}

    {preview && <>
      <div className="flex flex-wrap-reverse items-center justify-between gap-x-6 gap-y-2 border-b border-slate-200 dark:border-slate-700">
        <div role="group" aria-label="Filter preview" className="flex max-w-full gap-5 overflow-x-auto overflow-y-hidden pb-px">
          {tab('all', 'All', entries.length)}
          {groupOrder.filter(group => actionGroups.includes(group as ActionGroup) || filter === group || inGroup(group).length > 0).map(group => tab(group, groups[group].title, inGroup(group).length))}
        </div>
        <label className="relative w-full sm:w-64">
          <span className="sr-only">Search the preview</span>
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
          <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Address or block/lot" className={`${input} pl-9`} />
        </label>
      </div>
      <div className={`flex flex-wrap items-center gap-x-5 gap-y-2 text-sm ${muted}`}>
        <span className="flex items-center gap-2"><del className={`rounded-md px-2 py-0.5 text-xs ${oldValue}`}>Red</del>On Radar today</span>
        <span className="flex items-center gap-2"><span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${newValue}`}>Green</span>After import</span>
        <span>Grey values stay the same</span>
        {!!preview.ignoredSheets.length && <span>Sheets not imported: {preview.ignoredSheets.join(', ')}</span>}
      </div>
      {groupOrder.filter(group => filter === 'all' || filter === group).map(renderGroup)}

      {!applied && <div className={`${panel} sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 px-4 py-3 shadow-lg sm:px-5`}>
        <p className="text-sm text-slate-700 dark:text-slate-200" role="status">
          {dirty ? 'You edited some values. Recheck them before confirming.'
            : <>{chosen('update').length} to update, {chosen('add').length} to add, {chosen('sold').length} to mark sold{undecided > 0 && <span className="block text-amber-800 dark:text-amber-300">{plural(undecided, 'block/lot')} without a chosen row will be skipped</span>}</>}
        </p>
        {dirty ? <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={() => { setEdits({}); setEditing(null); }} className={secondaryButton}>Discard edits</button>
          <button type="button" disabled={busy} onClick={reviewEdits} className={button}>{busy ? 'Checking…' : 'Recheck edits'}</button>
        </div> : <button type="button" disabled={locked || !activeGroups.length} onClick={openConfirmation} className={button}>Review and confirm<ArrowRight className="h-4 w-4" aria-hidden="true" /></button>}
      </div>}
    </>}

    <dialog ref={dialog} aria-labelledby="variance-confirm" onCancel={event => { if (busy) event.preventDefault(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/60 dark:bg-slate-900 dark:text-slate-100">
      <div className="flex items-start justify-between gap-4 p-5 pb-0 sm:p-6 sm:pb-0">
        <div>
          <h2 id="variance-confirm" className="text-lg font-bold">Confirm changes to Radar</h2>
          <p className={`mt-1 text-sm ${muted}`}>Tick each type of change to confirm it.</p>
        </div>
        <button type="button" aria-label="Close" disabled={busy} onClick={() => dialog.current?.close()} className={`rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800 ${focusRing}`}><X className="h-4 w-4" aria-hidden="true" /></button>
      </div>
      <ul className="divide-y divide-slate-200 px-5 py-2 sm:px-6 dark:divide-slate-700">
        {actionGroups.map(group => {
          const picked = chosen(group);
          return <li key={group} className={`py-4 ${picked.length ? '' : 'opacity-60'}`}>
            <label className="flex items-center gap-3">
              <input type="checkbox" className={checkbox} disabled={busy || !picked.length} checked={confirmed.includes(group)}
                onChange={event => setConfirmed(previous => event.target.checked ? [...previous, group] : previous.filter(value => value !== group))} />
              <GroupIcon group={group} />
              <span className="text-sm"><span className="block font-semibold">{groups[group].title}: {picked.length}</span><span className={muted}>{groups[group].rule}</span></span>
            </label>
            {picked.length > 0 && <details className="ml-7 mt-2 text-sm">
              <summary className={`w-fit cursor-pointer rounded font-medium text-slate-600 dark:text-slate-300 ${focusRing}`}>Show {plural(picked.length, 'listing')}</summary>
              <ul className={`mt-2 max-h-40 space-y-1 overflow-y-auto ${muted}`}>{picked.map(({ key, row }) => <li key={key}>{rowName(row)}, {row.community}</li>)}</ul>
            </details>}
            {group === 'sold' && manySold && <p className="ml-7 mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              This marks {chosen('sold').length} of the {onMarket} Rohit Homes listings on the market as sold. Check that the workbook is the latest and complete.
            </p>}
            {group === 'sold' && missingCommunities.length > 0 && <p className="ml-7 mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              The workbook has no rows for {missingCommunities.join(', ')}. If it is only a partial sheet, cancel and clear those listings first.
            </p>}
          </li>;
        })}
      </ul>
      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 p-5 sm:px-6 dark:border-slate-700">
        <button type="button" disabled={busy} onClick={() => dialog.current?.close()} className={secondaryButton}>Cancel</button>
        <button type="button" disabled={busy || !activeGroups.every(group => confirmed.includes(group))} onClick={apply} className={button}>{busy ? 'Saving…' : 'Apply changes'}</button>
      </div>
    </dialog>

    <section className={`${panel} p-5 sm:p-6`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-950 dark:text-white">Import history</h2>
        <button type="button" onClick={loadLogs} className={`rounded text-sm font-semibold text-emerald-700 dark:text-emerald-400 ${focusRing}`}>Refresh</button>
      </div>
      {logError && <p role="alert" className="mt-3 text-sm text-rose-700 dark:text-rose-300">{logError}</p>}
      {!logError && !logs && <p className={`mt-3 text-sm ${muted}`}>Loading import history…</p>}
      {logs?.length === 0 && <p className={`mt-3 text-sm ${muted}`}>No Variance Sheet imports yet.</p>}
      <ul className="mt-3 divide-y divide-slate-200 dark:divide-slate-700">
        {logs?.map(log => <li key={log.id} className="py-3">
          <button type="button" aria-expanded={openedLog === log.id} onClick={() => openLog(log.id)} className={`flex w-full items-center justify-between gap-3 rounded text-left text-sm ${focusRing}`}>
            <span className="min-w-0"><span className="block break-words font-semibold text-slate-950 dark:text-white">{log.fileName}</span>
              <span className={muted}>{new Date(log.importedAt).toLocaleString()}: {log.updated} updated, {log.added} added, {log.sold} sold</span></span>
            <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 ${openedLog === log.id ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          {openedLog === log.id && <div className="mt-3">
            {!logDetails[log.id] && <p className={`text-sm ${muted}`}>Loading changes…</p>}
            <ul className="divide-y divide-slate-200 rounded-xl bg-slate-50 px-4 dark:divide-slate-700 dark:bg-slate-800/60">
              {logDetails[log.id]?.map(detail => <li key={detail.propertyId} className="py-3 text-sm">
                <p className="font-semibold text-slate-950 dark:text-white">{detail.address}, {detail.community} <span className={`font-normal ${muted}`}>{detail.action === 'Sold' ? 'Marked sold' : detail.action}</span></p>
                <dl className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {detail.changes.map(comparison => <div key={comparison.field}>
                    <dt className={`text-xs ${muted}`}>{comparison.field}</dt>
                    <dd><Change comparison={comparison} /></dd>
                  </div>)}
                </dl>
              </li>)}
            </ul>
          </div>}
        </li>)}
      </ul>
    </section>
  </div>;
};
