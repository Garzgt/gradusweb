-- Early Start/Early End "last resort" exceptions. When every other option is
-- exhausted and a subject would otherwise stay unscheduled, the engine may
-- place it anyway in violation of an opted-in teacher's cutoff rule, and
-- flags the resulting entry here instead of leaving it empty. Deliberately
-- separate from the real conflicts table (schedule_conflicts) — this is a
-- soft, reviewable exception, not a physical double-booking, and must never
-- be counted in the same "0 conflicts" figure used everywhere else.
-- Apply manually in Supabase SQL editor.

ALTER TABLE public.schedule_entries
  ADD COLUMN early_cutoff_flagged boolean NOT NULL DEFAULT false,
  ADD COLUMN early_cutoff_approved boolean NOT NULL DEFAULT false;
