# Database Update: Remove Summer Semester

Date: 2026-04-23
Environment: Supabase (PostgreSQL)
Status: Completed and verified

## Summary

This update removes Summer as a valid semester in the database.
Semester value 3 is no longer used and only semester values 1 and 2 are allowed going forward.

## Why this update was made

The school does not run summer classes.
To align system data with the academic policy, all summer references were removed from semester-based tables.

## Changes applied

1. Data normalization
- Converted all records with semester = 3 to semester = 2 in these tables:
- public.academic_terms
- public.sections
- public.subjects
- public.grade_sheet_settings
- public.student_subject_completions

2. Constraint hardening
- Updated semester check constraints so only values 1 and 2 are valid in:
- public.academic_terms
- public.sections
- public.subjects

3. Transaction safety
- Changes were executed in a transaction to keep updates consistent.

## Verification result

Post-update check for remaining semester = 3 records:

| table_name                  | still_semester_3 |
| --------------------------- | ---------------- |
| academic_terms              | 0                |
| sections                    | 0                |
| subjects                    | 0                |
| grade_sheet_settings        | 0                |
| student_subject_completions | 0                |

Result: No remaining summer-semester rows in the verified tables.

## Operational impact

- New or updated rows with semester = 3 should now fail on protected tables.
- Academic term, section, and subject semester values are now limited to 1 and 2.
- Application UI and business logic should not expose or use Summer as a selectable semester.

## Recommendation

Review all app constants and dropdown options to ensure semester labels only include:
- 1st Semester
- 2nd Semester
