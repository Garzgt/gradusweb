-- "Teachers Follow Generation End Time" is being extended to also cover
-- Start Time -- the same toggle now ignores a teacher's own configured
-- availability window on BOTH ends, not just the end. This renames the
-- underlying column to match (the stored boolean value itself needs no
-- change -- it just governs a wider effect now).
--
-- Idempotent: safe to run even if already applied.
--
-- Apply manually in Supabase SQL editor.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'scheduling_day_settings'
      AND column_name = 'ignore_teacher_window_end'
  ) THEN
    ALTER TABLE public.scheduling_day_settings
      RENAME COLUMN ignore_teacher_window_end TO ignore_teacher_window;
  END IF;
END $$;
