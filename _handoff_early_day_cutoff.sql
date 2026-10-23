ALTER TABLE public.scheduling_day_settings
  ADD COLUMN early_day_cutoff_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN early_day_cutoff_time time without time zone NOT NULL DEFAULT '15:00:00'::time without time zone
    CHECK (early_day_cutoff_time >= '10:00:00'::time without time zone
       AND early_day_cutoff_time <= '21:00:00'::time without time zone);

-- Cross-column ceiling: cutoff can never exceed generation_end_time.
-- Table-level since it references a sibling column.
ALTER TABLE public.scheduling_day_settings
  ADD CONSTRAINT scheduling_day_settings_cutoff_ceiling_check
  CHECK (early_day_cutoff_time <= generation_end_time);
