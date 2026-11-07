-- Lowers the Generation End Time ceiling from 21:00 to 20:30, and adds a
-- new ceiling on Generation Start Time at 08:30 (it previously had only a
-- floor of 06:00, no DB-level upper bound). Matches the app-level
-- MAX_GENERATION_END_TIME / MAX_GENERATION_START_TIME constants in
-- lib/schedulingHours.js. 08:30 is chosen so the latest possible start
-- (08:30) plus the existing 10.5h minimum gap (19:00) still fits under the
-- new 20:30 end ceiling -- there's always at least one valid End option for
-- every allowed Start.
--
-- Idempotent: safe to run regardless of whether
-- _handoff_generation_end_time_floor_fix.sql was already applied (it
-- searches for and replaces any existing CHECK naming the old 21:00
-- ceiling, by content rather than by a specific guessed name).
--
-- Apply manually in Supabase SQL editor.

-- 1. Remove any existing CHECK constraint on generation_end_time that
--    still encodes the OLD 21:00 ceiling.
DO $$
DECLARE
  con record;
BEGIN
  FOR con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.scheduling_day_settings'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%generation_end_time%'
      AND pg_get_constraintdef(oid) ILIKE '%21:00%'
  LOOP
    EXECUTE format('ALTER TABLE public.scheduling_day_settings DROP CONSTRAINT %I', con.conname);
  END LOOP;
END $$;

-- 2. Add the new, lower 20:30 ceiling.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.scheduling_day_settings'::regclass
      AND conname = 'scheduling_day_settings_generation_end_time_ceiling_check'
  ) THEN
    ALTER TABLE public.scheduling_day_settings
      ADD CONSTRAINT scheduling_day_settings_generation_end_time_ceiling_check
      CHECK (generation_end_time <= '20:30:00'::time without time zone);
  END IF;
END $$;

-- 3. New ceiling on generation_start_time.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.scheduling_day_settings'::regclass
      AND conname = 'scheduling_day_settings_generation_start_time_ceiling_check'
  ) THEN
    ALTER TABLE public.scheduling_day_settings
      ADD CONSTRAINT scheduling_day_settings_generation_start_time_ceiling_check
      CHECK (generation_start_time <= '08:30:00'::time without time zone);
  END IF;
END $$;
