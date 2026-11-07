-- Make all lecture-only, 1st-semester subjects (every department) use
-- Flexible delivery pattern, with a built-in way to undo it later.
-- Scope: subject_type = 'lecture_only' AND semester = 1. Does NOT touch
-- lecture_lab, pe, or ojt subjects (delivery_pattern means something
-- different, or nothing, for those types).
-- Run the 3 steps in order, in the Supabase SQL editor.

-- STEP 1 — Backup current values first. Run this ONCE, before the update.
-- Safe to re-run later too (it just replaces the backup), but don't re-run
-- it AFTER step 2 or you'll overwrite the backup with the new "flexible"
-- values, losing your ability to revert.
CREATE TABLE IF NOT EXISTS public._backup_delivery_pattern_sem1_lecture_only AS
SELECT id AS subject_id, delivery_pattern, now() AS backed_up_at
FROM public.subjects
WHERE subject_type = 'lecture_only' AND semester = 1;

-- STEP 2 — Apply the change.
UPDATE public.subjects
SET delivery_pattern = 'flexible', updated_at = now()
WHERE subject_type = 'lecture_only' AND semester = 1;

-- STEP 3 — Only run this if/when you want to go back to how it was
-- before Step 2. Restores each subject's own original pattern from the
-- backup table (not a blanket revert to one value), so a mix of Split
-- Lecture / Single Day / Flexible subjects goes back exactly as it was.
-- UPDATE public.subjects AS s
-- SET delivery_pattern = b.delivery_pattern, updated_at = now()
-- FROM public._backup_delivery_pattern_sem1_lecture_only AS b
-- WHERE s.id = b.subject_id;

-- Optional cleanup, once you're confident you won't need to revert:
-- DROP TABLE public._backup_delivery_pattern_sem1_lecture_only;
