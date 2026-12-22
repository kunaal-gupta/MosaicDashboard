export const BUILDING_TYPE_SCHEMA = `
  CREATE OR REPLACE FUNCTION public.correct_detached_building_type()
  RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    NEW.building_type := 'Detached Single Family';
    RETURN NEW;
  END;
  $$;

  DROP TRIGGER IF EXISTS correct_detached_building_type ON public.properties;
  CREATE TRIGGER correct_detached_building_type
  BEFORE INSERT OR UPDATE OF building_type ON public.properties
  FOR EACH ROW
  WHEN (lower(trim(NEW.building_type)) = 'detatched single family')
  EXECUTE FUNCTION public.correct_detached_building_type();

  DROP TRIGGER IF EXISTS correct_detached_building_type ON public.floor_plans;
  CREATE TRIGGER correct_detached_building_type
  BEFORE INSERT OR UPDATE OF building_type ON public.floor_plans
  FOR EACH ROW
  WHEN (lower(trim(NEW.building_type)) = 'detatched single family')
  EXECUTE FUNCTION public.correct_detached_building_type();

  UPDATE public.properties
  SET building_type = 'Detached Single Family'
  WHERE lower(trim(building_type)) = 'detatched single family';

  UPDATE public.floor_plans
  SET building_type = 'Detached Single Family'
  WHERE lower(trim(building_type)) = 'detatched single family';
`;
