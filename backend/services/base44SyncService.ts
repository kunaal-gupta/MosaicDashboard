import { downloadFloorPlanPdf, storeFloorPlanPdf } from './floorPlanPdf.js';
import type { Pool, PoolClient } from 'pg';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Base44ImageStore, downloadImage } from './base44ImageStore.js';
import { normalizeFloorPlanInteriors } from './floorPlanInteriors.js';
import {
  buildComparison,
  fingerprint,
  normalizeName,
  planVersion,
  modelDetailsFromBase44
} from './base44SyncModel.js';
import type {
  SourcePlan,
  RadarPlan,
  SyncChoice,
  SyncPreview,
  SyncJob,
  SyncReport,
  SyncEvent,
  PreviewPlan,
  IncomingImage
} from './base44SyncModel.js';

type ImportRow = {
  floor_plan_id: string;
  interior_id: string;
  source_id: string;
  source_key: string;
  source_url: string;
  content_hash: string;
  photo_path: string;
};
type CachedPreview = {
  owner: string;
  directory: string;
  sources: SourcePlan[];
  preview: SyncPreview;
  jobId?: string;
  retryOf?: string;
};
export class SyncError extends Error {
  constructor(
    message: string,
    readonly status = 409
  ) {
    super(message);
  }
}
const emptyReport = (total: number): SyncReport => ({
  events: [],
  total,
  processed: 0,
  current: 'Preparing synchronization',
  createdPlans: 0,
  updatedModels: 0,
  createdInteriors: 0,
  imported: 0,
  skipped: 0,
  failures: 0
});
const asJob = (row: any): SyncJob => ({
  id: row.job_id,
  status: row.status,
  report: row.report,
  retryOf: row.retry_of || undefined
});
const publicPreview = (preview: SyncPreview): SyncPreview => ({
  ...preview,
  plans: preview.plans.map((plan) => ({
    ...plan,
    interiors: plan.interiors.map((interior) => ({
      ...interior,
      images: interior.images.map(({ path: _path, ...image }) => image)
    }))
  }))
});

