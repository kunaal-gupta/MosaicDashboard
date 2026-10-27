import { createHash } from 'node:crypto';

export type SourcePlan = { id: string; name: string; galleries?: unknown; [key: string]: unknown };
export type RadarInterior = { id: string; name: string; photo_paths: string[] };
export type RadarPlan = {
  floor_plan_id: string;
  model_type: string;
  interiors: RadarInterior[];
  photo_paths?: string[];
  starting_price?: number | string | null;
  tour_3d_url?: string | null;
  floor_plan_url?: string | null;
  updated_at?: unknown;
};
export type IncomingImage = {
  key: string;
  url: string;
  index: number;
  hash?: string;
  path?: string;
  error?: string;
  action: 'add' | 'skip' | 'update' | 'failed';
  reason?: string;
};
export type IncomingInterior = {
  key: string;
  name: string;
  images: IncomingImage[];
  warnings: string[];
};
export type SyncChoice = {
  sourceId: string;
  selected: boolean;
  targetId?: string;
  create: boolean;
  interiors: { key: string; selected: boolean; name: string }[];
};
export type PreviewInterior = IncomingInterior & {
  existingId?: string;
  existingPhotos: string[];
  selected: boolean;
};
export type PreviewPlan = {
  sourceId: string;
  sourceName: string;
  targetId?: string;
  targetName?: string;
  targetVersion?: string;
  sourceLink?: string;
  status: 'Matched' | 'New Floor Plan' | 'Needs Review';
  selected: boolean;
  create: boolean;
  warnings: string[];
  interiors: PreviewInterior[];
  details?: {
    current: SyncedModelDetails;
    incoming: SyncedModelDetails;
    changes: (keyof SyncedModelDetails)[];
  };
};
export type SyncPreview = {
  id: string;
  expiresAt: string;
  sourceVersion: string;
  plans: PreviewPlan[];
  radar: { id: string; name: string }[];
};
export type SyncEvent = {
  sourceId: string;
  plan: string;
  interior?: string;
  image?: string;
  outcome:
    | 'updated-model'
    | 'created-plan'
    | 'created-interior'
    | 'imported'
    | 'skipped'
    | 'failed'
    | 'conflict';
  message: string;
};
export type SyncReport = {
  events: SyncEvent[];
  total: number;
  processed: number;
  current: string;
  updatedModels?: number;
  createdPlans: number;
  createdInteriors: number;
  imported: number;
  skipped: number;
  failures: number;
};
export type SyncJob = {
  id: string;
  status: 'running' | 'completed' | 'interrupted';
  report: SyncReport;
  retryOf?: string;
};

export type SyncedModelDetails = {
  startingPrice?: number;
  floorPlanUrl?: string;
  tourUrl?: string;
};
export function modelDetailsFromBase44(source: SourcePlan): SyncedModelDetails {
  const details: SyncedModelDetails = {};
  const amount = Number(String(source.price ?? '').replace(/[$,\s]/g, ''));
  if (Number.isFinite(amount) && amount > 0 && amount < 10000000000)
    details.startingPrice = Math.round(amount * 100) / 100;
  const url = (value: unknown): string | undefined => {
    if (typeof value !== 'string' || !value.trim()) return;
    try {
      const parsed = new URL(value);
      if (['https:', 'http:'].includes(parsed.protocol) && !parsed.username && !parsed.password)
        return parsed.href;
    } catch {
      /* Keep Radar when Base44 has no valid plan URL. */
    }
  };
  details.floorPlanUrl = url(source.pdf_url);
  details.tourUrl = url(source.tour_url);
  return Object.fromEntries(Object.entries(details).filter(([, value]) => value !== undefined));
}
export function currentModelDetails(plan?: RadarPlan): SyncedModelDetails {
  return {
    startingPrice:
      plan?.starting_price != null && Number(plan.starting_price) > 0
        ? Number(plan.starting_price)
        : undefined,
    floorPlanUrl: plan?.floor_plan_url || undefined,
    tourUrl: plan?.tour_3d_url || undefined
  };
}

export const normalizeName = (name: string) =>
  name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
const stable = (value: unknown): unknown =>
  value instanceof Date
    ? value.toISOString()
    : Array.isArray(value)
      ? value.map(stable)
      : value && typeof value === 'object'
        ? Object.fromEntries(
            Object.entries(value)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([key, item]) => [key, stable(item)])
          )
        : value;
export const fingerprint = (value: unknown) =>
  createHash('sha256')
    .update(JSON.stringify(stable(value)))
    .digest('hex');
export const planVersion = (plan: RadarPlan) =>
  fingerprint({
    id: plan.floor_plan_id,
    name: plan.model_type,
    interiors: plan.interiors,
    startingPrice: plan.starting_price,
    tour: plan.tour_3d_url,
    floorPlan: plan.floor_plan_url,
    updated: plan.updated_at
  });

