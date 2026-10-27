export const BASE44_SYNC_SCHEMA = `
CREATE TABLE IF NOT EXISTS public.base44_floor_plan_links (
  source_id TEXT PRIMARY KEY,
  floor_plan_id UUID NOT NULL REFERENCES public.floor_plans(floor_plan_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS public.base44_photo_imports (
  import_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  floor_plan_id UUID NOT NULL REFERENCES public.floor_plans(floor_plan_id) ON DELETE CASCADE,
  interior_id TEXT NOT NULL,
  source_id TEXT NOT NULL,
  source_key TEXT NOT NULL,
  source_url TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  photo_path TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(floor_plan_id, interior_id, source_id, source_key, content_hash)
);
CREATE INDEX IF NOT EXISTS idx_base44_photo_imports_target ON public.base44_photo_imports(floor_plan_id, interior_id);
CREATE TABLE IF NOT EXISTS public.base44_sync_jobs (
  job_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  preview_id UUID NOT NULL UNIQUE,
  owner_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'running' CHECK(status IN ('running', 'completed', 'interrupted')),
  payload JSONB NOT NULL,
  report JSONB NOT NULL,
  retry_of UUID REFERENCES public.base44_sync_jobs(job_id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;