export class Base44SyncService {
  private previews = new Map<string, CachedPreview>();
  private previewing = new Set<string>();
  private active = new Set<string>();
  private preparations = new Map<
    string,
    {
      owner: string;
      created: number;
      status: 'running' | 'completed' | 'failed';
      current: string;
      completed: number;
      total: number;
      result?: SyncPreview;
      error?: string;
    }
  >();
  private previewProgress = new Map<
    string,
    (current: string, completed: number, total: number) => void
  >();
  prepare(owner: string, choices: SyncChoice[] = [], previousId?: string, retryOf?: string) {
    for (const [id, preparation] of this.preparations) {
      if (preparation.owner === owner && preparation.status === 'running') return { id };
      if (Date.now() - preparation.created > 3600000) this.preparations.delete(id);
    }
    const id = randomUUID();
    const preparation = {
      owner,
      created: Date.now(),
      status: 'running' as 'running' | 'completed' | 'failed',
      current: 'Fetching all Base44 floor plans',
      completed: 0,
      total: 0,
      result: undefined as SyncPreview | undefined,
      error: undefined as string | undefined
    };
    this.preparations.set(id, preparation);
    this.previewProgress.set(owner, (current, completed, total) =>
      Object.assign(preparation, { current, completed, total })
    );
    this.preview(owner, choices, previousId)
      .then((result) => {
        const cached = this.previews.get(result.id);
        if (cached) cached.retryOf = retryOf;
        preparation.status = 'completed';
        preparation.result = result;
        preparation.current = 'Preview ready';
      })
      .catch((error) => {
        preparation.status = 'failed';
        preparation.error = error instanceof Error ? error.message : 'Unable to prepare preview.';
      })
      .finally(() => this.previewProgress.delete(owner));
    return { id };
  }
  preparation(owner: string, id: string) {
    const preparation = this.preparations.get(id);
    if (!preparation || preparation.owner !== owner)
      throw new SyncError('Preview preparation not found. Fetch and compare again.', 404);
    const { owner: _owner, created: _created, ...result } = preparation;
    return result;
  }
  private cleanupTimer: ReturnType<typeof setInterval>;
  constructor(
    private pool: Pool,
    private fetchSources: () => Promise<SourcePlan[]>,
    private store = new Base44ImageStore(),
    private download = downloadImage,
    private maxPreviewBytes = 3 * 1024 * 1024 * 1024,
    private downloadPdf = downloadFloorPlanPdf
  ) {
    this.cleanupTimer = setInterval(() => {
      this.expire().catch(() => {});
    }, 60000);
    this.cleanupTimer.unref();
  }
  async dispose() {
    clearInterval(this.cleanupTimer);
    if (this.active.size) throw new Error('Wait for sync jobs before disposing.');
    for (const cached of this.previews.values())
      await rm(cached.directory, { recursive: true, force: true });
    this.previews.clear();
  }
  private async radar(client: Pool | PoolClient = this.pool): Promise<RadarPlan[]> {
    const { rows } = await client.query(
      `SELECT p.floor_plan_id, p.model_type, p.interiors, p.photo_paths, p.starting_price, p.tour_3d_url,
         COALESCE(pdf.source_url, p.floor_plan_url, p.floor_plan_pdf_path) AS floor_plan_url, p.updated_at
       FROM public.floor_plans p LEFT JOIN public.floor_plan_pdfs pdf USING (floor_plan_id)
       ORDER BY p.model_type, p.floor_plan_id`
    );
    return rows.map((row) => ({ ...row, interiors: normalizeFloorPlanInteriors(row.interiors) }));
  }
  private getPreview(owner: string, id: string): CachedPreview {
    const cached = this.previews.get(id);
    if (!cached || cached.owner !== owner || Date.parse(cached.preview.expiresAt) < Date.now())
      throw new SyncError('Preview expired or unavailable. Fetch and compare again.', 410);
    return cached;
  }
  private async expire() {
    for (const [id, cached] of this.previews) {
      if (
        Date.parse(cached.preview.expiresAt) < Date.now() &&
        (!cached.jobId || !this.active.has(cached.jobId))
      ) {
        this.previews.delete(id);
        await rm(cached.directory, { recursive: true, force: true });
      }
    }
  }
  async preview(
    owner: string,
    choices: SyncChoice[] = [],
    previousId?: string
  ): Promise<SyncPreview> {
    if (this.previewing.has(owner))
      throw new SyncError('A preview is already being prepared.', 429);
    this.previewing.add(owner);
    let directory: string | undefined;
    try {
      await this.expire();
      const previous = previousId ? this.getPreview(owner, previousId) : undefined;
      const sources = previous?.sources || (await this.fetchSources());
      if (
        !Array.isArray(sources) ||
        sources.some((source) => typeof source.id !== 'string' || typeof source.name !== 'string')
      )
        throw new SyncError('Invalid Base44 floor-plan records.', 502);
      if (
        choices.some((choice) => !sources.some((source) => source.id === choice.sourceId)) ||
        new Set(choices.map((choice) => choice.sourceId)).size !== choices.length
      )
        throw new SyncError('Invalid or repeated source selection.', 400);
      const radar = await this.radar();
      const links = Object.fromEntries(
        (
          await this.pool.query(
            'SELECT source_id, floor_plan_id FROM public.base44_floor_plan_links'
          )
        ).rows.map((row) => [row.source_id, row.floor_plan_id])
      );
      const imports: ImportRow[] = (
        await this.pool.query('SELECT * FROM public.base44_photo_imports')
      ).rows;
      const plans = buildComparison(sources, radar, choices, links);
      directory = await mkdtemp(path.join(tmpdir(), 'radar-base44-preview-'));
      let stagedBytes = 0;
      let budgetReached = false;
      const downloadCache = new Map<string, { path?: string; hash?: string; error?: string }>();
      const urls = [
        ...new Set(
          [...plans]
            .sort((a, b) => Number(b.selected) - Number(a.selected))
            .flatMap((plan) =>
              [...plan.interiors]
                .sort((a, b) => Number(b.selected) - Number(a.selected))
                .flatMap((interior) =>
                  interior.images.filter((image) => !image.error).map((image) => image.url)
                )
            )
        )
      ];
      let nextUrl = 0;
      let completed = 0;
      const stage = async () => {
        while (nextUrl < urls.length) {
          const url = urls[nextUrl++];
          try {
            if (budgetReached)
              throw new Error(
                'Preview staging budget reached. Select fewer plans and recheck, or explicitly confirm to retry this image during sync.'
              );
            const bytes = await this.download(url);
            if (stagedBytes + bytes.length > this.maxPreviewBytes) {
              budgetReached = true;
              throw new Error(
                'Preview staging budget reached. Select fewer plans and recheck, or explicitly confirm to retry this image during sync.'
              );
            }
            stagedBytes += bytes.length;
            downloadCache.set(url, await this.store.stage(directory!, bytes));
          } catch (error) {
            if (error instanceof SyncError) throw error;
            downloadCache.set(url, {
              error: error instanceof Error ? error.message : 'Image download failed.'
            });
          }
          completed++;
          this.previewProgress.get(owner)?.(
            'Downloading and checking incoming images',
            completed,
            urls.length
          );
        }
      };
      this.previewProgress.get(owner)?.('Downloading and checking incoming images', 0, urls.length);
      const staging = await Promise.allSettled(
        Array.from({ length: Math.min(4, urls.length) }, stage)
      );
      const failed = staging.find(
        (result): result is PromiseRejectedResult => result.status === 'rejected'
      );
      if (failed) throw failed.reason;
      const storedHashCache = new Map<string, string | undefined>();
      const plannedHashes = new Map<string, Set<string>>();
      for (const plan of plans) {
        for (const interior of plan.interiors) {
          const existingHashes = new Set<string>();
          for (const photo of interior.existingPhotos) {
            if (!storedHashCache.has(photo))
              storedHashCache.set(photo, await this.store.hashStored(photo));
            const hash = storedHashCache.get(photo);
            if (hash) existingHashes.add(hash);
          }
          const targetKey = `${plan.targetId || plan.sourceId}:${normalizeName(interior.name)}`;
          const seen = new Set([...existingHashes, ...(plannedHashes.get(targetKey) || [])]);
          for (const image of interior.images) {
            if (image.error) {
              image.action = 'failed';
              continue;
            }
            Object.assign(image, downloadCache.get(image.url));
            if (image.error) {
              image.action = 'failed';
              continue;
            }
            if (seen.has(image.hash!)) {
              image.action = 'skip';
              image.reason = existingHashes.has(image.hash!)
                ? 'Identical image already exists in this Radar interior.'
                : 'Identical image appears earlier in this incoming interior.';
            } else {
              const previousImport = imports.find(
                (item) =>
                  item.floor_plan_id === plan.targetId &&
                  item.interior_id === interior.existingId &&
                  item.source_id === plan.sourceId &&
                  (item.source_key === image.key || item.source_url === image.url)
              );
              image.action = previousImport ? 'update' : 'add';
              image.reason = previousImport
                ? 'Base44 image changed. Append the new version; keep all existing photos.'
                : 'New image for this interior.';
              seen.add(image.hash!);
            }
          }
          if (plan.selected && interior.selected) plannedHashes.set(targetKey, seen);
        }
      }
      const preview: SyncPreview = {
        id: randomUUID(),
        expiresAt: new Date(Date.now() + 30 * 60000).toISOString(),
        sourceVersion: fingerprint(sources),
        plans,
        radar: radar.map((plan) => ({ id: plan.floor_plan_id, name: plan.model_type }))
      };
      this.previews.set(preview.id, { owner, directory, sources, preview });
      // Bound temporary staging per admin without invalidating an active job.
      const older = [...this.previews].filter(
        ([id, cached]) =>
          id !== preview.id &&
          cached.owner === owner &&
          (!cached.jobId || !this.active.has(cached.jobId))
      );
      for (const [id, cached] of older) {
        this.previews.delete(id);
        await rm(cached.directory, { recursive: true, force: true });
      }
      return publicPreview(preview);
    } catch (error) {
      if (directory) await rm(directory, { recursive: true, force: true });
      throw error;
    } finally {
      this.previewing.delete(owner);
    }
  }
  async image(
    owner: string,
    previewId: string,
    sourceId: string,
    interiorKey: string,
    imageKey: string
  ) {
    const cached = this.getPreview(owner, previewId);
    const image = cached.preview.plans
      .find((plan) => plan.sourceId === sourceId)
      ?.interiors.find((interior) => interior.key === interiorKey)
      ?.images.find((item) => item.key === imageKey);
    if (!image?.path) throw new SyncError('Preview image is unavailable.', 404);
    return { bytes: await readFile(image.path), extension: path.extname(image.path).slice(1) };
  }
  async confirm(owner: string, previewId: string): Promise<SyncJob> {
    const existing = (
      await this.pool.query(
        'SELECT * FROM public.base44_sync_jobs WHERE preview_id = $1 AND owner_id = $2',
        [previewId, owner]
      )
    ).rows[0];
    if (existing) return asJob(existing);
    const cached = this.getPreview(owner, previewId);
    const selected = cached.preview.plans.filter((plan) => plan.selected);
    if (!selected.length) throw new SyncError('Select at least one floor plan.', 400);
    for (const plan of selected) {
      if (
        plan.warnings.length ||
        plan.interiors.some(
          (interior) =>
            interior.selected && (interior.warnings.length || !normalizeName(interior.name))
        )
      )
        throw new SyncError(`Resolve review warnings for ${plan.sourceName} before syncing.`, 400);
      if (!plan.targetId && !plan.create)
        throw new SyncError(`Choose Create or Skip for ${plan.sourceName}.`, 400);
      if (
        !plan.interiors.some((interior) => interior.selected) &&
        !Object.keys(plan.details?.incoming || {}).length
      )
        throw new SyncError(`Select an interior for ${plan.sourceName}.`, 400);
    }
    const latest = await this.fetchSources();
    if (fingerprint(latest) !== cached.preview.sourceVersion)
      throw new SyncError('Base44 changed after preview. Fetch and compare again.');
    const radar = await this.radar();
    for (const plan of selected) {
      if (plan.targetId) {
        const current = radar.find((item) => item.floor_plan_id === plan.targetId);
        if (!current || planVersion(current) !== plan.targetVersion)
          throw new SyncError(`${plan.targetName} changed after preview. Refresh the comparison.`);
      } else if (
        radar.some((item) => normalizeName(item.model_type) === normalizeName(plan.sourceName))
      )
        throw new SyncError(`${plan.sourceName} now exists in Radar. Refresh the comparison.`);
    }
    const report = emptyReport(
      selected.reduce(
        (count, plan) =>
          count +
          plan.interiors
            .filter((interior) => interior.selected)
            .reduce((n, interior) => n + interior.images.length, 0),
        0
      )
    );
    const payload = {
      sources: cached.sources,
      plans: cached.preview.plans,
      directory: cached.directory
    };
    const result = await this.pool.query(
      `INSERT INTO public.base44_sync_jobs(preview_id, owner_id, payload, report, retry_of) VALUES($1,$2,$3::jsonb,$4::jsonb,$5)
      ON CONFLICT(preview_id) DO UPDATE SET preview_id = EXCLUDED.preview_id RETURNING *`,
      [previewId, owner, JSON.stringify(payload), JSON.stringify(report), cached.retryOf || null]
    );
    cached.jobId = result.rows[0].job_id;
    this.launch(result.rows[0]);
    return asJob(result.rows[0]);
  }
  private launch(row: any) {
    if (this.active.has(row.job_id) || row.status !== 'running') return;
    this.active.add(row.job_id);
    setImmediate(() => {
      this.run(row)
        .catch(async () => {
          await this.pool
            .query(
              "UPDATE public.base44_sync_jobs SET status = 'interrupted', updated_at = now() WHERE job_id = $1",
              [row.job_id]
            )
            .catch(() => {});
        })
        .finally(() => {
          this.active.delete(row.job_id);
        });
    });
  }
  async job(owner: string, id: string): Promise<SyncJob> {
    const row = (
      await this.pool.query(
        'SELECT * FROM public.base44_sync_jobs WHERE job_id = $1 AND owner_id = $2',
        [id, owner]
      )
    ).rows[0];
    if (!row) throw new SyncError('Sync job not found.', 404);
    // Jobs persist across restarts; a stopped worker is explicitly retryable.
    if (
      row.status === 'running' &&
      !this.active.has(id) &&
      Date.now() - Date.parse(row.updated_at) > 120000
    ) {
      await this.pool.query(
        "UPDATE public.base44_sync_jobs SET status = 'interrupted', updated_at = now() WHERE job_id = $1",
        [id]
      );
      row.status = 'interrupted';
    }
    return asJob(row);
  }
  async retry(owner: string, id: string): Promise<{ id: string }> {
    const row = (
      await this.pool.query(
        'SELECT * FROM public.base44_sync_jobs WHERE job_id = $1 AND owner_id = $2',
        [id, owner]
      )
    ).rows[0];
    if (!row || row.status === 'running')
      throw new SyncError('Wait for the job to finish before retrying.');
    const failed = new Set<string>(
      row.status === 'interrupted'
        ? row.payload.plans
            .filter((plan: PreviewPlan) => plan.selected)
            .map((plan: PreviewPlan) => plan.sourceId)
        : row.report.events
            .filter((event: SyncEvent) => ['failed', 'conflict'].includes(event.outcome))
            .map((event: SyncEvent) => event.sourceId)
    );
    if (!failed.size) throw new SyncError('There are no failed items to retry.', 400);
    const choices: SyncChoice[] = row.payload.plans.map((plan: PreviewPlan) => ({
      sourceId: plan.sourceId,
      selected: failed.has(plan.sourceId),
      targetId: plan.targetId,
      create: plan.create,
      interiors: plan.interiors.map((interior) => ({
        key: interior.key,
        name: interior.name,
        selected: interior.selected
      }))
    }));
    return this.prepare(owner, choices, undefined, id);
  }
  private async saveReport(id: string, report: SyncReport) {
    await this.pool.query(
      'UPDATE public.base44_sync_jobs SET report = $2::jsonb, updated_at = now() WHERE job_id = $1',
      [id, JSON.stringify(report)]
    );
  }
  private event(report: SyncReport, event: SyncEvent) {
    report.events.push(event);
    if (event.outcome === 'updated-model') report.updatedModels = (report.updatedModels || 0) + 1;
    if (event.outcome === 'created-plan') report.createdPlans++;
    if (event.outcome === 'created-interior') report.createdInteriors++;
    if (event.outcome === 'imported') report.imported++;
    if (event.outcome === 'skipped') report.skipped++;
    if (event.outcome === 'failed' || event.outcome === 'conflict') report.failures++;
  }
  private async run(row: any) {
    const report: SyncReport = row.report;
    const plans: PreviewPlan[] = row.payload.plans;
    for (const plan of plans) {
      const base = { sourceId: plan.sourceId, plan: plan.sourceName };
      if (!plan.selected) {
        this.event(report, {
          ...base,
          outcome: 'skipped',
          message: 'Floor plan deselected or creation declined.'
        });
        await this.saveReport(row.job_id, report);
        continue;
      }
      report.current = `Processing ${plan.sourceName}`;
      await this.saveReport(row.job_id, report);
      const source: SourcePlan = row.payload.sources.find((item: SourcePlan) => item.id === plan.sourceId);
      const sourceDetails = modelDetailsFromBase44(source);
      const pdf = sourceDetails.floorPlanUrl
        ? await this.downloadPdf(sourceDetails.floorPlanUrl).catch(() => null)
        : undefined;
      const client = await this.pool.connect();
      const written: string[] = [];
      const before = structuredClone(report);
      try {
        await client.query('BEGIN');
        await client.query("SELECT pg_advisory_xact_lock(hashtext('radar-base44-sync'))");
        const all = await this.radar(client);
        let target = all.find((item) => item.floor_plan_id === plan.targetId);
        if (plan.targetId && (!target || planVersion(target) !== plan.targetVersion))
          throw new SyncError(
            'Radar floor plan changed after preview. Refresh before syncing this item.'
          );
        const link = (
          await client.query(
            'SELECT floor_plan_id FROM public.base44_floor_plan_links WHERE source_id = $1',
            [plan.sourceId]
          )
        ).rows[0];
        if (link?.floor_plan_id !== plan.sourceLink)
          throw new SyncError('This Base44 plan was linked to another Radar model after preview.');
        if (!target) {
          if (
            !plan.create ||
            all.some((item) => normalizeName(item.model_type) === normalizeName(plan.sourceName))
          )
            throw new SyncError('The floor-plan match changed. Refresh the preview.');
          const numeric = (value: unknown, integer = false) => {
            if (value == null || value === '') return null;
            const number = Number(String(value).replace(/[$,\s]/g, ''));
            return Number.isFinite(number) &&
              number >= 0 &&
              number < (integer ? 100 : 1000000000) &&
              (!integer || Number.isInteger(number))
              ? number
              : null;
          };
          const created = (
            await client.query(
              `INSERT INTO public.floor_plans(model_type,beds,baths,size,starting_price,tour_3d_url)
            VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,
              [
                plan.sourceName.trim(),
                numeric(source.beds, true),
                numeric(source.baths),
                numeric(source.size_sqft),
                sourceDetails.startingPrice ?? null,
                sourceDetails.tourUrl ?? null
              ]
            )
          ).rows[0];
          target = { ...created, interiors: [] };
          this.event(report, {
            ...base,
            outcome: 'created-plan',
            message: 'Created Radar floor plan.'
          });
        } else {
          target = {
            ...(
              await client.query(
                `SELECT p.*, COALESCE(pdf.source_url, p.floor_plan_url, p.floor_plan_pdf_path) AS floor_plan_url
                 FROM public.floor_plans p LEFT JOIN public.floor_plan_pdfs pdf USING (floor_plan_id)
                 WHERE p.floor_plan_id = $1 FOR UPDATE OF p`,
                [target.floor_plan_id]
              )
            ).rows[0]
          };
          target!.interiors = normalizeFloorPlanInteriors(target!.interiors);
          if (planVersion(target!) !== plan.targetVersion)
            throw new SyncError('Radar floor plan changed while acquiring the write lock. Refresh the preview.');
        }
        const targetId = target!.floor_plan_id;
        const interiors = structuredClone(target!.interiors);
        let attempted = 0;
        for (const group of plan.interiors) {
          if (!group.selected) {
            this.event(report, {
              ...base,
              interior: group.name,
              outcome: 'skipped',
              message: 'Interior deselected.'
            });
            continue;
          }
          const matches = interiors.filter(
            (item) => normalizeName(item.name) === normalizeName(group.name)
          );
          if (matches.length > 1)
            throw new SyncError(`Interior ${group.name} has ambiguous matches.`);
          let interior = matches[0];
          if (!interior) {
            if (interiors.length >= 50) throw new SyncError('The model already has 50 interiors.');
            interior = { id: randomUUID(), name: group.name.trim(), photo_paths: [] };
            interiors.push(interior);
            this.event(report, {
              ...base,
              interior: interior.name,
              outcome: 'created-interior',
              message: 'Created interior under Radar floor plan.'
            });
          }
          const hashes = new Map<string, string>();
          for (const photo of interior.photo_paths) {
            const hash = await this.store.hashStored(photo);
            if (hash) hashes.set(hash, photo);
          }
          for (const image of group.images) {
            report.current = `${plan.sourceName} → ${group.name} → photo ${image.index + 1}`;
            // Report activity independently; committed outcome totals are saved after the plan transaction.
            await this.saveReport(row.job_id, {
              ...before,
              current: report.current,
              processed: before.processed + attempted
            });
            try {
              let staged = image.path;
              let hash = image.hash;
              if (!staged || !hash) {
                const bytes = await this.download(image.url);
                const cache = await mkdtemp(path.join(tmpdir(), 'radar-base44-retry-'));
                try {
                  const result = await this.store.stage(cache, bytes);
                  staged = result.path;
                  hash = result.hash;
                  await this.applyImage(
                    client,
                    targetId,
                    interior,
                    plan,
                    image,
                    staged,
                    hash,
                    hashes,
                    written,
                    report,
                    group.images.slice(image.index + 1)
                  );
                } finally {
                  await rm(cache, { recursive: true, force: true });
                }
              } else
                await this.applyImage(
                  client,
                  targetId,
                  interior,
                  plan,
                  image,
                  staged,
                  hash,
                  hashes,
                  written,
                  report,
                  group.images.slice(image.index + 1)
                );
            } catch (error) {
              this.event(report, {
                ...base,
                interior: interior.name,
                image: image.key,
                outcome: 'failed',
                message: error instanceof Error ? error.message : 'Image import failed.'
              });
            }
            report.processed++;
            attempted++;
          }
        }
        normalizeFloorPlanInteriors(interiors);
        if (pdf === null) {
          this.event(report, {
            ...base,
            outcome: 'failed',
            message: 'The Base44 floor-plan PDF could not be copied. Retry once its source is accessible.'
          });
        }
        const detailsChanged = plan.targetId && Boolean(
          pdf ||
          (sourceDetails.startingPrice !== undefined && Number(target!.starting_price) !== sourceDetails.startingPrice) ||
          (sourceDetails.tourUrl !== undefined && target!.tour_3d_url !== sourceDetails.tourUrl)
        );
        let updated = (
          await client.query(
            `UPDATE public.floor_plans SET interiors = $2::jsonb, starting_price = COALESCE($3, starting_price),
             tour_3d_url = COALESCE($4, tour_3d_url), updated_at = now()
             WHERE floor_plan_id = $1 RETURNING *`,
            [targetId, JSON.stringify(interiors), sourceDetails.startingPrice ?? null, sourceDetails.tourUrl ?? null]
          )
        ).rows[0];
        if (pdf) {
          updated = await storeFloorPlanPdf(client, targetId, pdf, `${updated.model_type}.pdf`, sourceDetails.floorPlanUrl);
        }
        if (detailsChanged) {
          this.event(report, {
            ...base,
            outcome: 'updated-model',
            message: 'Updated the available model details and floor-plan PDF from Base44.'
          });
        }
        await client.query(
          'INSERT INTO public.base44_floor_plan_links(source_id, floor_plan_id) VALUES($1,$2) ON CONFLICT(source_id) DO UPDATE SET floor_plan_id=EXCLUDED.floor_plan_id',
          [plan.sourceId, targetId]
        );
        await client.query(
          'UPDATE public.base44_sync_jobs SET report = $2::jsonb, updated_at = now() WHERE job_id = $1',
          [row.job_id, JSON.stringify(report)]
        );
        await client.query('COMMIT');
        // Later source plans explicitly mapped to this same target must compare
        // against the version produced by this job, not its original snapshot.
        const updatedVersion = planVersion({
          ...updated,
          floor_plan_url: pdf ? sourceDetails.floorPlanUrl : target!.floor_plan_url
        });
        for (const later of plans)
          if (later !== plan && later.targetId === targetId)
            later.targetVersion = updatedVersion;
      } catch (error) {
        await client.query('ROLLBACK');
        for (const photo of written) await this.store.remove(photo);
        Object.assign(report, before);
        this.event(report, {
          ...base,
          outcome: 'conflict',
          message:
            error instanceof SyncError
              ? error.message
              : 'Unable to save this floor plan. It was rolled back; retry after refreshing.'
        });
        report.processed += plan.interiors
          .filter((interior) => interior.selected)
          .reduce((count, interior) => count + interior.images.length, 0);
        await this.saveReport(row.job_id, report);
      } finally {
        client.release();
      }
    }
    report.current = 'Synchronization complete';
    await this.pool.query(
      "UPDATE public.base44_sync_jobs SET status = 'completed', report = $2::jsonb, updated_at = now() WHERE job_id = $1",
      [row.job_id, JSON.stringify(report)]
    );
  }
  private async applyImage(
    client: PoolClient,
    targetId: string,
    interior: { id: string; name: string; photo_paths: string[] },
    plan: PreviewPlan,
    image: IncomingImage,
    staged: string,
    hash: string,
    hashes: Map<string, string>,
    written: string[],
    report: SyncReport,
    followingImages: IncomingImage[]
  ) {
    const base = {
      sourceId: plan.sourceId,
      plan: plan.sourceName,
      interior: interior.name,
      image: image.key
    };
    const duplicate = hashes.get(hash);
    if (duplicate) {
      this.event(report, {
        ...base,
        outcome: 'skipped',
        message: 'Identical image already exists in this interior; preserved existing photo.'
      });
      await this.recordImport(client, targetId, interior.id, plan.sourceId, image, hash, duplicate);
      return;
    }
    if (interior.photo_paths.length >= 500)
      throw new Error(
        'Interior has 500 photos. No photos were overwritten. Remove unwanted photos manually, then retry.'
      );
    const photoPath = await this.store.attach(staged, hash);
    written.push(photoPath);
    // Keep the source order for all incoming images and append after manual content.
    await this.recordImport(client, targetId, interior.id, plan.sourceId, image, hash, photoPath);
    // On retry, insert a previously failed earlier image before a later image
    // already imported by this sync. Never move or remove manual images.
    const laterPositions = followingImages
      .map((next) => (next.hash ? hashes.get(next.hash) : undefined))
      .filter((stored): stored is string => !!stored && path.basename(stored).startsWith('base44-'))
      .map((stored) => interior.photo_paths.indexOf(stored))
      .filter((position) => position >= 0);
    const position = laterPositions.length
      ? Math.min(...laterPositions)
      : interior.photo_paths.length;
    interior.photo_paths.splice(position, 0, photoPath);
    hashes.set(hash, photoPath);
    this.event(report, {
      ...base,
      outcome: 'imported',
      message:
        image.action === 'update'
          ? 'Appended changed Base44 image; kept the previous version.'
          : 'Downloaded and attached image to the interior.'
    });
  }
  private async recordImport(
    client: PoolClient,
    target: string,
    interior: string,
    source: string,
    image: IncomingImage,
    hash: string,
    photo: string
  ) {
    await client.query(
      `INSERT INTO public.base44_photo_imports(floor_plan_id,interior_id,source_id,source_key,source_url,content_hash,photo_path)
      VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(floor_plan_id,interior_id,source_id,source_key,content_hash) DO UPDATE SET photo_path=EXCLUDED.photo_path, source_url=EXCLUDED.source_url`,
      [target, interior, source, image.key, image.url, hash, photo]
    );
  }
}