export function parseGalleries(source: SourcePlan): IncomingInterior[] {
  if (source.galleries == null) return [];
  if (!Array.isArray(source.galleries))
    return [
      {
        key: 'invalid-gallery',
        name: '',
        images: [],
        warnings: ['Gallery data is not a recognized list. Review the raw Base44 record.']
      }
    ];
  const groups = new Map<string, IncomingInterior>();
  source.galleries.forEach((raw, galleryIndex) => {
    const gallery = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    const name = String(
      gallery.interior_name ||
        gallery.design_style ||
        gallery.style ||
        gallery.name ||
        gallery.title ||
        ''
    ).trim();
    const groupKey = name ? normalizeName(name) : `unnamed-${galleryIndex}`;
    let group = groups.get(groupKey);
    if (!group) {
      group = {
        key: `gallery-${galleryIndex}`,
        name,
        images: [],
        warnings: name
          ? []
          : ['Interior name is missing. Enter the interior name before selecting it.']
      };
      groups.set(groupKey, group);
    }
    const nested = gallery.images ?? gallery.photos ?? gallery.photo_urls ?? gallery.urls;
    const images = Array.isArray(nested) ? nested : nested == null ? [raw] : [];
    if (nested != null && !Array.isArray(nested))
      group.warnings.push(
        'The gallery photo list is not recognized; inspect the raw source record.'
      );
    images.forEach((image, index) => {
      const item = image && typeof image === 'object' ? (image as Record<string, unknown>) : {};
      const url =
        typeof image === 'string'
          ? image
          : String(item.url || item.image_url || item.src || item.file_url || '');
      const key = `${galleryIndex}-${index}`;
      group!.images.push({
        key,
        url,
        index: group!.images.length,
        action: 'add',
        ...(!url ? { error: 'Photo URL is missing.', action: 'failed' as const } : {})
      });
    });
  });
  return [...groups.values()];
}

export function buildComparison(
  sources: SourcePlan[],
  radar: RadarPlan[],
  choices: SyncChoice[] = [],
  links: Record<string, string> = {}
): PreviewPlan[] {
  return sources.map((source) => {
    const choice = choices.find((item) => item.sourceId === source.id);
    const candidates = radar.filter(
      (plan) => normalizeName(plan.model_type) === normalizeName(source.name)
    );
    const linked = radar.find((plan) => plan.floor_plan_id === links[source.id]);
    const target = choice?.targetId
      ? radar.find((plan) => plan.floor_plan_id === choice.targetId)
      : linked || (candidates.length === 1 ? candidates[0] : undefined);
    const warnings: string[] = [];
    if (!normalizeName(source.name))
      warnings.push('The source floor-plan name is empty after normalization.');
    if (!target && candidates.length > 1)
      warnings.push('Multiple Radar floor plans match this name. Choose one explicitly.');
    if (choice?.targetId && !target)
      warnings.push('The selected Radar floor plan no longer exists.');
    const interiors = parseGalleries(source).map((group) => {
      const edit = choice?.interiors.find((item) => item.key === group.key);
      const name = edit ? edit.name.trim() : group.name;
      const matches =
        target?.interiors.filter((item) => normalizeName(item.name) === normalizeName(name)) || [];
      const groupWarnings = group.warnings.filter(
        (message) => !message.startsWith('Interior name is missing')
      );
      if (!normalizeName(name))
        groupWarnings.push('Interior name is missing. Enter a name before selecting it.');
      if (matches.length > 1)
        groupWarnings.push(
          'Multiple Radar interiors match this name. Resolve them in Floor Plans first.'
        );
      const existing = matches.length === 1 ? matches[0] : undefined;
      return {
        ...group,
        name,
        warnings: groupWarnings,
        existingId: existing?.id,
        existingPhotos: existing?.photo_paths || [],
        selected: edit?.selected ?? !!name
      };
    });
    const selectedNames = interiors
      .filter((item) => item.selected)
      .map((item) => normalizeName(item.name));
    if (new Set(selectedNames).size !== selectedNames.length)
      warnings.push(
        'Selected galleries resolve to duplicate interior names. Give each a unique name.'
      );
    const incoming = modelDetailsFromBase44(source);
    const current = currentModelDetails(target);
    const changes = (Object.keys(incoming) as (keyof SyncedModelDetails)[]).filter(
      (key) => incoming[key] !== current[key]
    );
    if (!interiors.length && !Object.keys(incoming).length)
      warnings.push('No interior galleries or valid model details were returned.');
    const review = warnings.length > 0 || interiors.some((item) => item.warnings.length > 0);
    return {
      sourceId: source.id,
      sourceName: source.name,
      targetId: target?.floor_plan_id,
      targetName: target?.model_type,
      targetVersion: target ? planVersion(target) : undefined,
      sourceLink: links[source.id],
      status: review ? 'Needs Review' : target ? 'Matched' : 'New Floor Plan',
      selected: choice?.selected ?? !!target,
      create: choice?.create ?? false,
      warnings,
      details: { current, incoming, changes },
      interiors
    };
  });
}
