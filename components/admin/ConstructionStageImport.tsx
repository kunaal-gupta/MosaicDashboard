import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, BadgeCheck, Check, ChevronDown, CirclePlus, FileSpreadsheet, ListChecks, Pencil, RefreshCw, Search, TriangleAlert, Upload, X } from 'lucide-react';

type Cell = 'stageLabel' | 'saleStatus' | 'newListPrice' | 'notes' | 'possession' | 'model' | 'size';
type Column = readonly [Cell, string];
type Builder = 'rohit' | 'hph';
const builders: Record<Builder, { name: string; hint: string; fields: Column[] }> = {
  rohit: { name: 'Rohit Homes', hint: 'Available and Available - Internal Only import as Active, and Conditional as Pending. New List Price is used when filled in. Blank cells keep the saved value.',
    fields: [['stageLabel', 'Stage'], ['saleStatus', 'Status'], ['newListPrice', 'List price'], ['notes', 'Notes']] },
  hph: { name: 'Happy Planet Homes', hint: 'Reads Name, Block, Lot, Possession, Status, Layout, House size and List Price. Section headings set the community. TBD and blank cells keep the saved value.',
    fields: [['saleStatus', 'Status'], ['newListPrice', 'List price'], ['possession', 'Possession'], ['model', 'Model'], ['size', 'Size']] },
};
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
  details: Comparison[];
  expectedVersion: string | null;
};
type PreviewRows = { rows: ImportRow[]; soldRows: ImportRow[]; unaffectedRows: ImportRow[] };
type Preview = PreviewRows & { fileName: string; ignoredSheets: string[] };
type ImportLog = { id: string; fileName: string; actorId: string; importedAt: string; updated: number; added: number; sold: number };
type LogDetail = { propertyId: string; address: string; community: string; action: string; changes: Comparison[] };

// `index` is the position in preview.rows, which edits refer to. Inventory-only rows have none.
type Entry = { key: string; index: number | null; row: ImportRow };
type ActionGroup = 'update' | 'add' | 'sold';
type Group = ActionGroup | 'choose' | 'attention' | 'unchanged';

