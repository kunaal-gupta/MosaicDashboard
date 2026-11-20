import ExcelJS from 'exceljs';
import { Readable } from 'node:stream';
import { resolveCommunityName } from './communityMatcher.js';

export const MAX_STAGE_IMPORT_ROWS = 5000;
export type StageSourceRow = { sheet: string; rowNumber: number; project: string; description: string; stageLabel: string; saleStatus?: string; listPrice?: string; newListPrice?: string; notes?: string; model?: string; style?: string };
export type StageProperty = {
  property_id: string; community: string; block_lot: string; address: string;
  transaction_id: string | null; construction_stage: number | null;
  construction_stage_updated_at: Date | string | null;
  sale_status?: string | null; list_price?: string | number | null; listing_notes?: string | null;
  is_our_inventory?: boolean | null; property_builder?: string | null;
};
export type StageImportRow = StageSourceRow & {
  community: string; blockLot: string; address: string; stage: number | null;
  status: 'Ready' | 'Unchanged' | 'Invalid' | 'Unmatched' | 'Ambiguous' | 'Duplicate' | 'No transaction' | 'New property';
  message: string; propertyId: string | null; transactionId: string | null;
  currentStage: number | null; expectedVersion: string | null;
  changes: FieldComparison[];
  matchedAddress: string | null;
  importStatus: string | null; importPrice: number | null; importNotes: string | null;
};

type FieldComparison = {
  field: string;
  before: string | number | null;
  after: string | number | null;
  changed: boolean;
};

const text = (value: unknown) => String(value ?? '').trim().replace(/\s+/g, ' ');
const token = (value: string) => text(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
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
export const readStageWorkbook = async (buffer: Buffer) => {
  // Stream cell data only. The supplied workbook contains Excel table date
  // filters that ExcelJS's full-document table parser cannot read.
  const workbook = new ExcelJS.stream.xlsx.WorkbookReader(Readable.from([buffer]), {
    worksheets: 'emit', sharedStrings: 'cache', hyperlinks: 'ignore', styles: 'ignore'
  });
  const rows: StageSourceRow[] = [];
  const ignoredSheets: string[] = [];
  let processedRows = 0;
  for await (const sheet of workbook) {
    // ExcelJS supplies worksheet names at runtime but omits them from reader typings.
    const sheetName = (sheet as unknown as { name: string }).name;
    let columns: Map<string, number> | null = null;
    for await (const row of sheet) {
      if (++processedRows > 25000) throw new Error('Workbook contains too many worksheet rows');
      if (!columns) {
        if (row.number > 20) continue;
        const headers = new Map<string, number>();
        row.eachCell((cell, col) => headers.set(token(cellText(cell)), col));
        if (headers.has('project') && headers.has('description') &&
          ['currentstage', 'salestatus', 'salesstatus', 'listprice', 'newlistprice', 'notes'].some(header => headers.has(header))) {
          columns = headers;
        }
        continue;
      }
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
        saleStatus, listPrice, newListPrice, notes, model: get('model'), style: get('style') });
      if (rows.length > MAX_STAGE_IMPORT_ROWS) throw new Error(`Upload supports at most ${MAX_STAGE_IMPORT_ROWS} property rows`);
    }
    if (!columns) ignoredSheets.push(sheetName);
  }
  if (!rows.length) throw new Error('No property rows found. Expected Project and Description plus Current Stage, Sale Status, List Price, New List Price, or Notes.');
  return { rows, ignoredSheets };
};
export const stageVersion = (p: StageProperty) => JSON.stringify([
  p.property_id, p.transaction_id, p.construction_stage, p.sale_status, p.list_price, p.listing_notes,
  p.construction_stage_updated_at ? new Date(p.construction_stage_updated_at).toISOString() : null
]);

const identity = (community: string, blockLot: string) =>
  [token(resolveCommunityName(community)), normalizeBlockLot(blockLot)].join('|');

