-- ============================================================================
-- GRADUS SCHEMA HOTFIX (2026-04-25)
-- Purpose:
-- 1) Enforce semester values to 1 and 2 only on academic_terms, sections, subjects.
-- 2) Enforce year_level values to 1..4 only on sections and subjects.
-- 3) Normalize out-of-policy legacy rows before hardening constraints.
--
-- This script is idempotent and safe to run multiple times.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1) Data normalization (legacy cleanup)
-- ----------------------------------------------------------------------------
update public.academic_terms
set semester = 2
where semester not in (1, 2);

update public.sections
set semester = 2
where semester not in (1, 2);

update public.subjects
set semester = 2
where semester not in (1, 2);

update public.sections
set year_level = 4
where year_level > 4;

update public.sections
set year_level = 1
where year_level < 1;

update public.subjects
set year_level = 4
where year_level > 4;

update public.subjects
set year_level = 1
where year_level < 1;

-- ----------------------------------------------------------------------------
-- 2) Constraint hardening
-- ----------------------------------------------------------------------------
alter table public.academic_terms
  drop constraint if exists academic_terms_semester_check;

alter table public.academic_terms
  add constraint academic_terms_semester_check
  check (semester in (1, 2));

alter table public.sections
  drop constraint if exists sections_semester_check;

alter table public.sections
  add constraint sections_semester_check
  check (semester in (1, 2));

alter table public.sections
  drop constraint if exists sections_year_level_check;

alter table public.sections
  add constraint sections_year_level_check
  check (year_level between 1 and 4);

alter table public.subjects
  drop constraint if exists subjects_semester_check;

alter table public.subjects
  add constraint subjects_semester_check
  check (semester in (1, 2));

alter table public.subjects
  drop constraint if exists subjects_year_level_check;

alter table public.subjects
  add constraint subjects_year_level_check
  check (year_level between 1 and 4);

commit;

-- ----------------------------------------------------------------------------
-- Optional diagnostics (run manually)
-- ----------------------------------------------------------------------------
-- select 'academic_terms' as table_name, count(*) as out_of_policy
-- from public.academic_terms
-- where semester not in (1, 2)
-- union all
-- select 'sections_semester', count(*)
-- from public.sections
-- where semester not in (1, 2)
-- union all
-- select 'sections_year_level', count(*)
-- from public.sections
-- where year_level not between 1 and 4
-- union all
-- select 'subjects_semester', count(*)
-- from public.subjects
-- where semester not in (1, 2)
-- union all
-- select 'subjects_year_level', count(*)
-- from public.subjects
-- where year_level not between 1 and 4;