const actionGroups: ActionGroup[] = ['update', 'add', 'sold'];
const groupOrder: Group[] = ['choose', ...actionGroups, 'attention', 'unchanged'];
const groups: Record<Group, { title: string; rule: string; done: string; badge: string; icon: React.ElementType; tone: string; tint: string; count: string }> = {
  choose: { title: 'Choose a row', rule: 'Listed more than once with different data. The lowest price is selected, or the first row if prices match.', done: '', badge: 'Choose', icon: ListChecks,
    tone: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
    tint: 'bg-violet-50/60 dark:bg-violet-950/20', count: 'text-violet-600 dark:text-violet-400' },
  update: { title: 'Update listings', rule: 'In the workbook and on Radar', done: 'Updated', badge: 'Update', icon: RefreshCw,
    tone: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
    tint: 'bg-sky-50/60 dark:bg-sky-950/20', count: 'text-sky-600 dark:text-sky-400' },
  add: { title: 'Add new listings', rule: 'In the workbook, not on Radar', done: 'Added', badge: 'Add', icon: CirclePlus,
    tone: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    tint: 'bg-emerald-50/60 dark:bg-emerald-900/10', count: 'text-emerald-600 dark:text-emerald-400' },
  sold: { title: 'Mark as sold', rule: 'On Radar, not in the workbook', done: 'Marked sold', badge: 'Mark sold', icon: BadgeCheck,
    tone: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
    tint: 'bg-rose-50/60 dark:bg-rose-950/20', count: 'text-rose-600 dark:text-rose-400' },
  attention: { title: 'Needs attention', rule: 'Cannot be imported until fixed', done: '', badge: 'Needs fix', icon: TriangleAlert,
    tone: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
    tint: 'bg-amber-50/60 dark:bg-amber-950/20', count: 'text-amber-600 dark:text-amber-400' },
  unchanged: { title: 'No change', rule: 'Already up to date or off the market', done: '', badge: 'No change', icon: Check,
    tone: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    tint: '', count: 'text-slate-500 dark:text-slate-400' },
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
const statusOf = (row: ImportRow) => String(row.changes.find(change => change.field === 'Status')?.after ?? '');
const blankInWorkbook = (row: ImportRow, cell: Cell) =>
  !(cell === 'newListPrice' ? row.newListPrice?.trim() || row.listPrice?.trim() : row[cell]?.trim());
const differences = (rows: ImportRow[], fields: Column[]) => {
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
const checkPreview = <T extends PreviewRows>(data: T, builder?: Builder): T => {
  if (!Array.isArray(data.soldRows) || data.rows.some(row => row.details === undefined) || (builder && (data as { builder?: Builder }).builder !== builder)) throw new Error('The Radar backend is running an older version. Restart it, then upload the workbook again.');
  return data;
};
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Variance Sheet request failed';
const money = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const formatValue = (field: string, value: string | number | null) => {
  if (value == null || value === '') return '—';
  if (typeof value !== 'number') return value;
  return field === 'List price' ? money.format(value) : field === 'Stage' ? `Stage ${value}` : field === 'Size' ? `${value.toLocaleString('en-CA')} sq ft` : String(value);
};

const panel = 'rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900';
const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900';
const button = `inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;
const secondaryButton = `inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 ${focusRing}`;
const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100';
const checkbox = 'h-4 w-4 shrink-0 rounded accent-emerald-600';
const muted = 'text-slate-500 dark:text-slate-400';
const pill = 'inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-black uppercase';
const cellPadding = 'px-4 py-3 align-top';
const linkButton = `rounded text-xs font-bold hover:underline disabled:opacity-50 ${focusRing}`;

const GroupIcon = ({ group }: { group: Group }) => {
  const Icon = groups[group].icon;
  return <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${groups[group].tone}`}><Icon className="h-4 w-4" aria-hidden="true" /></span>;
};

const statusTone: Record<string, string> = {
  active: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  pending: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  sold: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
};
const oldValue = 'text-red-600 dark:text-red-400';
const newValue = 'text-emerald-600 dark:text-emerald-400';
type ValueProps = { field: string; before: string | number | null; after: string | number | null; isNew?: boolean };

// What Radar has now sits struck out above what it will have. `isNew` listings have
// nothing to compare with, so their values stand alone.
const Diff = ({ field, before, after, isNew }: ValueProps) => {
  const changed = !isNew && before !== after;
  const tone = field === 'Status' ? statusTone[String(after).toLowerCase()] : undefined;
  const difference = changed && field === 'List price' && typeof before === 'number' && typeof after === 'number' ? after - before : 0;
  return <span className="block whitespace-pre-line break-words text-sm">
    {changed && before != null && before !== '' && <del className={`mb-0.5 block text-xs font-semibold ${oldValue}`}><span className="sr-only">On Radar: </span>{formatValue(field, before)}</del>}
    {changed && <span className="sr-only">After import: </span>}
    <span className={tone ? `${pill} ${tone}` : changed ? `font-bold ${newValue}`
      : field === 'List price' ? 'font-bold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'}>{formatValue(field, after)}</span>
    {difference !== 0 && <span className={`block whitespace-nowrap text-xs ${muted}`}>{money.format(Math.abs(difference))} {difference > 0 ? 'higher' : 'lower'}</span>}
  </span>;
};

