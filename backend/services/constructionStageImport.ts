import ExcelJS from 'exceljs';
import { Readable } from 'node:stream';
import { resolveCommunityHeading, resolveCommunityName } from './communityMatcher.js';
import { addressKey, findHomeOnLot } from './homeAddress.js';

export const MAX_STAGE_IMPORT_ROWS = 5000;
export type StageSourceRow = { sheet: string; rowNumber: number; project: string; description: string; stageLabel: string; saleStatus?: string; listPrice?: string; newListPrice?: string; notes?: string; model?: string; style?: string; possession?: string; size?: string };
export type StageProperty = {
  property_id: string; community: string; block_lot: string; address: string;
  transaction_id: string | null; construction_stage: number | null;
  construction_stage_updated_at: Date | string | null;
  sale_status?: string | null; list_price?: string | number | null; listing_notes?: string | null;
  model?: string | null; interiors?: string | null; possession?: string | null; possession_buildbase?: string | null; size?: string | number | null;
  is_our_inventory?: boolean | null; property_builder?: string | null; mls_source?: string | null;
};
export type StageImportRow = StageSourceRow & {
  community: string; blockLot: string; address: string; stage: number | null;
  status: 'Ready' | 'Unchanged' | 'Invalid' | 'Unmatched' | 'Ambiguous' | 'Repeated' | 'No transaction' | 'New property';
  message: string; propertyId: string | null; transactionId: string | null;
  currentStage: number | null; expectedVersion: string | null;
  changes: FieldComparison[];
  // Workbook values saved where Radar has none, so BuildBase and admin entries stay.
  details: FieldComparison[];
  matchedAddress: string | null;
  importStatus: string | null; importPrice: number | null; importNotes: string | null;
  // A reason to look twice. Cautioned rows can be applied but are not preselected.
  caution: string | null;
  // Set when several workbook rows describe this lot differently. Only one can be applied.
  choice: string | null;
};
export type SoldSelection = { propertyId: string; expectedVersion: string };

type FieldComparison = {
  field: string;
  before: string | number | null;
  after: string | number | null;
  changed: boolean;
};

