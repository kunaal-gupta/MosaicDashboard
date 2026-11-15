import ExcelJS from 'exceljs';
import { Readable } from 'node:stream';
import { resolveCommunityName } from './communityMatcher.js';

export const MAX_STAGE_IMPORT_ROWS = 5000;
export type StageSourceRow = { sheet: string; rowNumber: number; project: string; description: string; stageLabel: string };
export type StageProperty = {
  property_id: string; community: string; block_lot: string; address: string;
  transaction_id: string | null; construction_stage: number | null;
  construction_stage_updated_at: Date | string | null;
};
export type StageImportRow = StageSourceRow & {
  community: string; blockLot: string; address: string; stage: number | null;
  status: 'Ready' | 'Unchanged' | 'Invalid' | 'Unmatched' | 'Ambiguous' | 'Duplicate' | 'No transaction';
  message: string; propertyId: string | null; transactionId: string | null;
  currentStage: number | null; expectedVersion: string | null;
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
  const match = text(value).match(/^(?:U\s+)?(\d+\s*[-–—/]\s*\d+)\s*,\s*(.+)$/i);
  if (!match) throw new Error('Description must contain block/lot and address, e.g. U 10-09, 34 Cheval Close');
  return { blockLot: match[1].replace(/\s/g, '').replace(/[–—/]/g, '-'), address: match[2].trim() };
};
const cellText = (cell: ExcelJS.Cell) => {
  const value = cell.value;
  if (value && typeof value === 'object' && 'formula' in value) {
    return text(value.result); // Read saved results only; never evaluate formulas.
  }
  return text(cell.text);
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
    let headerRow = 0;
    let stageColumn = 0;
    for await (const row of sheet) {
      if (++processedRows > 25000) throw new Error('Workbook contains too many worksheet rows');
      if (!headerRow) {
        if (row.number > 20) continue;
        if (token(cellText(row.getCell(1))) !== 'project' || token(cellText(row.getCell(2))) !== 'description') continue;
        row.eachCell((cell, col) => { if (token(cellText(cell)) === 'currentstage') stageColumn = col; });
        if (stageColumn) headerRow = row.number;
        continue;
      }
      const project = cellText(row.getCell(1));
      const description = cellText(row.getCell(2));
      const stageLabel = cellText(row.getCell(stageColumn));
      if (!project && !description && !stageLabel) continue;
      rows.push({ sheet: sheetName, rowNumber: row.number, project, description, stageLabel });
      if (rows.length > MAX_STAGE_IMPORT_ROWS) throw new Error(`Upload supports at most ${MAX_STAGE_IMPORT_ROWS} property rows`);
    }
    if (!headerRow) ignoredSheets.push(sheetName);
  }
  if (!rows.length) throw new Error('No property rows found. Expected Project in column A, Description in column B, and a Current Stage column.');
  return { rows, ignoredSheets };
};
export const stageVersion = (p: StageProperty) => JSON.stringify([
  p.property_id, p.transaction_id, p.construction_stage,
  p.construction_stage_updated_at ? new Date(p.construction_stage_updated_at).toISOString() : null
]);

export const previewStageRows = (sources: StageSourceRow[], properties: StageProperty[]): StageImportRow[] => {
  const byIdentity = new Map<string, StageProperty[]>();
  const identity = (community: string, blockLot: string, address: string) => [token(resolveCommunityName(community)), normalizeBlockLot(blockLot), token(address)].join('|');
  for (const property of properties) {
    const key = identity(property.community, property.block_lot, property.address);
    byIdentity.set(key, [...(byIdentity.get(key) ?? []), property]);
  }
  const rows = sources.map(source => {
    const row: StageImportRow = { ...source, community: resolveCommunityName(source.project), blockLot: '', address: '', stage: null,
      status: 'Invalid', message: '', propertyId: null, transactionId: null, currentStage: null, expectedVersion: null };
    try {
      if (!text(source.project)) throw new Error('Project is required');
      Object.assign(row, splitStageDescription(source.description));
      row.stage = parseStageLabel(source.stageLabel);
      const matches = byIdentity.get(identity(row.community, row.blockLot, row.address)) ?? [];
      if (!matches.length) { row.status = 'Unmatched'; row.message = 'No inventory property matches this community, block/lot, and address'; return row; }
      if (matches.length !== 1) { row.status = 'Ambiguous'; row.message = 'Multiple inventory properties match; resolve the duplicate before importing'; return row; }
      const property = matches[0];
      row.propertyId = property.property_id;
      row.transactionId = property.transaction_id;
      row.currentStage = property.construction_stage;
      row.expectedVersion = stageVersion(property);
      if (!property.transaction_id) { row.status = 'No transaction'; row.message = 'Property has no transaction to update'; }
      else if (property.construction_stage === row.stage) { row.status = 'Unchanged'; row.message = 'Already at this stage; weekly timer is preserved'; }
      else { row.status = 'Ready'; row.message = 'Update latest transaction and possession'; }
    } catch (error) { row.message = error instanceof Error ? error.message : 'Invalid row'; }
    return row;
  });
  const counts = new Map<string, number>();
  for (const row of rows) if (row.propertyId) counts.set(row.propertyId, (counts.get(row.propertyId) ?? 0) + 1);
  for (const row of rows) if (row.propertyId && counts.get(row.propertyId)! > 1) {
    row.status = 'Duplicate'; row.message = 'Property appears more than once in the workbook; remove duplicate rows and preview again';
  }
  return rows;
};

export const STAGE_IMPORT_PROPERTIES_QUERY = `
  SELECT p.property_id, p.community, p.block_lot, p.address,
    t.transaction_id, t.construction_stage, t.construction_stage_updated_at
  FROM public.properties p
  LEFT JOIN LATERAL (
    SELECT transaction_id, construction_stage, construction_stage_updated_at
    FROM public.transactions WHERE property_id = p.property_id
    ORDER BY updated_on DESC, transaction_id DESC LIMIT 1
  ) t ON true
  WHERE p.is_our_inventory IS TRUE
`;

// Run inside a transaction with properties/transactions locked in that order.
export const applyStageImport = async (client: { query: (...args: any[]) => Promise<any> }, submitted: StageImportRow[]) => {
  if (!Array.isArray(submitted) || !submitted.length || submitted.length > MAX_STAGE_IMPORT_ROWS) throw new Error('Select 1–5000 ready rows to import');
  if (submitted.some(row => !row || ['project', 'description', 'stageLabel', 'expectedVersion'].some(key => typeof (row as any)[key] !== 'string'))) throw new Error('Invalid preview rows; upload and preview again');
  const { rows: properties } = await client.query(STAGE_IMPORT_PROPERTIES_QUERY);
  const fresh = previewStageRows(submitted, properties);
  if (fresh.some((row, index) => row.status !== 'Ready' || row.expectedVersion !== submitted[index].expectedVersion)) {
    throw new Error('Property matches or stages changed since preview. Upload and preview again before importing.');
  }
  for (const row of fresh) {
    await client.query(`UPDATE public.transactions SET construction_stage = $2,
      construction_stage_updated_at = now() WHERE transaction_id = $1`, [row.transactionId, row.stage]);
  }
  return { updated: fresh.length };
};