const FilterMenu = ({ label, options, values, onChange }: { label: string; options: string[]; values: string[]; onChange: (values: string[]) => void }) => {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (event: Event) => {
      if (menu.current && (event instanceof KeyboardEvent ? event.key === 'Escape' : !menu.current.contains(event.target as Node))) menu.current.open = false;
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, []);
  return <details ref={menu} className="group relative">
    <summary className={`flex min-w-36 cursor-pointer list-none items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-600 shadow-sm hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 ${focusRing}`}>
      {label}{values.length ? ` (${values.length})` : ''}<ChevronDown className="h-4 w-4 text-slate-400 group-open:rotate-180" aria-hidden="true" />
    </summary>
    <div className="absolute left-0 top-full z-30 mt-2 max-h-64 w-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
      {options.map(option => <label key={option} className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800">
        <input type="checkbox" className={checkbox} checked={values.includes(option)}
          onChange={() => onChange(values.includes(option) ? values.filter(value => value !== option) : [...values, option])} />{option}
      </label>)}
    </div>
  </details>;
};

export const ConstructionStageImport = ({ onApplied }: { onApplied: () => Promise<void> }) => {
  const [builder, setBuilder] = useState<Builder>('rohit');
  const { name: builderName, hint, fields } = builders[builder];
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [edits, setEdits] = useState<Record<number, Partial<Record<Cell, string>>>>({});
  const [editing, setEditing] = useState<{ index: number; cell: Cell } | null>(null);
  const [changeTypes, setChangeTypes] = useState<Group[]>([]);
  const [allFields, setAllFields] = useState(false);
  // Nothing to do in "No change", so it starts closed.
  const [closed, setClosed] = useState<Group[]>(['unchanged']);
  const [search, setSearch] = useState('');
  const [communities, setCommunities] = useState<string[]>([]);
  const [statuses, setStatuses] = useState<string[]>([]);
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
  const matches = ({ row }: Entry) => (!query || [rowName(row), row.address, row.community, row.blockLot].join(' ').toLowerCase().includes(query)) &&
    (!communities.length || communities.includes(row.community)) && (!statuses.length || statuses.includes(statusOf(row)));
  const narrowed = Boolean(query || communities.length || statuses.length);
  const clearFilters = () => { setChangeTypes([]); setSearch(''); setCommunities([]); setStatuses([]); };
  const optionsOf = (read: (row: ImportRow) => string) => [...new Set(entries.map(({ row }) => read(row)).filter(Boolean))].sort();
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
    setChangeTypes([]);
    setClosed(['unchanged']);
    setSearch('');
    setCommunities([]);
    setStatuses([]);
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
      form.append('builder', builder);
      form.append('file', next);
      const data = checkPreview<Preview>(await request('/preview', { method: 'POST', body: form }), builder);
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
        builder,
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
        builder,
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

  const renderCell = ({ row, index }: Entry, [cell, field]: Column, choosing: boolean) => {
    const comparison = row.changes.find(change => change.field === field);
    const draft = index === null ? undefined : edits[index]?.[cell];
    const label = `${field.toLowerCase()} for ${rowName(row)}`;
    let content: React.ReactNode = comparison ? <Diff {...comparison} isNew={row.status === 'New property'} /> : null;
    if (draft !== undefined) {
      const kept = !draft.trim();
      const before = comparison?.before;
      content = <span className="block space-y-1">
        <Diff field={field} before={before ?? null} after={kept ? before ?? null : draft} />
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
    return <>{content}{choosing && draft === undefined && comparison?.before != null && blankInWorkbook(row, cell) &&
      <span className={`block text-xs ${muted}`}>Blank in the workbook, so Radar stays as is</span>}</>;
  };

  // `lot` holds the other rows for a repeated home. Its rows share the home cell and any value they agree on.
  const renderRow = (entry: Entry, group: Group, lot?: Entry[]) => {
    const { key, row } = entry;
    const action = isAction(row);
    const picked = (saved ?? selected).has(key);
    const lotPicked = Boolean(lot?.some(other => (saved ?? selected).has(other.key)));
    const unused = !picked && (lotPicked || (applied && (action || Boolean(lot))));
    const first = !lot || lot[0] === entry;
    const different = lot ? differences(lot.map(({ row: other }) => other), fields) : [];
    // Rows can differ only in details the preview does not list, such as the model. Show everything then.
    const onlyDifferences = Boolean(lot && !allFields && different.length);
    const outcome = groups[outcomeOf(row)];
    const needsFix = lot ? !choosable(row) : group === 'attention';
    const note = row.caution ? `${row.caution}${applied ? '' : ' Check it before selecting.'}`
      : needsFix || row.status === 'Repeated' || (row.status === 'Unchanged' && !row.propertyId) ? row.message : null;
    const sameDetails = onlyDifferences && lot!.every(other => JSON.stringify(other.row.details) === JSON.stringify(row.details));
    return <tr key={key} className={`${picked || lotPicked ? groups[group].tint : ''} ${lot && !first ? 'border-t border-dashed border-slate-200/70 dark:border-slate-800' : 'border-t border-slate-100 dark:border-slate-800'}`}>
      <td className="py-3 pl-5 pr-1 align-top">
        {!applied && lot && <input type="radio" name={`variance-${row.choice}`} className={`${checkbox} mt-1`} disabled={locked || !choosable(row)} checked={picked}
          aria-label={`Option ${lot.indexOf(entry) + 1} for ${rowName(row)}`} onChange={() => choose(lot, key)} />}
        {!applied && !lot && action && <input type="checkbox" className={`${checkbox} mt-1`} disabled={locked} checked={picked}
          aria-label={`${groups[group].title}: ${rowName(row)}`} onChange={event => select([key], event.target.checked)} />}
        {saved?.has(key) && <Check className="mt-1 h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />}
      </td>
      {first && <>
        <td rowSpan={lot?.length} className={`min-w-44 ${cellPadding}`}>
          <p className="font-bold text-slate-900 dark:text-white">{rowName(row)}</p>
          <p className="text-xs text-slate-400">{row.blockLot ? `Block/lot ${row.blockLot}` : 'No block/lot'}</p>
          {lot && !applied && lotPicked && <button type="button" disabled={locked} onClick={() => choose(lot, null)}
            className={`mt-2 text-slate-600 dark:text-slate-300 ${linkButton}`}>Skip this home</button>}
        </td>
        <td rowSpan={lot?.length} className={`text-slate-600 dark:text-slate-300 ${cellPadding}`}>{row.community || '—'}</td>
      </>}
      {row.changes.length > 0 ? fields.map(column => {
        const [cell, field] = column;
        if (onlyDifferences && !different.includes(field)) return first && <td key={cell} rowSpan={lot!.length} className={`text-xs ${cellPadding} ${muted}`}>Same in each</td>;
        return <td key={cell} className={`${cell === 'notes' ? 'min-w-52' : 'min-w-36'} px-4 py-3 align-top`}>{renderCell(entry, column, Boolean(lot))}</td>;
      }) : <td colSpan={fields.length} className={`text-slate-600 dark:text-slate-300 ${cellPadding}`}>{row.message}</td>}
      <td className={`min-w-56 ${cellPadding}`}>
        <span className={`${pill} ${unused ? groups.unchanged.tone : outcome.tone}`}>
          {unused ? lotPicked ? 'Not used' : 'Skipped' : applied && picked ? outcome.done || 'Already matched' : outcome.badge}</span>
        {different.includes('Address') && <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{row.address || 'No address'}</p>}
        {row.details.length > 0 && !sameDetails && <dl className="mt-2 space-y-1 text-xs">{row.details.map(({ field, after }) => <div key={field} className="flex flex-wrap items-center gap-1.5">
          <dt className={muted}>{field}</dt><dd className={`font-bold ${newValue}`}>{after}</dd>
        </div>)}</dl>}
        {note && row.changes.length > 0 && <p className={`mt-1.5 max-w-xs text-xs ${row.caution || needsFix ? 'text-amber-800 dark:text-amber-300' : muted}`}>{note}</p>}
      </td>
    </tr>;
  };

  const visibleLots = lots.filter(lot => lot.some(matches));
  const visibleIn = (group: Group) => group === 'choose' ? visibleLots.flat() : inGroup(group).filter(matches);
  const homesIn = (group: Group) => group === 'choose' ? lots.length : inGroup(group).length;
  const shownGroups = groupOrder.filter(group => (!changeTypes.length || changeTypes.includes(group)) && visibleIn(group).length > 0);
  const shownHomes = shownGroups.reduce((total, group) => total + (group === 'choose' ? visibleLots.length : visibleIn(group).length), 0);

  const renderGroup = (group: Group) => {
    const visible = visibleIn(group);
    const keys = visible.map(({ key }) => key);
    const picked = keys.filter(key => selected.has(key)).length;
    const action = actionGroups.includes(group as ActionGroup) && !applied;
    // A filter or search shows its matches, whether or not the section was closed.
    const closable = !narrowed && !changeTypes.length;
    const open = !closable || !closed.includes(group);
    const title = <span className={`inline-flex items-center gap-1.5 ${pill} ${groups[group].tone}`}>{groups[group].title}
      <span className="tabular-nums">{group === 'choose' ? visibleLots.length : visible.length}</span>
      {closable && <ChevronDown className={`h-3 w-3 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />}
    </span>;
    return <tbody key={group}>
      <tr className="border-t border-slate-100 bg-white dark:border-slate-800 dark:bg-slate-900">
        <td className="pb-2.5 pl-5 pr-1 pt-5 align-middle">{action && <input type="checkbox" className={`${checkbox} block`} disabled={locked} checked={picked === keys.length}
          aria-label={`Select all shown: ${groups[group].title}`}
          ref={element => { if (element) element.indeterminate = picked > 0 && picked < keys.length; }}
          onChange={event => select(keys, event.target.checked)} />}</td>
        <th scope="rowgroup" colSpan={fields.length + 3} className="px-4 pb-2.5 pt-5 text-left font-normal">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            {closable ? <button type="button" aria-expanded={open} className={`rounded-full ${focusRing}`}
              onClick={() => { setClosed(open ? [...closed, group] : closed.filter(value => value !== group)); setEditing(null); }}>{title}</button> : title}
            <span className={`text-xs ${muted}`}>{groups[group].rule}</span>
            {action && <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{picked} of {keys.length} selected</span>}
            {group === 'choose' && !applied && <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{lots.length - undecided} of {lots.length} chosen</span>}
            {group === 'choose' && open && <button type="button" aria-pressed={allFields} onClick={() => { setAllFields(!allFields); setEditing(null); }}
              className={`text-violet-700 dark:text-violet-300 ${linkButton}`}>{allFields ? 'Show only differences' : 'Show all fields'}</button>}
          </div>
        </th>
      </tr>
      {!open ? null : group === 'choose' ? visibleLots.flatMap(lot => lot.map(entry => renderRow(entry, group, lot)))
        : visible.map(entry => renderRow(entry, group))}
    </tbody>;
  };

  return <div className="space-y-6">
    <section className={`${panel} p-5 sm:p-6`}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.2em] text-emerald-600">{builderName} inventory</p>
          <h2 className="mt-1 text-2xl font-bold text-slate-950 dark:text-white">Variance Sheet</h2>
        </div>
        <div role="group" aria-label="Builder" className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
          {(Object.keys(builders) as Builder[]).map(value => <button key={value} type="button" aria-pressed={builder === value} disabled={busy}
            onClick={() => { if (value !== builder) { setBuilder(value); setFile(null); resetPreview(); } }}
            className={`rounded-lg px-4 py-2 text-sm font-bold transition disabled:opacity-50 ${focusRing} ${builder === value
              ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'}`}>{builders[value].name}</button>)}
        </div>
      </div>
      {!preview && <>
      <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-300">Upload the full {builderName} workbook to bring Radar in line with it. Only {builderName} listings are affected, and nothing is saved until you confirm.</p>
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
      <p className={`mt-3 text-xs ${muted}`}>{hint}</p>
    </section>

    {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200">{error}</p>}
    {success && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">{success}</p>}

    {preview && <>
      <div role="group" aria-label="Filter by change" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:auto-cols-fr xl:grid-flow-col xl:grid-cols-none">
        {groupOrder.filter(group => actionGroups.includes(group as ActionGroup) || homesIn(group) > 0).map(group => <button key={group} type="button" aria-pressed={changeTypes.includes(group)}
          onClick={() => { setChangeTypes(changeTypes.length === 1 && changeTypes[0] === group ? [] : [group]); setEditing(null); }}
          className={`rounded-2xl border bg-white p-4 text-left shadow-sm sm:p-5 dark:bg-slate-900 ${focusRing} ${changeTypes.includes(group)
            ? 'border-emerald-600 ring-1 ring-emerald-600 dark:border-emerald-500' : 'border-slate-200 hover:border-emerald-300 dark:border-slate-700 dark:hover:border-emerald-700'}`}>
          <span className={`block text-xs font-bold uppercase tracking-wider ${muted}`}>{groups[group].title}</span>
          <span className={`mt-2 block text-3xl font-black tabular-nums ${groups[group].count}`}>{homesIn(group)}</span>
        </button>)}
      </div>

      <section aria-labelledby="variance-preview" className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <h3 id="variance-preview" className="font-bold text-slate-950 dark:text-white">{applied ? 'Imported changes' : 'Comparison with Radar'}</h3>
            <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-xs ${muted}`}>
              <span className="flex items-center gap-1.5"><del className={`font-semibold ${oldValue}`}>Red</del>On Radar today</span>
              <span className="flex items-center gap-1.5"><span className={`font-bold ${newValue}`}>Green</span>After import</span>
            </div>
          </div>
          <div className="mt-4 flex flex-col gap-2 xl:flex-row xl:items-center">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Search the preview</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search address, community or block/lot"
                className={`w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white ${focusRing}`} />
            </label>
            <div className="flex flex-wrap gap-2">
              <FilterMenu label="Change" options={groupOrder.filter(group => homesIn(group) > 0).map(group => groups[group].title)}
                values={changeTypes.map(group => groups[group].title)} onChange={titles => setChangeTypes(groupOrder.filter(group => titles.includes(groups[group].title)))} />
              <FilterMenu label="Community" options={optionsOf(row => row.community)} values={communities} onChange={setCommunities} />
              <FilterMenu label="Status" options={optionsOf(statusOf)} values={statuses} onChange={setStatuses} />
            </div>
            {(narrowed || changeTypes.length > 0) && <button type="button" onClick={clearFilters} className={`self-start px-3 py-2 text-rose-600 xl:self-auto dark:text-rose-400 ${linkButton}`}>Clear filters</button>}
          </div>
          <p className={`mt-2 text-xs font-semibold ${muted}`}>Showing {shownHomes} of {plural(groupOrder.reduce((total, group) => total + homesIn(group), 0), 'home')}{!!preview.ignoredSheets.length && `. Sheets not imported: ${preview.ignoredSheets.join(', ')}`}</p>
        </div>
        <div className="max-h-[44rem] overflow-auto rounded-b-2xl border-t border-slate-200 dark:border-slate-700">
          <table className="min-w-full text-left text-sm">
            <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 dark:bg-slate-800 dark:text-slate-300">
              <tr><th className="w-10 py-3 pl-5 pr-1"><span className="sr-only">Select</span></th>
                {['Home', 'Community', ...fields.map(([, field]) => field), 'Change'].map(name => <th key={name} scope="col" className="px-4 py-3">{name}</th>)}</tr>
            </thead>
            {shownGroups.length > 0 ? shownGroups.map(renderGroup)
              : <tbody><tr><td colSpan={fields.length + 4} className={`px-4 py-12 text-center ${muted}`}>{narrowed ? 'No homes match the selected filters.' : 'Nothing to do here.'}</td></tr></tbody>}
          </table>
        </div>
      </section>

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
              This marks {chosen('sold').length} of the {onMarket} {builderName} listings on the market as sold. Check that the workbook is the latest and complete.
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
                    <dd><Diff {...comparison} /></dd>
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
