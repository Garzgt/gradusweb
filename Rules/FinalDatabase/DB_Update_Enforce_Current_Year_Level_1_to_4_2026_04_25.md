# Database Update: Enforce Current Year Level 1 to 4

Date: 2026-04-25
Environment: Supabase (PostgreSQL)
Status: Prepared (execution script included)

## Summary

This update enforces current year-level policy globally for student progression data:
- `students.current_year_level` limited to 1 through 4
- `standing_evaluations.current_year_level` limited to 1 through 4

## Why this update was made

Phase 1 already enforced year-level limits for sections and subjects.
This phase completes enforcement for student and standing tracking fields so year-level policy is consistent everywhere.

## Script to run

Run this SQL file in Supabase SQL Editor:

- Rules/FinalDatabase/Schema_Hotfix_2026_04_25B.sql

## What the script does

1. Normalizes out-of-policy legacy rows
- For both `students` and `standing_evaluations`:
  - `current_year_level > 4` is normalized to `4`
  - `current_year_level < 1` is normalized to `1`

2. Rebuilds strict check constraints
- `students_current_year_level_check` => `current_year_level BETWEEN 1 AND 4`
- `standing_evaluations_current_year_level_check` => `current_year_level BETWEEN 1 AND 4`

## Operational impact

- Future inserts/updates with current year level outside 1 to 4 are blocked.
- Existing invalid values are normalized before constraints are applied.
- Null values remain allowed where the schema currently allows null.

## Verification checklist

After running the script, verify:

1. No out-of-policy rows remain:
- `students.current_year_level` is null or 1 to 4
- `standing_evaluations.current_year_level` is null or 1 to 4

2. Invalid writes fail with check constraint errors.
