-- Moves "Early Start, Early End" from a single global on/off switch to a
-- per-teacher opt-in. The shared cutoff TIME stays on scheduling_day_settings
-- (early_day_cutoff_time, unchanged) — only WHETHER it applies to a given
-- teacher moves here. Apply manually in Supabase SQL editor.

ALTER TABLE public.teachers
  ADD COLUMN early_day_cutoff_enabled boolean NOT NULL DEFAULT false;

-- Note: scheduling_day_settings.early_day_cutoff_enabled (the old global
-- switch) is intentionally left in place, just unused going forward — not
-- dropped, since removing a column is a bigger irreversible step than this
-- change actually requires.
