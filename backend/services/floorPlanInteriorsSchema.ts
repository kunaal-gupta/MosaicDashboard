// Safe for new installations and upgrades from floor plans without interiors.
// Keep each interior's ordered photos together; existing model photos stay intact.
export const FLOOR_PLAN_INTERIORS_SCHEMA = `
ALTER TABLE public.floor_plans
  ADD COLUMN IF NOT EXISTS interiors JSONB NOT NULL DEFAULT '[]'::jsonb;
UPDATE public.floor_plans SET interiors = '[]'::jsonb WHERE interiors IS NULL;
ALTER TABLE public.floor_plans
  ALTER COLUMN interiors SET DEFAULT '[]'::jsonb,
  ALTER COLUMN interiors SET NOT NULL;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'floor_plans_interiors_array'
      AND conrelid = 'public.floor_plans'::regclass
  ) THEN
    ALTER TABLE public.floor_plans ADD CONSTRAINT floor_plans_interiors_array
      CHECK (jsonb_typeof(interiors) = 'array');
  END IF;
END $$;
`;