const text = (value: unknown) => String(value ?? '').trim().replace(/\s+/g, ' ');
const token = (value: string) => text(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
// Each builder sends its own workbook. An import only ever touches that builder's homes.
const BUILDERS = {
  rohit: { name: 'Rohit Homes', source: 'Variance Sheet', owns: (builder: string) => token(builder).includes('rohit') },
  hph: { name: 'Happy Planet Homes', source: 'Happy Planet Data', owns: (builder: string) => token(builder).includes('happyplanet') || token(builder) === 'hph' },
};
export type ImportBuilder = keyof typeof BUILDERS;
export const parseImportBuilder = (value: unknown): ImportBuilder => {
  if (value === undefined) return 'rohit';
  if (value === 'rohit' || value === 'hph') return value;
  throw new Error('Choose Rohit Homes or Happy Planet Homes');
};
export const normalizeBlockLot = (value: string) => text(value).replace(/^[uU]\s+/, '').split(/\s*[-–—/]\s*/).map(part => /^\d+$/.test(part) ? String(Number(part)) : part.toLowerCase()).join('-');
export const parseStageLabel = (value: string): number => {
  const normalized = text(value).toLowerCase();
  if (normalized === 'initial') return 1;
  if (normalized === 'completed') return 20;
  const match = normalized.match(/^(?:stage\s*)?(\d{1,2})$/);
  const stage = match ? Number(match[1]) : NaN;
  if (!Number.isInteger(stage) || stage < 1 || stage > 20) throw new Error('Expected Initial, Completed, or Stage 1–20');
  return stage;
};
export const splitStageDescription = (value: string) => {
  const match = text(value).match(/^(?:U\s+)?(\d+\s*[-–—/]\s*\d+)(?:\s*,\s*(.*))?$/i);
  if (!match) throw new Error('Description must start with a block/lot, e.g. U 10-09');
  return { blockLot: match[1].replace(/\s/g, '').replace(/[–—/]/g, '-'), address: match[2]?.trim() ?? '' };
};
const cellText = (cell: ExcelJS.Cell) => {
  const value = cell.value;
  if (value && typeof value === 'object' && 'formula' in value) {
    return String(value.result ?? '').trim(); // Read saved results only; never evaluate formulas.
  }
  return cell.text.trim();
};
// Styles are not read, so dates arrive as Excel day numbers.
const possessionText = (cell: ExcelJS.Cell) => {
  const value = cellText(cell);
  const date = cell.value instanceof Date ? cell.value
    : /^[34]\d{4}$|^5\d{4}$/.test(value) ? new Date(Date.UTC(1899, 11, 30) + Number(value) * 86_400_000) : null;
  return date ? date.toISOString().slice(0, 10) : value;
};
// Sheets such as "Completed Units" list homes without a status or price. They are part
// of the workbook: add to the home's main row if it has one, else stand as its row.
const mergeListedHomes = (rows: StageSourceRow[], listed: StageSourceRow[]) => {
  const byLot = new Map<string, Array<{ row: StageSourceRow; address: string }>>();
  const locate = (row: StageSourceRow) => {
    try {
      const { blockLot, address } = splitStageDescription(row.description);
      return { lot: identity(row.project, blockLot), address };
    } catch { return null; }
  };
  for (const row of rows) {
    const home = locate(row);
    if (home) byLot.set(home.lot, [...(byLot.get(home.lot) ?? []), { row, address: home.address }]);
  }
  const separate = listed.filter(extra => {
    const home = locate(extra);
    const same = home ? (byLot.get(home.lot) ?? []).filter(({ address }) => findHomeOnLot([{ address }], home.address)) : [];
    for (const { row } of same) {
      row.model ||= extra.model;
      row.style ||= extra.style;
      row.possession ||= extra.possession;
    }
    return !same.length;
  });
  return [...rows, ...separate];
};
// Happy Planet Homes lists homes in sections, each under a community heading with its
// own column titles. Block and Lot trade places between files, so read by title.
const readHphWorkbook = async (buffer: Buffer) => {
  const workbook = new ExcelJS.stream.xlsx.WorkbookReader(Readable.from([buffer]), {
    worksheets: 'emit', sharedStrings: 'cache', hyperlinks: 'ignore', styles: 'ignore'
  });
  const rows: StageSourceRow[] = [];
  const ignoredSheets: string[] = [];
  let processedRows = 0;
  for await (const sheet of workbook) {
    const sheetName = (sheet as unknown as { name: string }).name;
    const start = rows.length;
    let community = '';
    let columns: Map<string, number> | null = null;
    for await (const row of sheet) {
      if (++processedRows > 25000) throw new Error('Workbook contains too many worksheet rows');
      const cells = new Map<string, number>();
      row.eachCell((cell, col) => { if (cellText(cell)) cells.set(token(cellText(cell)), col); });
      if (!cells.size) continue;
      if (cells.has('name') && cells.has('block') && cells.has('lot')) { columns = cells; continue; }
      if (cells.size === 1) {
        community = resolveCommunityHeading(cellText(row.getCell([...cells.values()][0])));
        columns = null;
        continue;
      }
      if (!columns) continue;
      const titles = columns;
      const get = (title: string) => {
        const column = titles.get(title);
        const value = column === undefined ? '' : text(title === 'possession' ? possessionText(row.getCell(column)) : cellText(row.getCell(column)));
        return /^(tbd|tba|n\/?a|-)$/i.test(value) ? '' : value;
      };
      // "1135 STARLING DRIVE NW" reads as "1135 Starling Drive NW", like Radar's other addresses.
      const address = get('name').replace(/\b[A-Z]{3,}\b/g, word => word[0] + word.slice(1).toLowerCase());
      rows.push({ sheet: sheetName, rowNumber: row.number, project: community,
        description: `${get('block')}-${get('lot')}${address && `, ${address}`}`, stageLabel: '', saleStatus: get('status'),
        listPrice: get('listprice'), newListPrice: '', notes: '', model: get('layout'),
        size: get('housesizesqft') || get('housesize'), possession: get('possession').replace(/^janurary\b/i, 'January') });
      if (rows.length > MAX_STAGE_IMPORT_ROWS) throw new Error(`Upload supports at most ${MAX_STAGE_IMPORT_ROWS} property rows`);
    }
    if (rows.length === start) ignoredSheets.push(sheetName);
  }
  if (!rows.length) throw new Error('No Happy Planet Homes rows found. Expected Name, Block, Lot, Possession, Status, Layout, House size and List Price. Check that the right builder is selected.');
  return { rows, ignoredSheets };
};
export const readStageWorkbook = async (buffer: Buffer, builder: ImportBuilder = 'rohit') => {
  if (builder === 'hph') return readHphWorkbook(buffer);
  // Stream cell data only. The supplied workbook contains Excel table date
  // filters that ExcelJS's full-document table parser cannot read.
  const workbook = new ExcelJS.stream.xlsx.WorkbookReader(Readable.from([buffer]), {
    worksheets: 'emit', sharedStrings: 'cache', hyperlinks: 'ignore', styles: 'ignore'
  });
  const rows: StageSourceRow[] = [];
  const ignoredSheets: string[] = [];
  const listed: StageSourceRow[] = [];
  let processedRows = 0;
  for await (const sheet of workbook) {
    // ExcelJS supplies worksheet names at runtime but omits them from reader typings.
    const sheetName = (sheet as unknown as { name: string }).name;
    let columns: Map<string, number> | null = null;
    let lotColumns: Map<string, number> | null = null;
    for await (const row of sheet) {
      if (++processedRows > 25000) throw new Error('Workbook contains too many worksheet rows');
      if (!columns) {
        if (row.number > 20 && !lotColumns) continue;
        const headers = new Map<string, number>();
        row.eachCell((cell, col) => headers.set(token(cellText(cell)), col));
        if (headers.has('project') && headers.has('description') &&
          ['currentstage', 'salestatus', 'salesstatus', 'listprice', 'newlistprice', 'notes'].some(header => headers.has(header))) {
          columns = headers;
        } else if (lotColumns) {
          const at = (...names: string[]) => names.map(name => lotColumns!.get(name)).find(column => column !== undefined);
          const value = (...names: string[]) => { const column = at(...names); return column === undefined ? '' : cellText(row.getCell(column)); };
          if (token(value('community')) === 'community') { lotColumns = headers; continue; }
          const possession = at('possession');
          if (value('lot') || value('address')) listed.push({ sheet: sheetName, rowNumber: row.number, project: value('community'),
            description: [value('lot'), value('address')].filter(Boolean).join(', '), stageLabel: '',
            model: value('plan', 'model'), style: value('package', 'style'),
            possession: possession === undefined ? '' : possessionText(row.getCell(possession)) });
        } else if (headers.has('community') && (headers.has('lot') || headers.has('address'))) {
          lotColumns = headers;
        }
        continue;
      }
      // Workbooks can repeat the header above a second table, possibly in another order.
      const repeatedHeaders = new Map<string, number>();
      row.eachCell((cell, col) => repeatedHeaders.set(token(cellText(cell)), col));
      if (repeatedHeaders.has('project') && repeatedHeaders.has('description')) { columns = repeatedHeaders; continue; }
      const columnHeaders = columns;
      const get = (...names: string[]) => {
        for (const name of names) {
          const column = columnHeaders.get(name);
          if (column !== undefined) return cellText(row.getCell(column));
        }
        return undefined;
      };
      const project = get('project') ?? '';
      const description = get('description') ?? '';
      const stageLabel = get('currentstage') ?? '';
      const saleStatus = get('salestatus', 'salesstatus');
      const listPrice = get('listprice');
      const newListPrice = get('newlistprice');
      const notes = get('notes');
      if (![project, description, stageLabel, saleStatus, listPrice, newListPrice, notes].some(Boolean)) continue;
      rows.push({ sheet: sheetName, rowNumber: row.number, project, description, stageLabel,
        saleStatus, listPrice, newListPrice, notes, model: get('model', 'plan'), style: get('style', 'package'),
        possession: columns.has('possession') ? possessionText(row.getCell(columns.get('possession')!)) : undefined });
      if (rows.length > MAX_STAGE_IMPORT_ROWS) throw new Error(`Upload supports at most ${MAX_STAGE_IMPORT_ROWS} property rows`);
    }
    if (!columns && !lotColumns) ignoredSheets.push(sheetName);
  }
  if (!rows.length) throw new Error('No property rows found. Expected Project and Description plus Current Stage, Sale Status, List Price, New List Price, or Notes. Check that the right builder is selected.');
  const merged = mergeListedHomes(rows, listed);
  if (merged.length > MAX_STAGE_IMPORT_ROWS) throw new Error(`Upload supports at most ${MAX_STAGE_IMPORT_ROWS} property rows`);
  return { rows: merged, ignoredSheets };
};
const savedPossession = (property: StageProperty | undefined) => text(property?.possession) || text(property?.possession_buildbase) || null;
export const stageVersion = (p: StageProperty) => JSON.stringify([
  p.property_id, p.transaction_id, p.construction_stage, p.sale_status, p.list_price, p.listing_notes,
  p.construction_stage_updated_at ? new Date(p.construction_stage_updated_at).toISOString() : null,
  // Only the Happy Planet Homes import replaces these.
  ...(BUILDERS.hph.owns(p.property_builder ?? '') ? [p.model, p.size, savedPossession(p)] : [])
]);

const identity = (community: string, blockLot: string) =>
  [token(resolveCommunityName(community)), normalizeBlockLot(blockLot)].join('|');

const parseSaleStatus = (value: string) => {
  // Ignore spacing and dash style, as in "Available - Internal Only".
  switch (token(value)) {
    case 'available':
    case 'availableinternalonly':
    case 'active': return 'Active';
    case 'conditional':
    case 'pending': return 'Pending';
    case 'sold': return 'Sold';
    default: throw new Error('Sale Status must be Available, Available - Internal Only, Active, Conditional, Pending, or Sold');
  }
};

const parseListPrice = (value: string) => {
  const formatted = text(value).replace(/^\$\s*/, '');
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(formatted)) {
    throw new Error('List price must be a positive dollar amount');
  }
  const price = Number(formatted.replace(/,/g, ''));
  if (price <= 0 || price > 9999999999.99) throw new Error('List price is outside the supported range');
  return price;
};

