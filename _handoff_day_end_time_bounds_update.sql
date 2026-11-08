-- Manage's "Day ends at" control just moved from a +/-30min stepper to a
-- dropdown, and its bounds changed to match: floor dropped from a fixed
-- 17:30 to 16:30 (since Generation Start Time can now go as early as
-- 06:00, the lowest generation_end_time -- day_end_time's real floor --
-- can ever be is 06:00 + the 10.5h minimum gap = 16:30), and ceiling
-- dropped from 21:00 to 20:30 to match MAX_GENERATION_END_TIME, the same
-- ceiling already used elsewhere. See lib/schedulingHours.js's
-- MIN_DAY_END_TIME/MAX_DAY_END_TIME.
--
-- This updates the column's own original inline CHECK (from the very
-- first "Admin-Extendable Day End Time" migration) to match. The real,
-- binding floor is still the live generation_end_time, enforced
-- separately and unconditionally by updateDayEndTime -- this inline check
-- is only the quick absolute pre-filter.
--
-- Idempotent: safe to run even if already applied.
--
-- Apply manually in Supabase SQL editor.

DO $$
DECLARE
  con record;
BEGIN
  FOR con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.scheduling_day_settings'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%day_end_time%'
      AND pg_get_constraintdef(oid) ILIKE '%17:30%'
      AND pg_get_constraintdef(oid) ILIKE '%21:00%'
  LOOP
    EXECUTE format('ALTER TABLE public.scheduling_day_settings DROP CONSTRAINT %I', con.conname);
  END LOOP;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.scheduling_day_settings'::regclass
      AND conname = 'scheduling_day_settings_day_end_time_bounds_check'
  ) THEN
    ALTER TABLE public.scheduling_day_settings
      ADD CONSTRAINT scheduling_day_settings_day_end_time_bounds_check
      CHECK (day_end_time >= '16:30:00'::time without time zone
         AND day_end_time <= '20:30:00'::time without time zone);
  END IF;
END $$;
