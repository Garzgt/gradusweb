-- ============================================================================
-- GRADUS SCHEMA HOTFIX (2026-04-21)
-- Purpose:
-- 1) Align email-domain checks to allow only PSU or Gmail domains.
-- 2) Align handle_new_user() trigger logic with the same two-domain check.
-- 3) Seed auth.instances default row for projects missing it.
-- 4) Repair auth.users.instance_id values that are null/invalid.
--
-- This script is idempotent and safe to run multiple times.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Email-domain constraint fixes
-- ----------------------------------------------------------------------------
alter table public.profiles
  drop constraint if exists profiles_email_domain_chk;

alter table public.profiles
  add constraint profiles_email_domain_chk
  check (lower(email) ~ '^[a-z0-9._%+-]+@(pampangastateu\.edu\.ph|gmail\.com)$');

alter table public.students
  drop constraint if exists students_email_domain_chk;

alter table public.students
  add constraint students_email_domain_chk
  check (lower(email) ~ '^[a-z0-9._%+-]+@(pampangastateu\.edu\.ph|gmail\.com)$');

-- ----------------------------------------------------------------------------
-- 2) Trigger function fix (new auth user profile bootstrap)
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is null then
    return new;
  end if;

  if lower(new.email) !~ '^[a-z0-9._%+-]+@(pampangastateu\.edu\.ph|gmail\.com)$' then
    return new;
  end if;

  insert into public.profiles (user_id, email, full_name, app_role)
  values (
    new.id,
    lower(new.email),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    'student'::public.app_role
  )
  on conflict (user_id) do nothing;

  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 3) Auth instance row health fix
-- ----------------------------------------------------------------------------
insert into auth.instances (id, uuid, raw_base_config, created_at, updated_at)
values (
  '00000000-0000-0000-0000-000000000000'::uuid,
  '00000000-0000-0000-0000-000000000000'::uuid,
  '{}',
  now(),
  now()
)
on conflict (id) do update
set updated_at = now();

-- ----------------------------------------------------------------------------
-- 4) Backfill/repair users with missing or orphaned instance_id
-- ----------------------------------------------------------------------------
update auth.users u
set instance_id = '00000000-0000-0000-0000-000000000000'::uuid
where u.instance_id is null
   or not exists (
      select 1
      from auth.instances i
      where i.id = u.instance_id
   );

-- ----------------------------------------------------------------------------
-- Optional diagnostics (run manually)
-- ----------------------------------------------------------------------------
-- select conname, pg_get_constraintdef(oid)
-- from pg_constraint
-- where conname in ('profiles_email_domain_chk', 'students_email_domain_chk');
--
-- select id, uuid from auth.instances;
--
-- select count(*) as auth_schema_migrations_count
-- from auth.schema_migrations;
