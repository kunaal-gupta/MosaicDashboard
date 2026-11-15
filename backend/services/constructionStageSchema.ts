// Re-runnable startup migration. Preserve the original possession column once.
export const CONSTRUCTION_STAGE_SCHEMA = `
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'properties' AND column_name = 'possession_buildbase') THEN
    ALTER TABLE public.properties RENAME COLUMN possession TO possession_buildbase;
    ALTER TABLE public.properties ADD COLUMN possession TEXT;
  END IF;
END $$;

ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS construction_stage INTEGER
    CHECK (construction_stage BETWEEN 1 AND 20),
  ADD COLUMN IF NOT EXISTS construction_stage_updated_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.prepare_construction_stage()
RETURNS TRIGGER AS $$
DECLARE previous_stage INTEGER; previous_time TIMESTAMPTZ;
BEGIN
  -- Serialize transaction creation and progression for the same property.
  PERFORM 1 FROM public.properties WHERE property_id = NEW.property_id FOR UPDATE;
  IF TG_OP = 'INSERT' THEN
    SELECT construction_stage, construction_stage_updated_at
    INTO previous_stage, previous_time FROM public.transactions
    WHERE property_id = NEW.property_id
    ORDER BY updated_on DESC, transaction_id DESC LIMIT 1;
    IF NEW.construction_stage IS NULL THEN
      NEW.construction_stage := previous_stage;
      NEW.construction_stage_updated_at := previous_time;
    ELSIF NEW.construction_stage = previous_stage THEN
      NEW.construction_stage_updated_at := previous_time;
    ELSE
      NEW.construction_stage_updated_at := now();
    END IF;
  ELSIF NEW.construction_stage IS DISTINCT FROM OLD.construction_stage THEN
    IF NEW.construction_stage IS NULL THEN
      NEW.construction_stage_updated_at := NULL;
    ELSE
      -- The scheduler supplies the precise next weekly boundary.
      IF NEW.construction_stage_updated_at IS NOT DISTINCT FROM OLD.construction_stage_updated_at THEN
        NEW.construction_stage_updated_at := now();
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS transactions_prepare_construction_stage ON public.transactions;
CREATE TRIGGER transactions_prepare_construction_stage
BEFORE INSERT OR UPDATE OF construction_stage ON public.transactions
FOR EACH ROW EXECUTE FUNCTION public.prepare_construction_stage();

CREATE OR REPLACE FUNCTION public.refresh_construction_possession()
RETURNS TRIGGER AS $$
DECLARE latest_id UUID;
BEGIN
  SELECT transaction_id INTO latest_id FROM public.transactions
  WHERE property_id = NEW.property_id
  ORDER BY updated_on DESC, transaction_id DESC LIMIT 1;
  IF latest_id = NEW.transaction_id THEN
    IF NEW.construction_stage IS NOT NULL THEN
      UPDATE public.properties SET possession =
        CASE WHEN NEW.construction_stage <= 14 THEN 'Under Construction: Stage '
        ELSE 'Quick Possession: Stage ' END || NEW.construction_stage
      WHERE property_id = NEW.property_id;
    ELSIF TG_OP = 'UPDATE' THEN
      IF OLD.construction_stage IS NOT NULL THEN
        UPDATE public.properties SET possession = NULL WHERE property_id = NEW.property_id;
      END IF;
    END IF;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS transactions_refresh_construction_possession ON public.transactions;
CREATE TRIGGER transactions_refresh_construction_possession
AFTER INSERT OR UPDATE OF construction_stage ON public.transactions
FOR EACH ROW EXECUTE FUNCTION public.refresh_construction_possession();
`;

// An elapsed week is exactly seven days. Keep the remainder and catch up after
// downtime. Do not change updated_on: progression must not reorder price history.
export const ADVANCE_CONSTRUCTION_STAGES = `
WITH due AS (
  SELECT t.transaction_id,
    LEAST(20 - t.construction_stage,
      FLOOR(EXTRACT(EPOCH FROM (now() - t.construction_stage_updated_at)) / 604800)::integer) AS weeks
  FROM public.transactions t
  WHERE t.construction_stage BETWEEN 1 AND 19
    AND t.construction_stage_updated_at <= now() - INTERVAL '168 hours'
    AND t.transaction_id = (
      SELECT latest.transaction_id FROM public.transactions latest
      WHERE latest.property_id = t.property_id
      ORDER BY latest.updated_on DESC, latest.transaction_id DESC LIMIT 1
    )
)
UPDATE public.transactions t
SET construction_stage = t.construction_stage + due.weeks,
    construction_stage_updated_at = t.construction_stage_updated_at + due.weeks * INTERVAL '168 hours'
FROM due WHERE t.transaction_id = due.transaction_id AND due.weeks > 0;
`;
