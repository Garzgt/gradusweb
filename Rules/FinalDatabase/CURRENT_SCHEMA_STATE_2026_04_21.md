# GRADUS FinalDatabase Current State (2026-04-21)

This note records schema-level drift fixes that were applied after the original SQL artifacts were generated.

## Canonical hotfix script

- Rules/FinalDatabase/Schema_Hotfix_2026_04_21.sql

## What changed

- Email-domain regex checks were aligned to allow only:
- @pampangastateu.edu.ph
- @gmail.com

- These checks apply to:
- public.profiles (profiles_email_domain_chk)
- public.students (students_email_domain_chk)

- Trigger function corrected:
- public.handle_new_user() now uses the same two-domain regex gate

- Auth health fixes added:
- Default auth.instances row is seeded idempotently
- auth.users.instance_id is backfilled when null/invalid

## Files updated to reflect current state

- Rules/FinalDatabase/Gradus_Run_In_Sql_EditorDB.sql
- Rules/FinalDatabase/GradusTableStructure.sql
- Rules/FinalDatabase/GradusFullDump.sql
- Rules/FinalDatabase/AdminAuth_Login_SQL_Paste.txt

## Operational reminder

For future account creation or recovery, avoid manual inserts into auth.users.
Use Supabase Authentication UI or Supabase Admin API, then sync public.profiles and public.admin_profile.
