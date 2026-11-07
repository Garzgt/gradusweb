-- Fix: generation_end_time's CHECK constraint still enforces the OLD fixed
-- floor of 17:30 (from back when Generation Start Time was always a fixed
-- 07:00). Now that start time is itself configurable down to 06:00, a
-- valid end time can legitimately go as low as 16:30 (06:00 + the 10.5h
-- minimum gap) -- e.g. start 06:00 / end 16:30. The DB still rejects that
-- because of the original inline CHECK (generation_end_time >= '17:30:00').
--
-- The real floor is already correctly enforced by the cross-column
-- scheduling_day_settings_min_generation_gap_check constraint (added by
-- _handoff_generation_start_time.sql), relative to whatever
-- generation_start_time currently is. This migration only removes the
-- now-incorrect STATIC floor and keeps the 21:00 ceiling.
--
-- Safe to run even if already applied (idempotent): the DO block only
-- drops a constraint if it finds one matching, and only adds the new
-- ceiling-only constraint if it doesn't already exist.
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
      AND pg_get_constraintdef(oid) ILIKE '%generation_end_time%'
      AND pg_get_constraintdef(oid) ILIKE '%17:30%'
  LOOP
    EXECUTE format('ALTER TABLE public.scheduling_day_settings DROP CONSTRAINT %I', con.conname);
  END LOOP;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.scheduling_day_settings'::regclass
      AND conname = 'scheduling_day_settings_generation_end_time_ceiling_check'
  ) THEN
    ALTER TABLE public.scheduling_day_settings
      ADD CONSTRAINT scheduling_day_settings_generation_end_time_ceiling_check
      CHECK (generation_end_time <= '21:00:00'::time without time zone);
  END IF;
END $$;
