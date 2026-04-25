# Database Update: Enforce Year Level 1 to 4

Date: 2026-04-25
Environment: Supabase (PostgreSQL)
Status: Prepared (execution script included)

## Summary

This update enforces institutional policy for sections and subjects:
- Year level is limited to 1 through 4.
- Semester is limited to 1st and 2nd only.

This update also keeps academic term semesters aligned to 1 and 2.

## Why this update was made

The school policy for current workflows is:
- No summer term.
- Year-level selection for section and curriculum workflows is 1 to 4.

Application UI and server actions were already aligned. This patch hardens the same policy at database constraint level.

## Script to run

Run this SQL file in Supabase SQL Editor:

- Rules/FinalDatabase/Schema_Hotfix_2026_04_25.sql

## What the script does

1. Normalizes out-of-policy legacy rows
- `semester not in (1, 2)` is normalized to `2` in:
  - `public.academic_terms`
  - `public.sections`
  - `public.subjects`
- `year_level > 4` is normalized to `4` in:
  - `public.sections`
  - `public.subjects`
- `year_level < 1` is normalized to `1` in:
  - `public.sections`
  - `public.subjects`

2. Rebuilds strict check constraints
- `public.academic_terms.semester` => `IN (1, 2)`
- `public.sections.semester` => `IN (1, 2)`
- `public.sections.year_level` => `BETWEEN 1 AND 4`
- `public.subjects.semester` => `IN (1, 2)`
- `public.subjects.year_level` => `BETWEEN 1 AND 4`

## Operational impact

- Future inserts/updates outside policy ranges are blocked by DB checks.
- Super Admin section/curriculum pages stay consistent with backend constraints.
- Legacy values that used summer or year levels above 4 are normalized before constraints are applied.

## Verification checklist

After running the script, verify:

1. No out-of-policy rows remain:
- `academic_terms.semester` only 1 or 2
- `sections.semester` only 1 or 2
- `subjects.semester` only 1 or 2
- `sections.year_level` only 1 to 4
- `subjects.year_level` only 1 to 4

2. New invalid writes fail with check constraint errors.