const parseSize = (value: string) => {
  const size = Number(value.replace(/,/g, '').replace(/\s*(sq\.?\s*ft\.?|sqft)$/i, ''));
  if (!Number.isFinite(size) || size <= 0 || size > 99999) throw new Error('House size must be a number of square feet');
  return size;
};

// Models link homes to floor plans and photos. Use the floor plan's own spelling, and
// never swap a linked model for a layout that has no floor plan, such as "Monoco".
const matchModel = (saved: string | null | undefined, workbook: string, floorPlans: string[]) => {
  const key = (value: string) => token(value).replace(/^the/, '');
  const plan = (value: string) => floorPlans.find(name => key(name) === key(value));
  const layout = text(workbook);
  if (!layout || (text(saved) && key(text(saved)) === key(layout))) return null;
  // An elevation is a different front on the same floor plan.
  const match = plan(layout) ?? plan(layout.replace(/\s*-?\s*elevation\b.*$/i, ''));
  if (match) return match === text(saved) ? null : match;
  return text(saved) && plan(text(saved)) ? null : layout;
};

const compare = (field: string, before: string | number | null, proposed: string | number | null): FieldComparison => {
  const after = proposed ?? before;
  return { field, before, after, changed: before !== after };
};

export const validateStageInput = (input: unknown): StageSourceRow[] => {
  if (!Array.isArray(input) || input.length < 1 || input.length > MAX_STAGE_IMPORT_ROWS) {
    throw new Error('Select 1–5000 rows to preview or import');
  }
  return input.map(row => {
    const required = ['sheet', 'project', 'description', 'stageLabel'];
    const optional = ['saleStatus', 'listPrice', 'newListPrice', 'notes', 'model', 'style', 'possession', 'size'];
    if (!row || !Number.isInteger(row.rowNumber) ||
      required.some(key => typeof row[key] !== 'string') ||
      optional.some(key => row[key] !== undefined && typeof row[key] !== 'string') ||
      [...required, ...optional].some(key => row[key]?.length > 32767)) {
      throw new Error('Invalid workbook cells; preview the workbook again');
    }
    return Object.fromEntries(['rowNumber', ...required, ...optional].map(key => [key, row[key]])) as StageSourceRow;
  });
};

