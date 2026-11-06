-- Summer Term fix. Apply manually in the Supabase SQL editor, after
-- _handoff_summer_term.sql.
--
-- The live academic_terms table carries a UNIQUE(school_year, semester)
-- constraint (academic_terms_school_year_semester_key) that was not
-- reflected in the schema reference file this feature was planned
-- against. Since a Summer term stores semester = 1 under is_summer,
-- creating a Summer term for a school year that already has a regular
-- 1st Semester term collides on (school_year, semester) and fails with:
--   duplicate key value violates unique constraint
--   "academic_terms_school_year_semester_key"
--
-- Fix: widen the constraint to also key off is_summer, so a Summer term
-- and a regular term can coexist for the same school year/semester pair,
-- while still preventing two Summer terms (or two regular semester-1/2
-- terms) for the same school year.

ALTER TABLE public.academic_terms
  DROP CONSTRAINT academic_terms_school_year_semester_key;

ALTER TABLE public.academic_terms
  ADD CONSTRAINT academic_terms_school_year_semester_summer_key
  UNIQUE (school_year, semester, is_summer);
