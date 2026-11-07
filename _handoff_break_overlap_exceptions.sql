-- Break Override feature. Apply manually in Supabase SQL editor.
-- Mirrors the existing Early In, Early Out cutoff exception columns
-- (early_cutoff_flagged / early_cutoff_approved) on schedule_entries,
-- plus the per-teacher opt-in column on teachers.

ALTER TABLE public.teachers
  ADD COLUMN break_override_enabled boolean NOT NULL DEFAULT false;

ALTER TABLE public.schedule_entries
  ADD COLUMN break_overlap_flagged boolean NOT NULL DEFAULT false,
  ADD COLUMN break_overlap_approved boolean NOT NULL DEFAULT false;
