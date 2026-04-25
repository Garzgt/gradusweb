-- ============================================================================
-- GRADUS SCHEMA HOTFIX (2026-04-25B)
-- Purpose:
-- 1) Enforce current_year_level values to 1..4 on students and standing_evaluations.
-- 2) Normalize out-of-policy legacy current_year_level values before hardening.
--
-- This script is idempotent and safe to run multiple times.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1) Data normalization (legacy cleanup)
-- ----------------------------------------------------------------------------
update public.students
set current_year_level = 4
where current_year_level > 4;

update public.students
set current_year_level = 1
where current_year_level < 1;

update public.standing_evaluations
set current_year_level = 4
where current_year_level > 4;

update public.standing_evaluations
set current_year_level = 1
where current_year_level < 1;

-- ----------------------------------------------------------------------------
-- 2) Constraint hardening
-- ----------------------------------------------------------------------------
alter table public.students
  drop constraint if exists students_current_year_level_check;

alter table public.students
  add constraint students_current_year_level_check
  check (current_year_level between 1 and 4);

alter table public.standing_evaluations
  drop constraint if exists standing_evaluations_current_year_level_check;

alter table public.standing_evaluations
  add constraint standing_evaluations_current_year_level_check
  check (current_year_level between 1 and 4);

commit;

-- ----------------------------------------------------------------------------
-- Optional diagnostics (run manually)
-- ----------------------------------------------------------------------------
-- select 'students_current_year_level' as scope, count(*) as out_of_policy
-- from public.students
-- where current_year_level is not null
--   and current_year_level not between 1 and 4
-- union all
-- select 'standing_evaluations_current_year_level', count(*)
-- from public.standing_evaluations
-- where current_year_level is not null
--   and current_year_level not between 1 and 4;