// A lot number and address together identify a home. When either side has no usable
// address, the lot number alone has to do. If Radar still holds several records, such
// as an MLS copy, prefer the builder's inventory and then an on-market listing.
const matchHome = (sameLot: StageProperty[], address: string, builder: ImportBuilder) => {
  const key = addressKey(address);
  const exact = key ? sameLot.filter(property => addressKey(property.address) === key) : [];
  const home = exact.length ? exact : sameLot.filter(property => !key || !addressKey(property.address));
  const steps: Array<(property: StageProperty) => boolean> = [
    property => property.is_our_inventory === true && (!property.property_builder?.trim() || BUILDERS[builder].owns(property.property_builder)),
    isOnMarket,
  ];
  return steps.reduce((left, step) => {
    const kept = left.length > 1 ? left.filter(step) : [];
    return kept.length ? kept : left;
  }, home);
};

export const previewStageRows = (sources: StageSourceRow[], properties: StageProperty[],
  builder: ImportBuilder = 'rohit', floorPlans: string[] = []): StageImportRow[] => {
  const byIdentity = new Map<string, StageProperty[]>();
  for (const property of properties) {
    const key = identity(property.community, property.block_lot);
    byIdentity.set(key, [...(byIdentity.get(key) ?? []), property]);
  }

  const rows = sources.map(source => {
    const row: StageImportRow = { ...source, community: resolveCommunityName(source.project), blockLot: '', address: '', stage: null,
      status: 'Invalid', message: '', propertyId: null, transactionId: null, currentStage: null, expectedVersion: null,
      changes: [], details: [], matchedAddress: null, importStatus: null, importPrice: null, importNotes: null, caution: null, choice: null };
    try {
      if (!text(source.project)) throw new Error('Project is required');
      Object.assign(row, splitStageDescription(source.description));
      let matches = matchHome(byIdentity.get(identity(row.community, row.blockLot)) ?? [], row.address, builder);
      if (builder === 'hph' && !matches.length && addressKey(row.address)) {
        // Section headings are looser than Radar's communities ("Starling" and "Starling South").
        matches = properties.filter(home => home.is_our_inventory === true && BUILDERS.hph.owns(home.property_builder ?? '') &&
          normalizeBlockLot(home.block_lot) === normalizeBlockLot(row.blockLot) && addressKey(home.address) === addressKey(row.address));
        if (matches.length) row.community = matches[0].community;
      }
      if (matches.length > 1) {
        row.status = 'Ambiguous';
        row.message = `Radar has ${matches.length} records for this lot: ${matches.map(match =>
          [match.address, match.sale_status ?? 'no listing', match.list_price == null ? '' : `$${Number(match.list_price).toLocaleString('en-CA')}`].filter(Boolean).join(', ')).join('; ')}. Remove the extra one in Data Manager, then upload again.`;
        return row;
      }
      const property: StageProperty | undefined = matches[0];
      if (property && property.is_our_inventory !== undefined && property.is_our_inventory !== true) {
        row.status = 'Ambiguous'; row.message = 'This property already exists outside your inventory'; return row;
      }
      if (property?.property_builder?.trim() && !BUILDERS[builder].owns(property.property_builder)) {
        row.status = 'Ambiguous'; row.message = `This block/lot belongs to ${property.property_builder.trim()} on Radar`; return row;
      }
      row.propertyId = property?.property_id ?? null;
      row.matchedAddress = property?.address ?? null;
      row.transactionId = property?.transaction_id ?? null;
      row.currentStage = property?.construction_stage ?? null;
      row.expectedVersion = property ? stageVersion(property) : null;
      const errors: string[] = [];
      const read = <T extends string | number>(value: string, parse: (value: string) => T): T | null => {
        if (!value) return null;
        try { return parse(value); }
        catch (error) {
          errors.push(error instanceof Error ? error.message : 'Invalid value');
          return null;
        }
      };
      const stageLabel = text(source.stageLabel);
      const saleStatus = text(source.saleStatus);
      const price = text(source.newListPrice) || text(source.listPrice);
      row.stage = read(stageLabel, parseStageLabel);
      row.importStatus = read(saleStatus, parseSaleStatus);
      row.importPrice = read(price, parseListPrice);
      row.importNotes = source.notes?.trim() || null;
      row.changes = [
        compare('Stage', row.currentStage, row.stage ?? (stageLabel || null)),
        compare('Status', property?.sale_status ?? null, row.importStatus ?? (saleStatus || null)),
        compare('List price', property?.list_price == null ? null : Number(property.list_price), row.importPrice ?? (price || null)),
        compare('Notes', property?.listing_notes ?? null, row.importNotes),
      ];
      if (builder === 'hph') {
        const size = text(source.size);
        const saved = property?.size == null ? null : Number(property.size);
        const possession = savedPossession(property);
        const next = text(source.possession);
        row.changes.push(
          // The construction stage writes possession itself, so it wins over the workbook.
          compare('Possession', possession, row.currentStage !== null || next.toLowerCase() === possession?.toLowerCase() ? null : next || null),
          compare('Model', text(property?.model) || null, matchModel(property?.model, source.model ?? '', floorPlans)),
          compare('Size', saved, read(size, parseSize) ?? (size || null)),
        );
      }
      // The construction stage writes possession itself, so it wins over the workbook.
      const staged = row.stage !== null || row.currentStage !== null;
      row.details = builder === 'hph' ? [] : ([
        ['Model', property?.model, source.model],
        ['Interiors', property?.interiors, source.style],
        ['Possession', property?.possession, staged ? '' : source.possession],
      ] as const).flatMap(([field, saved, value]) => !text(saved) && text(value) ? [compare(field, null, text(value))] : []);
      if (errors.length) {
        row.message = errors.join('. ');
        return row;
      }

      if (!property) {
        row.status = 'Unmatched';
        row.message = 'A valid sale status and list price are required to add this property';
        if (!stageLabel && source.saleStatus === undefined && source.listPrice === undefined && source.newListPrice === undefined) {
          row.status = 'Unchanged';
          row.message = 'Not on Radar, and the workbook has no status or price to add it with';
        } else if (!row.address) {
          row.message = 'An address is required to add a new property';
        } else if (row.importStatus && row.importPrice !== null) {
          row.status = 'New property';
          row.message = 'Not on Radar yet';
          if (row.importStatus === 'Sold') row.caution = 'The workbook already lists this home as Sold.';
          row.expectedVersion = `${identity(row.community, row.blockLot)}|${addressKey(row.address)}`;
        }
      } else if (!row.changes.some(field => field.changed) && !row.details.length) {
        row.status = 'Unchanged';
        row.message = 'The imported values match the inventory';
      } else if (!row.transactionId && row.changes.some(field => field.changed) && !(row.importStatus && row.importPrice !== null)) {
        row.status = 'No transaction';
        row.message = 'Supply a sale status and list price to create the first listing';
      } else {
        row.status = 'Ready';
        row.message = 'Update this property';
      }
    } catch (error) { row.message = error instanceof Error ? error.message : 'Invalid row'; }
    return row;
  });
  const byLot = new Map<string, StageImportRow[]>();
  for (const row of rows) {
    // An ambiguous Radar match cannot be resolved by choosing a workbook row.
    if (!row.blockLot || row.status === 'Ambiguous') continue;
    const key = row.propertyId ?? `${identity(row.community, row.blockLot)}|${addressKey(row.address)}`;
    byLot.set(key, [...(byLot.get(key) ?? []), row]);
  }
  for (const [key, repeated] of byLot) {
    // Rows match when importing any of them would have the same result.
    const [first, ...others] = repeated;
    const outcome = (row: StageImportRow) => JSON.stringify([row.changes.map(({ after }) => after),
      row.details.map(({ field, after }) => [field, String(after).toLowerCase()])]);
    if (others.every(row => outcome(row) === outcome(first))) {
      for (const row of others) {
        row.status = 'Repeated';
        row.message = 'Same data as another row for this home, so only one is used';
      }
    } else {
      for (const row of repeated) row.choice = key;
    }
  }
  return rows;
};

