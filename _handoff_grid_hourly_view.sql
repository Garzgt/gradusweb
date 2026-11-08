-- Manage grid display toggle: lets an admin switch the timetable's ruler
-- labels/borders between "By 30 min" (today's "7:00 -7:30" rows, the
-- existing default) and "By hour" (merged "7:00 -8:00" rows). Purely a
-- VISUAL setting -- lib/timeGrid.js's buildTimeSlots/GRID_ROW_START/
-- getRowCount/rowToTime/timeToGridRow are completely untouched by this
-- column, so 1.5h/2h/2.5h/3h/5h/6h classes keep landing on exactly the
-- same rows regardless of which display mode is active. Global,
-- DB-persisted, like every other Manage-wide setting on this table
-- (day_end_time, ignore_teacher_window, early_day_cutoff_enabled, ...) --
-- never per-browser/localStorage.
--
-- Idempotent: safe to run even if already applied.
--
-- Apply manually in Supabase SQL editor.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'scheduling_day_settings'
      AND column_name = 'grid_hourly_view'
  ) THEN
    ALTER TABLE public.scheduling_day_settings
      ADD COLUMN grid_hourly_view boolean NOT NULL DEFAULT false;
  END IF;
END $$;
