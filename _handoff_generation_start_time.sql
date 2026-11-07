-- Configurable Generation Start Time. Apply manually in Supabase SQL editor.

ALTER TABLE public.scheduling_day_settings
  ADD COLUMN generation_start_time time without time zone
    NOT NULL DEFAULT '07:00:00'::time without time zone
    CHECK (generation_start_time >= '06:00:00'::time without time zone);

-- Cross-column: enforces the 10.5-hour minimum gap at the data layer too,
-- regardless of which of the two values a future code path changes.
-- 07:00-17:30 (today's existing default pair) satisfies this exactly
-- (10:30 >= 10:30), so no backfill is needed for the one existing row.
ALTER TABLE public.scheduling_day_settings
  ADD CONSTRAINT scheduling_day_settings_min_generation_gap_check
  CHECK (generation_end_time - generation_start_time >= interval '10 hours 30 minutes');
