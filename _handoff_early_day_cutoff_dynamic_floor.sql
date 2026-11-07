-- "Early In, Early Out" cutoff floor: was a fixed 10:00 AM, now scales
-- with Generation Start Time (start + 8 hours) now that start itself is
-- configurable. Drops the old static inline CHECK and replaces it with a
-- cross-column floor tied to generation_start_time. The ceiling
-- (early_day_cutoff_time <= generation_end_time, via
-- scheduling_day_settings_cutoff_ceiling_check) is untouched.
--
-- This will fail loudly if the row's CURRENT stored early_day_cutoff_time
-- is already below generation_start_time + 8h at the moment this runs
-- (Postgres validates existing rows when adding a CHECK) -- worth a quick
-- glance at the current Setup page values first if unsure.
--
-- Idempotent: safe to run even if already applied.
--
-- Apply manually in Supabase SQL editor.

DO $$
DECLARE
  con record;
BEGIN
  FOR con IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.scheduling_day_settings'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%early_day_cutoff_time%'
      AND pg_get_constraintdef(oid) ILIKE '%10:00%'
  LOOP
    EXECUTE format('ALTER TABLE public.scheduling_day_settings DROP CONSTRAINT %I', con.conname);
  END LOOP;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.scheduling_day_settings'::regclass
      AND conname = 'scheduling_day_settings_cutoff_min_offset_check'
  ) THEN
    ALTER TABLE public.scheduling_day_settings
      ADD CONSTRAINT scheduling_day_settings_cutoff_min_offset_check
      CHECK (early_day_cutoff_time >= generation_start_time + interval '8 hours');
  END IF;
END $$;