// Properties first created by this importer had no builder recorded.
const isBuilderInventory = (property: StageProperty, builder: ImportBuilder) => property.is_our_inventory === true && (
  builder === 'hph' ? BUILDERS.hph.owns(property.property_builder ?? '') : ['rohithome', 'rohithomes'].includes(token(property.property_builder ?? '')) ||
  (!property.property_builder?.trim() && property.mls_source === 'Variance Sheet'));
const isOnMarket = (property: StageProperty) => Boolean(property.transaction_id) &&
  ['active', 'pending'].includes(text(property.sale_status).toLowerCase());

export const previewVarianceSheet = (sources: StageSourceRow[], properties: StageProperty[],
  builder: ImportBuilder = 'rohit', floorPlans: string[] = []) => {
  const rows = previewStageRows(sources, properties, builder, floorPlans);
  const rowsByLot = new Map<string, StageImportRow[]>();
  for (const row of rows) {
    if (!row.blockLot) continue;
    const lot = identity(row.community, row.blockLot);
    rowsByLot.set(lot, [...(rowsByLot.get(lot) ?? []), row]);
  }
  const matchedIds = new Set(rows.map(row => row.propertyId));
  const absent = properties.filter(property => {
    if (!isBuilderInventory(property, builder) || matchedIds.has(property.property_id)) return false;
    // The lot may be listed for another address. Without both addresses, assume it is this home.
    const address = addressKey(property.address);
    return (rowsByLot.get(identity(property.community, property.block_lot)) ?? []).every(row =>
      address !== '' && addressKey(row.address) !== '' && addressKey(row.address) !== address);
  });

  // A home can be in the workbook without matching by lot. Look for other signs
  // of it before treating its absence as a sale.
  const absentByAddress = new Map(absent.map(property => [addressKey(property.address), property]));
  const unmatchedByAddress = new Map<string, StageImportRow>();
  for (const row of rows) {
    const key = addressKey(row.address);
    if (!key || !(row.choice || ['New property', 'Unmatched'].includes(row.status) || (row.status === 'Unchanged' && !row.propertyId))) continue;
    unmatchedByAddress.set(key, row);
    if (row.status !== 'New property') continue;
    const existing = absentByAddress.get(key);
    if (existing) row.caution = `Radar already has this address as ${existing.community}, block/lot ${existing.block_lot}. Adding it may create a duplicate.`;
  }
  const unreadable = new Set(rows.filter(row => !row.blockLot && row.community).map(row => token(row.community)));
  const soldCaution = (property: StageProperty) => {
    const key = addressKey(property.address);
    const sameAddress = key ? unmatchedByAddress.get(key) : undefined;
    if (sameAddress) return `The workbook has this address as ${sameAddress.community}, block/lot ${sameAddress.blockLot}.`;

    if (unreadable.has(token(resolveCommunityName(property.community)))) return 'A workbook row in this community has no readable block/lot. It could be this home.';
    return null;
  };
  const absentRow = (property: StageProperty, sold: boolean) => ({
    propertyId: property.property_id,
    matchedAddress: property.address,
    address: property.address,
    description: '',
    community: property.community,
    blockLot: property.block_lot,
    status: sold ? 'Mark sold' : 'Not in sheet',
    message: sold ? 'On Radar, not in the workbook' : property.transaction_id ? 'Not in the workbook and already off the market' : 'Not in the workbook and has no listing on Radar',
    caution: sold ? soldCaution(property) : null,
    expectedVersion: stageVersion(property),
    details: [],
    changes: [
      compare('Stage', property.construction_stage, null),
      compare('Status', property.sale_status ?? null, sold ? 'Sold' : null),
      compare('List price', property.list_price == null ? null : Number(property.list_price), null),
      compare('Notes', property.listing_notes ?? null, null),
      ...(builder === 'hph' ? [compare('Possession', savedPossession(property), null), compare('Model', property.model ?? null, null),
        compare('Size', property.size == null ? null : Number(property.size), null)] : []),
    ],
  });
  return {
    rows,
    soldRows: absent.filter(isOnMarket).map(property => absentRow(property, true)),
    unaffectedRows: absent.filter(property => !isOnMarket(property)).map(property => absentRow(property, false)),
  };
};