const parseSaleStatus = (value: string) => {
  switch (text(value).toLowerCase()) {
    case 'available':
    case 'active': return 'Active';
    case 'conditional':
    case 'pending': return 'Pending';
    default: throw new Error('Sale Status must be Available, Active, Conditional, or Pending');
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
    const optional = ['saleStatus', 'listPrice', 'newListPrice', 'notes', 'model', 'style'];
    if (!row || !Number.isInteger(row.rowNumber) ||
      required.some(key => typeof row[key] !== 'string') ||
      optional.some(key => row[key] !== undefined && typeof row[key] !== 'string') ||
      [...required, ...optional].some(key => row[key]?.length > 32767)) {
      throw new Error('Invalid workbook cells; preview the workbook again');
    }
    return Object.fromEntries(['rowNumber', ...required, ...optional].map(key => [key, row[key]])) as StageSourceRow;
  });
};

export const previewStageRows = (sources: StageSourceRow[], properties: StageProperty[]): StageImportRow[] => {
  const byIdentity = new Map<string, StageProperty[]>();
  for (const property of properties) {
    const key = identity(property.community, property.block_lot);
    byIdentity.set(key, [...(byIdentity.get(key) ?? []), property]);
  }

  const rows = sources.map(source => {
    const row: StageImportRow = { ...source, community: resolveCommunityName(source.project), blockLot: '', address: '', stage: null,
      status: 'Invalid', message: '', propertyId: null, transactionId: null, currentStage: null, expectedVersion: null,
      changes: [], matchedAddress: null, importStatus: null, importPrice: null, importNotes: null };
    try {
      if (!text(source.project)) throw new Error('Project is required');
      Object.assign(row, splitStageDescription(source.description));
      const matches = byIdentity.get(identity(row.community, row.blockLot)) ?? [];
      if (matches.length > 1) { row.status = 'Ambiguous'; row.message = 'Multiple properties share this community and block/lot'; return row; }
      const property = matches[0];
      if (property && property.is_our_inventory !== undefined && property.is_our_inventory !== true) {
        row.status = 'Ambiguous'; row.message = 'This property already exists outside your inventory'; return row;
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
      if (errors.length) {
        row.message = errors.join('. ');
        return row;
      }

      if (!property) {
        row.status = 'Unmatched';
        row.message = 'A valid sale status and list price are required to add this property';
        if (!row.address) {
          row.message = 'An address is required to add a new property';
        } else if (row.importStatus && row.importPrice !== null) {
          row.status = 'New property';
          row.message = 'Add is selected by default. Choose Skip to leave this property out.';
          row.expectedVersion = identity(row.community, row.blockLot);
        }
      } else if (!row.changes.some(field => field.changed)) {
        row.status = 'Unchanged';
        row.message = 'The imported values match the inventory';
      } else if (!row.transactionId && !(row.importStatus && row.importPrice !== null)) {
        row.status = 'No transaction';
        row.message = 'Supply a sale status and list price to create the first listing';
      } else {
        row.status = 'Ready';
        row.message = 'Update this property';
      }
    } catch (error) { row.message = error instanceof Error ? error.message : 'Invalid row'; }
    return row;
  });
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (!row.blockLot) continue;
    const key = identity(row.community, row.blockLot);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  for (const row of rows) {
    if (!row.blockLot || (counts.get(identity(row.community, row.blockLot)) ?? 0) <= 1) continue;
    row.status = 'Duplicate';
    row.message = 'More than one workbook row has this community and block/lot';
  }
  return rows;
};

export const previewVarianceSheet = (sources: StageSourceRow[], properties: StageProperty[]) => {
  const rows = previewStageRows(sources, properties);
  const workbookLots = new Set(rows.filter(row => row.blockLot).map(row => identity(row.community, row.blockLot)));
  const unaffectedRows = properties
    .filter(property => property.is_our_inventory === true && ['rohithome', 'rohithomes'].includes(token(property.property_builder ?? '')) &&
      !workbookLots.has(identity(property.community, property.block_lot)))
    .map(property => ({
      propertyId: property.property_id,
      matchedAddress: property.address,
      address: property.address,
      description: '',
      community: property.community,
      blockLot: property.block_lot,
      status: 'Not in sheet',
      message: 'Rohit Homes inventory. This lot is absent from the workbook.',
      changes: [
        compare('Stage', property.construction_stage, null),
        compare('Status', property.sale_status ?? null, null),
        compare('List price', property.list_price == null ? null : Number(property.list_price), null),
        compare('Notes', property.listing_notes ?? null, null),
      ],
    }));
  return { rows, unaffectedRows };
};

export const STAGE_IMPORT_PROPERTIES_QUERY = `
  SELECT p.property_id, p.community, p.block_lot, p.address, p.property_builder, p.is_our_inventory, p.listing_notes,
    t.transaction_id, t.construction_stage, t.construction_stage_updated_at, t.sale_status, t.list_price
  FROM public.properties p
  LEFT JOIN LATERAL (
    SELECT transaction_id, construction_stage, construction_stage_updated_at, status AS sale_status, list_price
    FROM public.transactions WHERE property_id = p.property_id
    ORDER BY updated_on DESC, transaction_id DESC LIMIT 1
  ) t ON true
`;

// Run inside a transaction with properties/transactions locked in that order.
export const applyStageImport = async (client: { query: (...args: any[]) => Promise<any> }, submitted: StageImportRow[],
  log?: { fileName: string; actorId: string }) => {
  const source = validateStageInput(submitted);
  const { rows: properties } = await client.query(STAGE_IMPORT_PROPERTIES_QUERY);
  const fresh = previewStageRows(source, properties);
  if (fresh.some((row, index) => !['Ready', 'New property'].includes(row.status) ||
    row.status !== submitted[index].status || row.expectedVersion !== submitted[index].expectedVersion)) {
    throw new Error('Property matches or inventory values changed since preview. Preview again before importing.');
  }

  for (const row of fresh) {
    if (row.status === 'New property') {
      const { rows } = await client.query(`INSERT INTO public.properties
        (community, block_lot, address, model, interiors, listing_notes, is_our_inventory)
        VALUES ($1, $2, $3, $4, $5, $6, TRUE) RETURNING property_id`,
      [row.community, row.blockLot, row.address, row.model?.trim() || null, row.style?.trim() || null, row.importNotes]);
      row.propertyId = rows[0].property_id;
    } else if (row.changes[3].changed) {
      await client.query('UPDATE public.properties SET listing_notes = $2 WHERE property_id = $1', [row.propertyId, row.importNotes]);
    }

    if (!row.transactionId || row.changes[1].changed || row.changes[2].changed) {
      // Keep the previous listing snapshot so the existing price history retains both values.
      await client.query(`INSERT INTO public.transactions
        (property_id, status, list_price, construction_stage, dom, mls_number, mls_source, sold_price, sold_date, updated_on)
        SELECT $1, COALESCE($2, previous.status), COALESCE($3, previous.list_price), $4,
          previous.dom, previous.mls_number, COALESCE(previous.mls_source, 'Variance Sheet'),
          CASE WHEN $2 IS NULL THEN previous.sold_price END,
          CASE WHEN $2 IS NULL THEN previous.sold_date END,
          GREATEST(clock_timestamp(), previous.updated_on + INTERVAL '1 microsecond')
        FROM (SELECT 1) seed LEFT JOIN public.transactions previous ON previous.transaction_id = $5`,
      [row.propertyId, row.changes[1].changed ? row.importStatus : null, row.importPrice, row.stage, row.transactionId]);
    } else if (row.changes[0].changed) {
      await client.query(`UPDATE public.transactions SET construction_stage = $2,
        construction_stage_updated_at = now() WHERE transaction_id = $1`, [row.transactionId, row.stage]);
    }
  }

  const added = fresh.filter(row => row.status === 'New property').length;
  const updated = fresh.length - added;
  if (log) {
    const details = fresh.map(({ propertyId, address, matchedAddress, community, status, changes }) => ({
      propertyId, address: matchedAddress ?? address, community, action: status === 'New property' ? 'Added' : 'Updated',
      changes: changes.filter(field => field.changed),
    }));
    await client.query(`INSERT INTO public.variance_sheet_import_log (file_name, actor_id, added, updated, details)
      VALUES ($1, $2, $3, $4, $5::jsonb)`, [log.fileName, log.actorId, added, updated, JSON.stringify(details)]);
  }
  return { updated, added };
};
