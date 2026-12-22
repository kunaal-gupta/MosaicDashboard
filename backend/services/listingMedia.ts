import type { Pool } from 'pg';
import { createHash, randomUUID } from 'node:crypto';
import { lstat, mkdir, access, rename, unlink } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { normalizeName } from './base44SyncModel.js';

export interface ListingMedia {
  model: string;
  galleries: { id: string; title: string; kind: 'model' | 'interior'; photos: string[] }[];
  tourUrl?: string;
  floorPlanUrl?: string;
}
const storedPhoto = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\/uploads\/floor-plans\/[a-zA-Z0-9_-][a-zA-Z0-9._-]*\.(jpe?g|png|webp|gif)$/i.test(value);
const photos = (value: unknown): string[] =>
  Array.isArray(value) ? [...new Set(value.filter(storedPhoto))] : [];
const publicLink = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return;
  if (/^\/api\/inventory\/floor-plan-pdf\/[a-f0-9-]{36}$/i.test(value)) return value;
  if (/^\/uploads\/[a-zA-Z0-9/_.-]+$/.test(value) && !value.split('/').includes('..')) return value;
  try {
    const url = new URL(value);
    if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) return value;
  } catch {
    /* No public link. */
  }
};
export function resolveModelMedia(rows: any[], model: string): ListingMedia {
  const matches = rows.filter((row) => normalizeName(row.model_type) === normalizeName(model));
  if (matches.length !== 1) return { model, galleries: [] };
  const row = matches[0];
  const galleries: ListingMedia['galleries'] = [];
  const modelPhotos = photos(row.photo_paths);
  if (modelPhotos.length)
    galleries.push({ id: 'model', title: 'Model photos', kind: 'model', photos: modelPhotos });
  if (Array.isArray(row.interiors))
    for (const interior of row.interiors) {
      if (!interior || typeof interior.id !== 'string' || typeof interior.name !== 'string')
        continue;
      const images = photos(interior.photo_paths);
      if (images.length)
        galleries.push({ id: interior.id, title: interior.name, kind: 'interior', photos: images });
    }
  return {
    model: row.model_type,
    galleries,
    tourUrl: publicLink(row.tour_3d_url),
    floorPlanUrl: publicLink(row.floor_plan_pdf_path || row.floor_plan_url)
  };
}
export function resolveListingMedia(rows: any[], model: string, interior = '', builder = ''): ListingMedia {
  const media = resolveModelMedia(rows, model);
  if (normalizeName(builder) === 'happy planet homes')
    // HPH has no listing interior packages. Imported photos may still be stored
    // in gallery groups beneath the matched model. Include those groups too.
    return media;
  const name = normalizeName(interior);
  const modelRows = rows.filter((row) => normalizeName(row.model_type) === normalizeName(model));
  const namedInteriors = modelRows.length === 1 && Array.isArray(modelRows[0].interiors)
    ? modelRows[0].interiors.filter((item: any) => typeof item?.name === 'string' && normalizeName(item.name) === name)
    : [];
  const matches = name
    ? media.galleries.filter(
        (group) => group.kind === 'interior' && normalizeName(group.title) === name
      )
    : [];
  // A property's images must match both identifiers. Never fall back to model
  // photos or a different design when the listing's package is unspecified.
  return { ...media, galleries: namedInteriors.length === 1 && matches.length === 1 ? matches : [] };
}
export async function fetchListingMedia(pool: Pool, model: string, interior = '', builder = '') {
  const catalogue=await pool.query('SELECT floor_plan_id,model_type FROM public.floor_plans');
  const matches=catalogue.rows.filter(row=>normalizeName(row.model_type)===normalizeName(model));
  if(matches.length!==1)return {model,galleries:[]};
  const {rows}=await pool.query(
    'SELECT model_type, photo_paths, interiors, tour_3d_url, floor_plan_url, floor_plan_pdf_path FROM public.floor_plans WHERE floor_plan_id=$1',
    [matches[0].floor_plan_id]
  );
  return resolveListingMedia(rows, model, interior, builder);
}

export class ListingThumbnails {
  private pending = new Map<string, Promise<string>>();
  private active=0;
  private waiting:(()=>void)[]=[];
  private async acquire() {
    if(this.active<2){this.active++;return;}
    await new Promise<void>(resolve=>this.waiting.push(resolve));
  }
  private release() {
    const next=this.waiting.shift();
    if(next)next();else this.active--;
  }
  constructor(private directory = path.join(process.cwd(), 'uploads', 'floor-plans')) {}
  async get(photo: string, width: number): Promise<string> {
    if (!storedPhoto(photo) || ![480, 960, 1600].includes(width))
      throw new Error('Invalid thumbnail request.');
    const source = path.join(this.directory, path.basename(photo));
    const stat = await lstat(source);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 100 * 1024 * 1024)
      throw new Error('Image unavailable.');
    const key = createHash('sha256')
      .update(`${photo}:${stat.size}:${stat.mtimeMs}:${width}:v1`)
      .digest('hex');
    const directory = path.join(this.directory, '.thumbnails');
    const file = path.join(directory, `${key}.webp`);
    try {
      await access(file);
      return file;
    } catch {
      /* Generate once. */
    }
    if (!this.pending.has(key)) {
      this.pending.set(
        key,
        (async () => {
          await this.acquire();
          const temporary = path.join(directory, `${key}-${randomUUID()}.tmp`);
          try {
            await mkdir(directory, { recursive: true });
            await sharp(source, { limitInputPixels: 60000000, animated: false })
              .rotate()
              .resize({ width, height: width, fit: 'inside', withoutEnlargement: true })
              .webp({ quality: 78 })
              .toFile(temporary);
            await rename(temporary, file);
            return file;
          } finally {
            await unlink(temporary).catch(() => {});
            this.release();
          }
        })().finally(() => this.pending.delete(key))
      );
    }
    return this.pending.get(key)!;
  }
}