export const STAGE_IMPORT_PROPERTIES_QUERY = `
  SELECT p.property_id, p.community, p.block_lot, p.address, p.property_builder, p.is_our_inventory, p.listing_notes,
    p.model, p.interiors, p.possession, p.possession_buildbase, p.size,
    t.transaction_id, t.construction_stage, t.construction_stage_updated_at, t.sale_status, t.list_price, t.mls_source
  FROM public.properties p
  LEFT JOIN LATERAL (
    SELECT transaction_id, construction_stage, construction_stage_updated_at, status AS sale_status, list_price, mls_source
    FROM public.transactions WHERE property_id = p.property_id
    ORDER BY updated_on DESC, transaction_id DESC LIMIT 1
  ) t ON true
`;

// Run inside a transaction with properties/transactions locked in that order.
// Only the Happy Planet Homes import matches layouts to floor plans.
export const loadFloorPlans = async (client: { query: (...args: any[]) => Promise<any> }, builder: ImportBuilder): Promise<string[]> =>
  builder === 'hph' ? (await client.query('SELECT model_type FROM public.floor_plans')).rows.map((row: { model_type: string }) => row.model_type) : [];

export const applyStageImport = async (client: { query: (...args: any[]) => Promise<any> }, submitted: StageImportRow[],
  log?: { fileName: string; actorId: string }, sold: SoldSelection[] = [],
  builder: ImportBuilder = 'rohit') => {
  if (!Array.isArray(sold) || sold.length > MAX_STAGE_IMPORT_ROWS || sold.some(row => typeof row?.propertyId !== 'string')) {
    throw new Error('Invalid sold selection; preview the workbook again');
  }
  const source = Array.isArray(submitted) && !submitted.length && sold.length ? [] : validateStageInput(submitted);
  const { rows: properties } = await client.query(STAGE_IMPORT_PROPERTIES_QUERY);
  const floorPlans = await loadFloorPlans(client, builder);
  const fresh = previewStageRows(source, properties, builder, floorPlans);
  if (fresh.some(row => row.choice || row.status === 'Repeated')) {
    throw new Error('Choose only one workbook row for each home.');
  }
  if (fresh.some((row, index) => !['Ready', 'New property'].includes(row.status) ||
    row.status !== submitted[index].status || row.expectedVersion !== submitted[index].expectedVersion)) {
    throw new Error('Property matches or inventory values changed since preview. Preview again before importing.');
  }
  const { soldRows } = previewVarianceSheet(source, properties, builder, floorPlans);
  const soldById = new Map(soldRows.map(row => [row.propertyId, row]));
  const selling = [...new Map(sold.map(row => [row.propertyId, row])).values()].map(({ propertyId, expectedVersion }) => {
    const row = soldById.get(propertyId);
    if (!row || row.expectedVersion !== expectedVersion) {
      throw new Error('A listing to mark as sold changed since preview. Preview again before importing.');
    }
    return row;
  });

  for (const row of fresh) {
    const detail = (field: string) => [...row.details, ...row.changes].find(entry => entry.field === field && entry.changed)?.after ?? null;
    if (row.status === 'New property') {
      const { rows } = await client.query(`INSERT INTO public.properties
        (community, block_lot, address, model, interiors, listing_notes, possession, size, is_our_inventory, property_builder)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE, $9) RETURNING property_id`,
      [row.community, row.blockLot, row.address, detail('Model'), detail('Interiors'), row.importNotes, detail('Possession'), detail('Size'), BUILDERS[builder].name]);
      row.propertyId = rows[0].property_id;
    } else if (builder === 'hph') {
      await client.query(`UPDATE public.properties SET possession = COALESCE($2, possession), model = COALESCE($3, model),
        size = COALESCE($4, size) WHERE property_id = $1`, [row.propertyId, detail('Possession'), detail('Model'), detail('Size')]);
    } else if (row.changes[3].changed || row.details.length) {
      await client.query(`UPDATE public.properties SET listing_notes = COALESCE($2, listing_notes),
        model = COALESCE(NULLIF(TRIM(model), ''), $3), interiors = COALESCE(NULLIF(TRIM(interiors), ''), $4),
        possession = COALESCE(NULLIF(TRIM(possession), ''), $5) WHERE property_id = $1`,
      [row.propertyId, row.importNotes, detail('Model'), detail('Interiors'), detail('Possession')]);
    }

    // Without a listing, a row that only fills in details has no price or status to record.
    if (!row.transactionId && !row.importStatus) continue;
    if (!row.transactionId || row.changes[1].changed || row.changes[2].changed) {
      // Keep the previous listing snapshot so the existing price history retains both values.
      await client.query(`INSERT INTO public.transactions
        (property_id, status, list_price, construction_stage, dom, mls_number, mls_source, sold_price, sold_date, updated_on)
        SELECT $1, COALESCE($2, previous.status), COALESCE($3, previous.list_price), $4,
          previous.dom, previous.mls_number, COALESCE(previous.mls_source, $6),
          CASE WHEN $2 IS NULL THEN previous.sold_price END,
          CASE WHEN $2 IS NULL THEN previous.sold_date WHEN $2 = 'Sold' THEN now()::timestamp END,
          GREATEST(clock_timestamp(), previous.updated_on + INTERVAL '1 microsecond')
        FROM (SELECT 1) seed LEFT JOIN public.transactions previous ON previous.transaction_id = $5`,
      [row.propertyId, row.changes[1].changed ? row.importStatus : null, row.importPrice, row.stage, row.transactionId, BUILDERS[builder].source]);
    } else if (row.changes[0].changed) {
      await client.query(`UPDATE public.transactions SET construction_stage = $2,
        construction_stage_updated_at = now() WHERE transaction_id = $1`, [row.transactionId, row.stage]);
    }
  }

  for (const row of selling) {
    // The workbook gives no sale price, so leave it for an admin to fill in.
    await client.query(`INSERT INTO public.transactions
      (property_id, status, list_price, construction_stage, dom, mls_number, mls_source, sold_date, updated_on)
      SELECT property_id, 'Sold', list_price, construction_stage, dom, mls_number, COALESCE(mls_source, $2),
        now()::timestamp, GREATEST(clock_timestamp(), updated_on + INTERVAL '1 microsecond')
      FROM public.transactions WHERE property_id = $1
      ORDER BY updated_on DESC, transaction_id DESC LIMIT 1`, [row.propertyId, BUILDERS[builder].source]);
  }

  const added = fresh.filter(row => row.status === 'New property').length;
  const updated = fresh.length - added;
  if (log) {
    const details = [...fresh, ...selling].map(({ propertyId, address, matchedAddress, community, status, changes, details: extras }) => ({
      propertyId, address: matchedAddress ?? address, community,
      action: status === 'New property' ? 'Added' : status === 'Mark sold' ? 'Sold' : 'Updated',
      changes: [...changes, ...extras].filter(field => field.changed),
    }));
    await client.query(`INSERT INTO public.variance_sheet_import_log (file_name, actor_id, added, updated, sold, details)
      VALUES ($1, $2, $3, $4, $5, $6::jsonb)`, [log.fileName, log.actorId, added, updated, selling.length, JSON.stringify(details)]);
  }
  return { updated, added, sold: selling.length };
};
