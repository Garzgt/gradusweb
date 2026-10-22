ALTER TABLE public.scheduling_day_settings
  ADD COLUMN ignore_teacher_window_end boolean NOT NULL DEFAULT false;
