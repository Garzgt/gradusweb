-- ============================================================================
-- GRADUS FULL SUPABASE SCHEMA (Realtime + RLS + Storage)
-- Ready to paste in Supabase SQL Editor
-- 2026-04-21: Email-domain regex policy allows only @pampangastateu.edu.ph or @gmail.com.
-- ============================================================================
-- NOTES
-- 1) This script is designed for a fresh or mostly empty project.
-- 2) It is idempotent for most objects (IF NOT EXISTS / safe DO blocks).
-- 3) RLS is enabled and policies are included.
-- 4) Realtime publication registration is included.
-- 5) Storage buckets + upload policies are included.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Extensions
-- ----------------------------------------------------------------------------
create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- Enums
-- ----------------------------------------------------------------------------
do $$ begin
  if not exists (select 1 from pg_type where typname = 'app_role') then
    create type public.app_role as enum (
      'super_admin',
      'program_coordinator_admin',
      'teacher',
      'student'
    );
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'employment_type') then
    create type public.employment_type as enum ('full_time', 'part_time');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'subject_type') then
    create type public.subject_type as enum (
      'lecture_only',
      'lecture_lab',
      'pe',
      'practicum',
      'ojt',
      'internship',
      'field_study',
      'nstp'
    );
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'delivery_pattern') then
    create type public.delivery_pattern as enum (
      'split_lec_lab',
      'combined_lec_lab',
      'flexible',
      'single_day'
    );
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'venue_type') then
    create type public.venue_type as enum ('lecture', 'lab', 'open_area', 'off_campus');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'schedule_status') then
    create type public.schedule_status as enum ('draft', 'reviewed', 'published', 'archived');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'job_status') then
    create type public.job_status as enum ('pending', 'running', 'completed', 'failed', 'cancelled');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'generation_scope') then
    create type public.generation_scope as enum (
      'single_section',
      'multiple_sections',
      'year_level',
      'program',
      'whole_term'
    );
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'regeneration_mode') then
    create type public.regeneration_mode as enum (
      'generate_unscheduled',
      'replace_section',
      'full_regeneration'
    );
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'conflict_type') then
    create type public.conflict_type as enum (
      'teacher_overlap',
      'room_overlap',
      'section_overlap',
      'venue_mismatch',
      'venue_program_restriction',
      'saturday_violation',
      'other'
    );
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'loi_status') then
    create type public.loi_status as enum (
      'submitted_early',
      'waiting_schedule',
      'ready_for_review',
      'pending',
      'approved',
      'rejected',
      'enrolled',
      'cancelled'
    );
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'irregular_plan_status') then
    create type public.irregular_plan_status as enum (
      'draft',
      'pending_review',
      'approved',
      'rejected',
      'correction_requested',
      'enrolled',
      'cancelled'
    );
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'plan_item_status') then
    create type public.plan_item_status as enum (
      'selected',
      'approved',
      'rejected',
      'waitlisted'
    );
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'enrollment_type') then
    create type public.enrollment_type as enum ('regular', 'irregular');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'enrollment_status') then
    create type public.enrollment_status as enum ('enrolled', 'dropped', 'withdrawn', 'completed');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'grade_status') then
    create type public.grade_status as enum ('draft', 'posted');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'grading_period') then
    create type public.grading_period as enum ('midterm', 'final');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'standing_status') then
    create type public.standing_status as enum ('regular', 'irregular');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'academic_history_status') then
    create type public.academic_history_status as enum (
      'pending_term',
      'not_applicable',
      'incomplete',
      'complete'
    );
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'student_type') then
    create type public.student_type as enum ('fresh', 'regular', 'irregular');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'approval_decision') then
    create type public.approval_decision as enum ('approved', 'rejected', 'overridden');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'class_type') then
    create type public.class_type as enum ('lab', 'non_lab');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'notification_type') then
    create type public.notification_type as enum (
      'schedule_published',
      'loi_submitted',
      'loi_decision',
      'irregular_plan_submitted',
      'irregular_plan_decision',
      'grade_posted',
      'general'
    );
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- Utility functions and triggers (base)
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.normalize_subject_code(p_code text)
returns text
language sql
immutable
as $$
  select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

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
-- Core identity and master tables
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  app_role public.app_role not null,
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_email_domain_chk
    check (lower(email) ~ '^[a-z0-9._%+-]+@(pampangastateu\.edu\.ph|gmail\.com)$')
);

create table if not exists public.programs (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint programs_code_chk check (code in ('BSIT', 'BSBA', 'BEED', 'BSHM'))
);

insert into public.programs (code, name)
values
  ('BSIT', 'Bachelor of Science in Information Technology'),
  ('BSBA', 'Bachelor of Science in Business Administration'),
  ('BEED', 'Bachelor of Elementary Education'),
  ('BSHM', 'Bachelor of Science in Hospitality Management')
on conflict (code) do nothing;

create table if not exists public.admin_profile (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  program_id uuid references public.programs(id) on delete set null,
  title text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(user_id) on delete set null,
  employee_no text unique,
  first_name text not null,
  middle_name text,
  last_name text not null,
  employment_type public.employment_type not null default 'full_time',
  max_teaching_days integer not null default 6 check (max_teaching_days between 1 and 6),
  max_load_units numeric(5,2) not null default 24,
  department_tags text[] not null default '{}',
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(user_id) on delete set null,
  student_number text not null unique,
  email text not null unique,
  first_name text not null,
  middle_name text,
  last_name text not null,
  contact_number text,
  program_id uuid not null references public.programs(id) on delete restrict,
  student_type public.student_type,
  standing_status public.standing_status,
  academic_history_status public.academic_history_status,
  current_year_level integer check (current_year_level between 1 and 6),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint students_email_domain_chk
    check (lower(email) ~ '^[a-z0-9._%+-]+@(pampangastateu\.edu\.ph|gmail\.com)$')
);

create table if not exists public.academic_terms (
  id uuid primary key default gen_random_uuid(),
  school_year text not null,
  semester smallint not null check (semester in (1, 2, 3)),
  start_date date,
  end_date date,
  is_active boolean not null default false,
  is_locked boolean not null default false,
  created_by uuid references public.profiles(user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_year, semester)
);

create unique index if not exists ux_academic_terms_single_active
on public.academic_terms ((is_active))
where is_active = true;

create table if not exists public.curriculum_versions (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs(id) on delete restrict,
  name text not null,
  effective_from_term_id uuid references public.academic_terms(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (program_id, name)
);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  curriculum_version_id uuid not null references public.curriculum_versions(id) on delete cascade,
  program_id uuid not null references public.programs(id) on delete restrict,
  subject_code text not null,
  normalized_subject_code text not null,
  title text not null,
  year_level integer not null check (year_level between 1 and 6),
  semester smallint not null check (semester in (1, 2, 3)),
  lec_units numeric(5,2) not null default 0,
  lab_units numeric(5,2) not null default 0,
  credit_units numeric(5,2) not null,
  subject_type public.subject_type not null,
  delivery_pattern public.delivery_pattern not null,
  required_venue_type public.venue_type,
  required_venue_subtype text,
  color_hex text default '#3b82f6',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint subjects_code_unique_per_curriculum
    unique (curriculum_version_id, normalized_subject_code),
  constraint subjects_color_hex_chk
    check (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  constraint subjects_nstp_rule_chk
    check (
      subject_type <> 'nstp'::public.subject_type
      or (
        lec_units = 0
        and lab_units = 0
        and credit_units = 3
        and delivery_pattern = 'single_day'::public.delivery_pattern
      )
    ),
  constraint subjects_pe_rule_chk
    check (
      subject_type <> 'pe'::public.subject_type
      or (
        lec_units = 0
        and lab_units = 0
        and credit_units = 2
        and delivery_pattern = 'single_day'::public.delivery_pattern
      )
    )
);

create table if not exists public.subject_prerequisites (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  prerequisite_subject_id uuid not null references public.subjects(id) on delete cascade,
  minimum_grade numeric(5,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (subject_id, prerequisite_subject_id),
  constraint subject_prereq_not_self_chk check (subject_id <> prerequisite_subject_id)
);

create table if not exists public.sections (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references public.academic_terms(id) on delete restrict,
  program_id uuid not null references public.programs(id) on delete restrict,
  curriculum_version_id uuid not null references public.curriculum_versions(id) on delete restrict,
  section_code text not null,
  year_level integer not null check (year_level between 1 and 6),
  semester smallint not null check (semester in (1, 2, 3)),
  capacity integer not null default 40 check (capacity > 0),
  enrolled_count integer not null default 0 check (enrolled_count >= 0),
  saturday_blocked boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (term_id, section_code),
  constraint sections_enrolled_le_capacity_chk check (enrolled_count <= capacity)
);

create table if not exists public.venues (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  venue_type public.venue_type not null,
  venue_subtype text,
  capacity integer check (capacity is null or capacity > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.venue_program_restrictions (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  program_id uuid not null references public.programs(id) on delete cascade,
  is_allowed boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (venue_id, program_id)
);

create table if not exists public.teacher_availability (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  term_id uuid not null references public.academic_terms(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 1 and 6),
  start_time time not null,
  end_time time not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint teacher_availability_time_chk check (end_time > start_time)
);

create table if not exists public.teacher_subject_assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  term_id uuid not null references public.academic_terms(id) on delete cascade,
  program_id uuid references public.programs(id) on delete set null,
  assigned_by uuid references public.profiles(user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (teacher_id, subject_id, term_id)
);

-- ----------------------------------------------------------------------------
-- Scheduling tables
-- ----------------------------------------------------------------------------
create table if not exists public.schedule_generation_logs (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references public.academic_terms(id) on delete restrict,
  program_id uuid references public.programs(id) on delete set null,
  scope public.generation_scope not null,
  regeneration_mode public.regeneration_mode not null,
  strategy text not null default 'auto_best',
  status public.job_status not null default 'pending',
  started_by uuid references public.profiles(user_id) on delete set null,
  started_at timestamptz,
  finished_at timestamptz,
  summary jsonb not null default '{}'::jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.schedule_publications (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references public.academic_terms(id) on delete cascade,
  program_id uuid references public.programs(id) on delete set null,
  version_no integer not null default 1,
  status public.schedule_status not null default 'draft',
  published_by uuid references public.profiles(user_id) on delete set null,
  published_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists ux_schedule_publications_term_program_version
on public.schedule_publications (term_id, coalesce(program_id, '00000000-0000-0000-0000-000000000000'::uuid), version_no);

create table if not exists public.schedule_entries (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references public.academic_terms(id) on delete cascade,
  program_id uuid not null references public.programs(id) on delete restrict,
  curriculum_version_id uuid references public.curriculum_versions(id) on delete set null,
  section_id uuid not null references public.sections(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete restrict,
  teacher_id uuid references public.teachers(id) on delete set null,
  venue_id uuid references public.venues(id) on delete set null,
  generation_log_id uuid references public.schedule_generation_logs(id) on delete set null,
  publication_id uuid references public.schedule_publications(id) on delete set null,
  day_of_week smallint not null check (day_of_week between 1 and 6),
  start_time time not null,
  end_time time not null,
  duration_minutes integer generated always as ((extract(epoch from (end_time - start_time)) / 60)::integer) stored,
  session_type text,
  schedule_status public.schedule_status not null default 'draft',
  is_manual boolean not null default false,
  conflict_flag boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint schedule_entries_time_chk check (end_time > start_time)
);

create table if not exists public.schedule_conflicts (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references public.academic_terms(id) on delete cascade,
  program_id uuid references public.programs(id) on delete set null,
  generation_log_id uuid references public.schedule_generation_logs(id) on delete set null,
  schedule_entry_id uuid references public.schedule_entries(id) on delete cascade,
  conflict_type public.conflict_type not null,
  severity smallint not null default 3 check (severity between 1 and 5),
  description text not null,
  metadata jsonb not null default '{}'::jsonb,
  is_resolved boolean not null default false,
  resolved_by uuid references public.profiles(user_id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.schedule_publication_items (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references public.schedule_publications(id) on delete cascade,
  schedule_entry_id uuid not null references public.schedule_entries(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (publication_id, schedule_entry_id)
);

create or replace view public.published_schedule_offerings_view as
select
  se.id as schedule_entry_id,
  se.term_id,
  at.school_year,
  at.semester,
  se.program_id,
  p.code as program_code,
  se.section_id,
  s.section_code,
  s.year_level,
  se.subject_id,
  sub.subject_code,
  sub.title as subject_title,
  sub.subject_type,
  se.teacher_id,
  concat_ws(' ', t.first_name, t.last_name) as teacher_name,
  se.venue_id,
  v.name as venue_name,
  se.day_of_week,
  se.start_time,
  se.end_time,
  se.session_type
from public.schedule_entries se
join public.academic_terms at on at.id = se.term_id
join public.programs p on p.id = se.program_id
join public.sections s on s.id = se.section_id
join public.subjects sub on sub.id = se.subject_id
left join public.teachers t on t.id = se.teacher_id
left join public.venues v on v.id = se.venue_id
where se.schedule_status = 'published'::public.schedule_status;

-- ----------------------------------------------------------------------------
-- Student progress + enrollment + approvals
-- ----------------------------------------------------------------------------
create table if not exists public.student_subject_completions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete restrict,
  term_taken text not null,
  school_year text,
  semester smallint,
  grade_text text,
  grade_numeric numeric(5,2),
  remarks text,
  passed boolean not null,
  units numeric(5,2),
  imported_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, subject_id, term_taken)
);

create table if not exists public.standing_evaluations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  term_id uuid not null references public.academic_terms(id) on delete cascade,
  previous_standing public.standing_status,
  new_standing public.standing_status not null,
  current_year_level integer check (current_year_level between 1 and 6),
  reason text,
  details jsonb not null default '{}'::jsonb,
  evaluated_by uuid references public.profiles(user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, term_id)
);

create table if not exists public.letters_of_intent (
  id uuid primary key default gen_random_uuid(),
  loi_code text unique,
  student_id uuid not null references public.students(id) on delete cascade,
  term_id uuid not null references public.academic_terms(id) on delete cascade,
  program_id uuid not null references public.programs(id) on delete restrict,
  section_id uuid references public.sections(id) on delete set null,
  total_subjects integer,
  total_units numeric(6,2),
  status public.loi_status not null default 'pending',
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(user_id) on delete set null,
  reviewer_role public.app_role,
  decision_reason text,
  override_by uuid references public.profiles(user_id) on delete set null,
  override_reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, term_id)
);

create table if not exists public.irregular_plans (
  id uuid primary key default gen_random_uuid(),
  plan_code text unique,
  student_id uuid not null references public.students(id) on delete cascade,
  term_id uuid not null references public.academic_terms(id) on delete cascade,
  program_id uuid not null references public.programs(id) on delete restrict,
  home_section_id uuid references public.sections(id) on delete set null,
  status public.irregular_plan_status not null default 'draft',
  recommended_units numeric(6,2),
  approved_units numeric(6,2),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(user_id) on delete set null,
  decision_reason text,
  override_by uuid references public.profiles(user_id) on delete set null,
  override_reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, term_id)
);

create table if not exists public.irregular_plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.irregular_plans(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete restrict,
  section_id uuid references public.sections(id) on delete set null,
  schedule_entry_id uuid references public.schedule_entries(id) on delete set null,
  units numeric(6,2),
  is_retake boolean not null default false,
  is_advance boolean not null default false,
  status public.plan_item_status not null default 'selected',
  validation_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (plan_id, subject_id, section_id)
);

create table if not exists public.approval_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.profiles(user_id) on delete restrict,
  actor_role public.app_role not null,
  program_id uuid references public.programs(id) on delete set null,
  target_table text not null,
  target_id uuid not null,
  decision public.approval_decision not null,
  reason text not null,
  previous_state jsonb,
  new_state jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Admin auth security
-- ----------------------------------------------------------------------------
create table if not exists public.password_reset_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token_hash text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  unique (token_hash)
);

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  event text not null,
  user_id uuid references auth.users(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  term_id uuid not null references public.academic_terms(id) on delete cascade,
  program_id uuid not null references public.programs(id) on delete restrict,
  section_id uuid references public.sections(id) on delete set null,
  subject_id uuid not null references public.subjects(id) on delete restrict,
  schedule_entry_id uuid references public.schedule_entries(id) on delete set null,
  source_loi_id uuid references public.letters_of_intent(id) on delete set null,
  source_irregular_plan_id uuid references public.irregular_plans(id) on delete set null,
  enrollment_type public.enrollment_type not null,
  status public.enrollment_status not null default 'enrolled',
  enrolled_at timestamptz not null default now(),
  dropped_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, term_id, subject_id)
);

-- ----------------------------------------------------------------------------
-- Grading model
-- ----------------------------------------------------------------------------
create table if not exists public.class_offerings (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references public.academic_terms(id) on delete cascade,
  program_id uuid not null references public.programs(id) on delete restrict,
  section_id uuid not null references public.sections(id) on delete restrict,
  subject_id uuid not null references public.subjects(id) on delete restrict,
  teacher_id uuid not null references public.teachers(id) on delete restrict,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (term_id, section_id, subject_id, teacher_id)
);

create table if not exists public.grade_sheet_settings (
  class_offering_id uuid primary key references public.class_offerings(id) on delete cascade,
  semester smallint,
  academic_year text,
  subject_code text,
  subject_description text,
  class_section text,
  class_type public.class_type not null default 'non_lab',
  weight_attendance numeric(6,2) not null default 0,
  weight_quizzes numeric(6,2) not null default 0,
  weight_activities numeric(6,2) not null default 0,
  weight_recitation numeric(6,2) not null default 0,
  weight_laboratory numeric(6,2) not null default 0,
  weight_major_exam numeric(6,2) not null default 0,
  total_weight numeric(6,2) generated always as (
    coalesce(weight_attendance, 0)
    + coalesce(weight_quizzes, 0)
    + coalesce(weight_activities, 0)
    + coalesce(weight_recitation, 0)
    + coalesce(weight_laboratory, 0)
    + coalesce(weight_major_exam, 0)
  ) stored,
  is_locked boolean not null default false,
  locked_at timestamptz,
  locked_by uuid references public.profiles(user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.grade_attendance_entries (
  id uuid primary key default gen_random_uuid(),
  class_offering_id uuid not null references public.class_offerings(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  meeting_date date not null,
  period public.grading_period not null,
  attendance_value numeric(6,2) not null,
  created_by uuid references public.profiles(user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (class_offering_id, student_id, meeting_date, period)
);

create table if not exists public.grade_components (
  id uuid primary key default gen_random_uuid(),
  class_offering_id uuid not null references public.class_offerings(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  period public.grading_period not null,
  quizzes_raw numeric(8,2),
  quizzes_transmuted numeric(8,2),
  quizzes_weighted numeric(8,2),
  activities_raw numeric(8,2),
  activities_transmuted numeric(8,2),
  activities_weighted numeric(8,2),
  attendance_raw numeric(8,2),
  attendance_weighted numeric(8,2),
  recitation_raw numeric(8,2),
  recitation_weighted numeric(8,2),
  laboratory_raw numeric(8,2),
  laboratory_transmuted numeric(8,2),
  laboratory_weighted numeric(8,2),
  major_exam_raw numeric(8,2),
  major_exam_transmuted numeric(8,2),
  major_exam_weighted numeric(8,2),
  term_grade_numeric numeric(8,2),
  term_grade_label text not null default 'NORMAL' check (term_grade_label in ('NORMAL', 'DRP', 'FA')),
  status public.grade_status not null default 'draft',
  posted_at timestamptz,
  posted_by uuid references public.profiles(user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (class_offering_id, student_id, period)
);

create table if not exists public.grades (
  id uuid primary key default gen_random_uuid(),
  class_offering_id uuid not null references public.class_offerings(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  midterm_grade text,
  final_term_grade text,
  midterm_points numeric(8,2),
  final_term_points numeric(8,2),
  incentive_points numeric(8,2) not null default 0,
  final_points numeric(8,2),
  equivalent_grade numeric(8,2),
  remarks text,
  status public.grade_status not null default 'draft',
  posted_at timestamptz,
  posted_by uuid references public.profiles(user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (class_offering_id, student_id)
);

create table if not exists public.grade_audit_logs (
  id uuid primary key default gen_random_uuid(),
  class_offering_id uuid references public.class_offerings(id) on delete set null,
  student_id uuid references public.students(id) on delete set null,
  actor_id uuid not null references public.profiles(user_id) on delete restrict,
  actor_role public.app_role not null,
  action_type text not null,
  before_value jsonb,
  after_value jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Honors + notifications + media registry
-- ----------------------------------------------------------------------------
create table if not exists public.academic_honors (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  term_id uuid not null references public.academic_terms(id) on delete cascade,
  honor_type text not null check (honor_type in ('presidents_list', 'deans_list')),
  gwa numeric(5,2) not null,
  certificate_url text,
  awarded_by uuid references public.profiles(user_id) on delete set null,
  awarded_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, term_id, honor_type)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_user_id uuid not null references public.profiles(user_id) on delete cascade,
  recipient_role public.app_role,
  program_id uuid references public.programs(id) on delete set null,
  notification_type public.notification_type not null default 'general',
  title text not null,
  message text not null,
  link text,
  metadata jsonb not null default '{}'::jsonb,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.media_uploads (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references public.profiles(user_id) on delete cascade,
  related_table text,
  related_id uuid,
  bucket_id text not null,
  object_path text not null unique,
  mime_type text,
  size_bytes bigint,
  width integer,
  height integer,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint media_uploads_size_chk check (size_bytes is null or size_bytes >= 0)
);

-- ----------------------------------------------------------------------------
-- Derived helper view for student posted grades only
-- ----------------------------------------------------------------------------
create or replace view public.student_posted_grades_view as
select
  g.id as grade_id,
  g.student_id,
  g.class_offering_id,
  co.term_id,
  co.program_id,
  co.section_id,
  co.subject_id,
  sub.subject_code,
  sub.title as subject_title,
  g.midterm_grade,
  g.final_term_grade,
  g.final_points,
  g.equivalent_grade,
  g.remarks,
  g.posted_at
from public.grades g
join public.class_offerings co on co.id = g.class_offering_id
join public.subjects sub on sub.id = co.subject_id
where g.status = 'posted'::public.grade_status;

-- ----------------------------------------------------------------------------
-- Data consistency triggers
-- ----------------------------------------------------------------------------
create or replace function public.subjects_set_normalized_code()
returns trigger
language plpgsql
as $$
begin
  new.normalized_subject_code = public.normalize_subject_code(new.subject_code);
  return new;
end;
$$;

drop trigger if exists trg_subjects_set_normalized_code on public.subjects;
create trigger trg_subjects_set_normalized_code
before insert or update of subject_code
on public.subjects
for each row
execute function public.subjects_set_normalized_code();

create or replace function public.sections_set_year1_saturday_blocked()
returns trigger
language plpgsql
as $$
begin
  if new.year_level = 1 then
    new.saturday_blocked = true;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sections_set_year1_saturday_blocked on public.sections;
create trigger trg_sections_set_year1_saturday_blocked
before insert or update of year_level
on public.sections
for each row
execute function public.sections_set_year1_saturday_blocked();

create or replace function public.sync_section_enrolled_count()
returns trigger
language plpgsql
as $$
declare
  v_section_id uuid;
  v_old_section_id uuid;
begin
  if tg_op = 'DELETE' then
    v_section_id := old.section_id;
  else
    v_section_id := new.section_id;
  end if;

  if tg_op = 'UPDATE' then
    v_old_section_id := old.section_id;
  end if;

  if v_section_id is not null then
    update public.sections s
    set enrolled_count = (
      select count(*)
      from public.enrollments e
      where e.section_id = v_section_id
        and e.status = 'enrolled'::public.enrollment_status
    )
    where s.id = v_section_id;
  end if;

  if v_old_section_id is not null and v_old_section_id <> v_section_id then
    update public.sections s
    set enrolled_count = (
      select count(*)
      from public.enrollments e
      where e.section_id = v_old_section_id
        and e.status = 'enrolled'::public.enrollment_status
    )
    where s.id = v_old_section_id;
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_sync_section_enrolled_count on public.enrollments;
create trigger trg_sync_section_enrolled_count
after insert or update or delete
on public.enrollments
for each row
execute function public.sync_section_enrolled_count();

-- Updated_at trigger attachment
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles',
    'programs',
    'admin_profile',
    'teachers',
    'students',
    'academic_terms',
    'curriculum_versions',
    'subjects',
    'subject_prerequisites',
    'sections',
    'venues',
    'venue_program_restrictions',
    'teacher_availability',
    'teacher_subject_assignments',
    'schedule_generation_logs',
    'schedule_publications',
    'schedule_entries',
    'schedule_conflicts',
    'student_subject_completions',
    'standing_evaluations',
    'letters_of_intent',
    'irregular_plans',
    'irregular_plan_items',
    'approval_audit_logs',
    'enrollments',
    'class_offerings',
    'grade_sheet_settings',
    'grade_attendance_entries',
    'grade_components',
    'grades',
    'grade_audit_logs',
    'academic_honors',
    'notifications',
    'media_uploads'
  ] LOOP
    EXECUTE format('drop trigger if exists trg_set_updated_at on public.%I;', t);
    EXECUTE format('create trigger trg_set_updated_at before update on public.%I for each row execute function public.set_updated_at();', t);
  END LOOP;
END $$;

-- Auth hook trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- Indexes
-- ----------------------------------------------------------------------------
create index if not exists idx_students_program_id on public.students(program_id);
create index if not exists idx_students_user_id on public.students(user_id);
create index if not exists idx_students_standing_status on public.students(standing_status);

create index if not exists idx_subjects_program_year_sem on public.subjects(program_id, year_level, semester);
create index if not exists idx_sections_term_program on public.sections(term_id, program_id);
create index if not exists idx_sections_year_semester on public.sections(year_level, semester);

create index if not exists idx_tsa_term_subject on public.teacher_subject_assignments(term_id, subject_id);
create index if not exists idx_teacher_availability_term_teacher on public.teacher_availability(term_id, teacher_id);

create index if not exists idx_schedule_entries_term_status on public.schedule_entries(term_id, schedule_status);
create index if not exists idx_schedule_entries_section_day_time on public.schedule_entries(section_id, day_of_week, start_time, end_time);
create index if not exists idx_schedule_entries_teacher_day_time on public.schedule_entries(teacher_id, day_of_week, start_time, end_time);
create index if not exists idx_schedule_entries_venue_day_time on public.schedule_entries(venue_id, day_of_week, start_time, end_time);
create index if not exists idx_schedule_conflicts_term_resolved on public.schedule_conflicts(term_id, is_resolved);

create index if not exists idx_loi_term_status_program on public.letters_of_intent(term_id, status, program_id);
create index if not exists idx_irregular_plans_term_status_program on public.irregular_plans(term_id, status, program_id);
create index if not exists idx_enrollments_student_term on public.enrollments(student_id, term_id);
create index if not exists idx_enrollments_section_subject_term on public.enrollments(section_id, subject_id, term_id);

create index if not exists idx_class_offerings_term_program on public.class_offerings(term_id, program_id);
create index if not exists idx_grade_components_class_student_status on public.grade_components(class_offering_id, student_id, status);
create index if not exists idx_grades_class_student_status on public.grades(class_offering_id, student_id, status);
create index if not exists idx_notifications_recipient_read on public.notifications(recipient_user_id, is_read);
create index if not exists idx_password_reset_tokens_user_used on public.password_reset_tokens(user_id, used_at);
create index if not exists idx_password_reset_tokens_expires_at on public.password_reset_tokens(expires_at);
create index if not exists idx_admin_audit_logs_event_created_at on public.admin_audit_logs(event, created_at desc);
create index if not exists idx_admin_audit_logs_user_created_at on public.admin_audit_logs(user_id, created_at desc);

-- ----------------------------------------------------------------------------
-- Security helper functions for RLS
-- ----------------------------------------------------------------------------
create or replace function public.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = public
as $$
  select p.app_role
  from public.profiles p
  where p.user_id = auth.uid();
$$;

create or replace function public.current_program_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select ap.program_id
  from public.admin_profile ap
  where ap.user_id = auth.uid();
$$;

create or replace function public.current_student_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select s.id
  from public.students s
  where s.user_id = auth.uid();
$$;

create or replace function public.current_teacher_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select t.id
  from public.teachers t
  where t.user_id = auth.uid();
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_app_role() = 'super_admin'::public.app_role, false);
$$;

create or replace function public.is_program_coordinator()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_app_role() = 'program_coordinator_admin'::public.app_role, false);
$$;

create or replace function public.can_manage_program(p_program_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (
    public.is_super_admin()
    or (
      public.is_program_coordinator()
      and public.current_program_id() = p_program_id
    )
  );
$$;

create or replace function public.teacher_owns_class_offering(p_class_offering_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.class_offerings co
    where co.id = p_class_offering_id
      and co.teacher_id = public.current_teacher_id()
  );
$$;

create or replace function public.student_enrolled_in_class_offering(p_class_offering_id uuid, p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.class_offerings co
    join public.enrollments e
      on e.term_id = co.term_id
     and e.section_id = co.section_id
     and e.subject_id = co.subject_id
    where co.id = p_class_offering_id
      and e.student_id = p_student_id
      and e.status = 'enrolled'::public.enrollment_status
  );
$$;

create or replace function public.can_manage_class_offering(p_class_offering_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.class_offerings co
    where co.id = p_class_offering_id
      and (
        public.is_super_admin()
        or (public.is_program_coordinator() and co.program_id = public.current_program_id())
        or (public.current_app_role() = 'teacher'::public.app_role and co.teacher_id = public.current_teacher_id())
      )
  );
$$;

-- ----------------------------------------------------------------------------
-- RLS enablement
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.programs enable row level security;
alter table public.admin_profile enable row level security;
alter table public.teachers enable row level security;
alter table public.students enable row level security;
alter table public.academic_terms enable row level security;
alter table public.curriculum_versions enable row level security;
alter table public.subjects enable row level security;
alter table public.subject_prerequisites enable row level security;
alter table public.sections enable row level security;
alter table public.venues enable row level security;
alter table public.venue_program_restrictions enable row level security;
alter table public.teacher_availability enable row level security;
alter table public.teacher_subject_assignments enable row level security;
alter table public.schedule_generation_logs enable row level security;
alter table public.schedule_publications enable row level security;
alter table public.schedule_entries enable row level security;
alter table public.schedule_conflicts enable row level security;
alter table public.schedule_publication_items enable row level security;
alter table public.student_subject_completions enable row level security;
alter table public.standing_evaluations enable row level security;
alter table public.letters_of_intent enable row level security;
alter table public.irregular_plans enable row level security;
alter table public.irregular_plan_items enable row level security;
alter table public.approval_audit_logs enable row level security;
alter table public.enrollments enable row level security;
alter table public.class_offerings enable row level security;
alter table public.grade_sheet_settings enable row level security;
alter table public.grade_attendance_entries enable row level security;
alter table public.grade_components enable row level security;
alter table public.grades enable row level security;
alter table public.grade_audit_logs enable row level security;
alter table public.academic_honors enable row level security;
alter table public.notifications enable row level security;
alter table public.media_uploads enable row level security;
alter table public.password_reset_tokens enable row level security;
alter table public.admin_audit_logs enable row level security;

-- ----------------------------------------------------------------------------
-- RLS policies: identity + master data
-- ----------------------------------------------------------------------------

drop policy if exists profiles_select_policy on public.profiles;
create policy profiles_select_policy
on public.profiles
for select
to authenticated
using (user_id = auth.uid() or public.is_super_admin());

drop policy if exists profiles_insert_policy on public.profiles;
create policy profiles_insert_policy
on public.profiles
for insert
to authenticated
with check (user_id = auth.uid() or public.is_super_admin());

drop policy if exists profiles_update_policy on public.profiles;
create policy profiles_update_policy
on public.profiles
for update
to authenticated
using (user_id = auth.uid() or public.is_super_admin())
with check (user_id = auth.uid() or public.is_super_admin());

-- Programs/master read by authenticated, write by super admin

drop policy if exists programs_select_policy on public.programs;
create policy programs_select_policy
on public.programs
for select
to authenticated
using (true);

drop policy if exists programs_write_policy on public.programs;
create policy programs_write_policy
on public.programs
for all
to authenticated
using (public.is_super_admin())
with check (public.is_super_admin());

drop policy if exists admin_profile_select_policy on public.admin_profile;
create policy admin_profile_select_policy
on public.admin_profile
for select
to authenticated
using (user_id = auth.uid() or public.is_super_admin());

drop policy if exists admin_profile_write_policy on public.admin_profile;
create policy admin_profile_write_policy
on public.admin_profile
for all
to authenticated
using (public.is_super_admin())
with check (public.is_super_admin());

drop policy if exists teachers_select_policy on public.teachers;
create policy teachers_select_policy
on public.teachers
for select
to authenticated
using (true);

drop policy if exists teachers_insert_policy on public.teachers;
create policy teachers_insert_policy
on public.teachers
for insert
to authenticated
with check (public.is_super_admin());

drop policy if exists teachers_update_policy on public.teachers;
create policy teachers_update_policy
on public.teachers
for update
to authenticated
using (public.is_super_admin() or user_id = auth.uid())
with check (public.is_super_admin() or user_id = auth.uid());

drop policy if exists teachers_delete_policy on public.teachers;
create policy teachers_delete_policy
on public.teachers
for delete
to authenticated
using (public.is_super_admin());

drop policy if exists students_select_policy on public.students;
create policy students_select_policy
on public.students
for select
to authenticated
using (
  public.is_super_admin()
  or (public.is_program_coordinator() and program_id = public.current_program_id())
  or user_id = auth.uid()
);

drop policy if exists students_insert_policy on public.students;
create policy students_insert_policy
on public.students
for insert
to authenticated
with check (
  user_id = auth.uid()
  or public.is_super_admin()
  or public.is_program_coordinator()
);

drop policy if exists students_update_policy on public.students;
create policy students_update_policy
on public.students
for update
to authenticated
using (
  public.is_super_admin()
  or (public.is_program_coordinator() and program_id = public.current_program_id())
  or user_id = auth.uid()
)
with check (
  public.is_super_admin()
  or (public.is_program_coordinator() and program_id = public.current_program_id())
  or user_id = auth.uid()
);

drop policy if exists students_delete_policy on public.students;
create policy students_delete_policy
on public.students
for delete
to authenticated
using (public.is_super_admin());

-- Academic/curriculum masters

drop policy if exists academic_terms_select_policy on public.academic_terms;
create policy academic_terms_select_policy
on public.academic_terms
for select
to authenticated
using (true);

drop policy if exists academic_terms_write_policy on public.academic_terms;
create policy academic_terms_write_policy
on public.academic_terms
for all
to authenticated
using (public.is_super_admin())
with check (public.is_super_admin());

drop policy if exists curriculum_versions_select_policy on public.curriculum_versions;
create policy curriculum_versions_select_policy
on public.curriculum_versions
for select
to authenticated
using (true);

drop policy if exists curriculum_versions_write_policy on public.curriculum_versions;
create policy curriculum_versions_write_policy
on public.curriculum_versions
for all
to authenticated
using (public.is_super_admin())
with check (public.is_super_admin());

drop policy if exists subjects_select_policy on public.subjects;
create policy subjects_select_policy
on public.subjects
for select
to authenticated
using (true);

drop policy if exists subjects_write_policy on public.subjects;
create policy subjects_write_policy
on public.subjects
for all
to authenticated
using (public.is_super_admin())
with check (public.is_super_admin());

drop policy if exists subject_prerequisites_select_policy on public.subject_prerequisites;
create policy subject_prerequisites_select_policy
on public.subject_prerequisites
for select
to authenticated
using (true);

drop policy if exists subject_prerequisites_write_policy on public.subject_prerequisites;
create policy subject_prerequisites_write_policy
on public.subject_prerequisites
for all
to authenticated
using (public.is_super_admin())
with check (public.is_super_admin());

drop policy if exists sections_select_policy on public.sections;
create policy sections_select_policy
on public.sections
for select
to authenticated
using (true);

drop policy if exists sections_write_policy on public.sections;
create policy sections_write_policy
on public.sections
for all
to authenticated
using (public.is_super_admin())
with check (public.is_super_admin());

drop policy if exists venues_select_policy on public.venues;
create policy venues_select_policy
on public.venues
for select
to authenticated
using (true);

drop policy if exists venues_write_policy on public.venues;
create policy venues_write_policy
on public.venues
for all
to authenticated
using (public.is_super_admin())
with check (public.is_super_admin());

drop policy if exists venue_program_restrictions_select_policy on public.venue_program_restrictions;
create policy venue_program_restrictions_select_policy
on public.venue_program_restrictions
for select
to authenticated
using (true);

drop policy if exists venue_program_restrictions_write_policy on public.venue_program_restrictions;
create policy venue_program_restrictions_write_policy
on public.venue_program_restrictions
for all
to authenticated
using (public.is_super_admin())
with check (public.is_super_admin());

drop policy if exists teacher_availability_select_policy on public.teacher_availability;
create policy teacher_availability_select_policy
on public.teacher_availability
for select
to authenticated
using (true);

drop policy if exists teacher_availability_write_policy on public.teacher_availability;
create policy teacher_availability_write_policy
on public.teacher_availability
for all
to authenticated
using (public.is_super_admin() or teacher_id = public.current_teacher_id())
with check (public.is_super_admin() or teacher_id = public.current_teacher_id());

drop policy if exists teacher_subject_assignments_select_policy on public.teacher_subject_assignments;
create policy teacher_subject_assignments_select_policy
on public.teacher_subject_assignments
for select
to authenticated
using (true);

drop policy if exists teacher_subject_assignments_write_policy on public.teacher_subject_assignments;
create policy teacher_subject_assignments_write_policy
on public.teacher_subject_assignments
for all
to authenticated
using (public.is_super_admin())
with check (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- RLS policies: scheduling
-- ----------------------------------------------------------------------------

drop policy if exists schedule_generation_logs_select_policy on public.schedule_generation_logs;
create policy schedule_generation_logs_select_policy
on public.schedule_generation_logs
for select
to authenticated
using (
  public.is_super_admin()
  or (public.is_program_coordinator() and (program_id is null or program_id = public.current_program_id()))
  or public.current_app_role() = 'teacher'::public.app_role
);

drop policy if exists schedule_generation_logs_write_policy on public.schedule_generation_logs;
create policy schedule_generation_logs_write_policy
on public.schedule_generation_logs
for all
to authenticated
using (public.is_super_admin())
with check (public.is_super_admin());

drop policy if exists schedule_publications_select_policy on public.schedule_publications;
create policy schedule_publications_select_policy
on public.schedule_publications
for select
to authenticated
using (true);

drop policy if exists schedule_publications_write_policy on public.schedule_publications;
create policy schedule_publications_write_policy
on public.schedule_publications
for all
to authenticated
using (public.is_super_admin())
with check (public.is_super_admin());

drop policy if exists schedule_entries_select_policy on public.schedule_entries;
create policy schedule_entries_select_policy
on public.schedule_entries
for select
to authenticated
using (
  public.is_super_admin()
  or (public.is_program_coordinator() and program_id = public.current_program_id())
  or (
    public.current_app_role() = 'teacher'::public.app_role
    and (teacher_id = public.current_teacher_id() or schedule_status = 'published'::public.schedule_status)
  )
  or (
    public.current_app_role() = 'student'::public.app_role
    and schedule_status = 'published'::public.schedule_status
  )
);

drop policy if exists schedule_entries_write_policy on public.schedule_entries;
create policy schedule_entries_write_policy
on public.schedule_entries
for all
to authenticated
using (public.is_super_admin())
with check (public.is_super_admin());

drop policy if exists schedule_conflicts_select_policy on public.schedule_conflicts;
create policy schedule_conflicts_select_policy
on public.schedule_conflicts
for select
to authenticated
using (
  public.is_super_admin()
  or (public.is_program_coordinator() and (program_id is null or program_id = public.current_program_id()))
);

drop policy if exists schedule_conflicts_write_policy on public.schedule_conflicts;
create policy schedule_conflicts_write_policy
on public.schedule_conflicts
for all
to authenticated
using (public.is_super_admin())
with check (public.is_super_admin());

drop policy if exists schedule_publication_items_select_policy on public.schedule_publication_items;
create policy schedule_publication_items_select_policy
on public.schedule_publication_items
for select
to authenticated
using (true);

drop policy if exists schedule_publication_items_write_policy on public.schedule_publication_items;
create policy schedule_publication_items_write_policy
on public.schedule_publication_items
for all
to authenticated
using (public.is_super_admin())
with check (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- RLS policies: student progress + approvals + enrollment
-- ----------------------------------------------------------------------------

drop policy if exists student_subject_completions_select_policy on public.student_subject_completions;
create policy student_subject_completions_select_policy
on public.student_subject_completions
for select
to authenticated
using (
  public.is_super_admin()
  or (
    public.is_program_coordinator()
    and exists (
      select 1
      from public.students s
      where s.id = student_subject_completions.student_id
        and s.program_id = public.current_program_id()
    )
  )
  or exists (
    select 1
    from public.students s
    where s.id = student_subject_completions.student_id
      and s.user_id = auth.uid()
  )
);

drop policy if exists student_subject_completions_write_policy on public.student_subject_completions;
create policy student_subject_completions_write_policy
on public.student_subject_completions
for all
to authenticated
using (
  public.is_super_admin()
  or (
    public.is_program_coordinator()
    and exists (
      select 1
      from public.students s
      where s.id = student_subject_completions.student_id
        and s.program_id = public.current_program_id()
    )
  )
  or exists (
    select 1
    from public.students s
    where s.id = student_subject_completions.student_id
      and s.user_id = auth.uid()
  )
)
with check (
  public.is_super_admin()
  or (
    public.is_program_coordinator()
    and exists (
      select 1
      from public.students s
      where s.id = student_subject_completions.student_id
        and s.program_id = public.current_program_id()
    )
  )
  or exists (
    select 1
    from public.students s
    where s.id = student_subject_completions.student_id
      and s.user_id = auth.uid()
  )
);

drop policy if exists standing_evaluations_select_policy on public.standing_evaluations;
create policy standing_evaluations_select_policy
on public.standing_evaluations
for select
to authenticated
using (
  public.is_super_admin()
  or (
    public.is_program_coordinator()
    and exists (
      select 1
      from public.students s
      where s.id = standing_evaluations.student_id
        and s.program_id = public.current_program_id()
    )
  )
  or exists (
    select 1
    from public.students s
    where s.id = standing_evaluations.student_id
      and s.user_id = auth.uid()
  )
);

drop policy if exists standing_evaluations_write_policy on public.standing_evaluations;
create policy standing_evaluations_write_policy
on public.standing_evaluations
for all
to authenticated
using (public.is_super_admin() or public.is_program_coordinator())
with check (public.is_super_admin() or public.is_program_coordinator());

drop policy if exists loi_select_policy on public.letters_of_intent;
create policy loi_select_policy
on public.letters_of_intent
for select
to authenticated
using (
  public.is_super_admin()
  or (public.is_program_coordinator() and program_id = public.current_program_id())
  or student_id = public.current_student_id()
);

drop policy if exists loi_insert_policy on public.letters_of_intent;
create policy loi_insert_policy
on public.letters_of_intent
for insert
to authenticated
with check (student_id = public.current_student_id());

drop policy if exists loi_update_policy on public.letters_of_intent;
create policy loi_update_policy
on public.letters_of_intent
for update
to authenticated
using (
  public.is_super_admin()
  or (public.is_program_coordinator() and program_id = public.current_program_id())
)
with check (
  public.is_super_admin()
  or (public.is_program_coordinator() and program_id = public.current_program_id())
);

drop policy if exists loi_delete_policy on public.letters_of_intent;
create policy loi_delete_policy
on public.letters_of_intent
for delete
to authenticated
using (public.is_super_admin());

drop policy if exists irregular_plans_select_policy on public.irregular_plans;
create policy irregular_plans_select_policy
on public.irregular_plans
for select
to authenticated
using (
  public.is_super_admin()
  or (public.is_program_coordinator() and program_id = public.current_program_id())
  or student_id = public.current_student_id()
);

drop policy if exists irregular_plans_insert_policy on public.irregular_plans;
create policy irregular_plans_insert_policy
on public.irregular_plans
for insert
to authenticated
with check (student_id = public.current_student_id());

drop policy if exists irregular_plans_update_policy on public.irregular_plans;
create policy irregular_plans_update_policy
on public.irregular_plans
for update
to authenticated
using (
  public.is_super_admin()
  or (public.is_program_coordinator() and program_id = public.current_program_id())
  or (
    student_id = public.current_student_id()
    and status in (
      'draft'::public.irregular_plan_status,
      'correction_requested'::public.irregular_plan_status,
      'pending_review'::public.irregular_plan_status,
      'cancelled'::public.irregular_plan_status
    )
  )
)
with check (
  public.is_super_admin()
  or (public.is_program_coordinator() and program_id = public.current_program_id())
  or (
    student_id = public.current_student_id()
    and status in (
      'draft'::public.irregular_plan_status,
      'correction_requested'::public.irregular_plan_status,
      'pending_review'::public.irregular_plan_status,
      'cancelled'::public.irregular_plan_status
    )
  )
);

drop policy if exists irregular_plan_items_select_policy on public.irregular_plan_items;
create policy irregular_plan_items_select_policy
on public.irregular_plan_items
for select
to authenticated
using (
  public.is_super_admin()
  or exists (
    select 1
    from public.irregular_plans p
    where p.id = irregular_plan_items.plan_id
      and (
        (public.is_program_coordinator() and p.program_id = public.current_program_id())
        or p.student_id = public.current_student_id()
      )
  )
);

drop policy if exists irregular_plan_items_write_policy on public.irregular_plan_items;
create policy irregular_plan_items_write_policy
on public.irregular_plan_items
for all
to authenticated
using (
  public.is_super_admin()
  or exists (
    select 1
    from public.irregular_plans p
    where p.id = irregular_plan_items.plan_id
      and (
        (public.is_program_coordinator() and p.program_id = public.current_program_id())
        or (
          p.student_id = public.current_student_id()
          and p.status in (
            'draft'::public.irregular_plan_status,
            'correction_requested'::public.irregular_plan_status,
            'pending_review'::public.irregular_plan_status
          )
        )
      )
  )
)
with check (
  public.is_super_admin()
  or exists (
    select 1
    from public.irregular_plans p
    where p.id = irregular_plan_items.plan_id
      and (
        (public.is_program_coordinator() and p.program_id = public.current_program_id())
        or (
          p.student_id = public.current_student_id()
          and p.status in (
            'draft'::public.irregular_plan_status,
            'correction_requested'::public.irregular_plan_status,
            'pending_review'::public.irregular_plan_status
          )
        )
      )
  )
);

drop policy if exists approval_audit_logs_select_policy on public.approval_audit_logs;
create policy approval_audit_logs_select_policy
on public.approval_audit_logs
for select
to authenticated
using (
  public.is_super_admin()
  or (public.is_program_coordinator() and program_id = public.current_program_id())
);

drop policy if exists approval_audit_logs_insert_policy on public.approval_audit_logs;
create policy approval_audit_logs_insert_policy
on public.approval_audit_logs
for insert
to authenticated
with check (
  public.is_super_admin()
  or (public.is_program_coordinator() and program_id = public.current_program_id())
);

drop policy if exists admin_audit_logs_select_policy on public.admin_audit_logs;
create policy admin_audit_logs_select_policy
on public.admin_audit_logs
for select
to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.user_id = auth.uid()
      and p.app_role::text = 'super_admin'
  )
);

drop policy if exists enrollments_select_policy on public.enrollments;
create policy enrollments_select_policy
on public.enrollments
for select
to authenticated
using (
  public.is_super_admin()
  or (public.is_program_coordinator() and program_id = public.current_program_id())
  or student_id = public.current_student_id()
  or exists (
    select 1
    from public.class_offerings co
    where co.term_id = enrollments.term_id
      and co.section_id = enrollments.section_id
      and co.subject_id = enrollments.subject_id
      and co.teacher_id = public.current_teacher_id()
  )
);

drop policy if exists enrollments_write_policy on public.enrollments;
create policy enrollments_write_policy
on public.enrollments
for all
to authenticated
using (public.can_manage_program(program_id))
with check (public.can_manage_program(program_id));

-- ----------------------------------------------------------------------------
-- RLS policies: grading
-- ----------------------------------------------------------------------------

drop policy if exists class_offerings_select_policy on public.class_offerings;
create policy class_offerings_select_policy
on public.class_offerings
for select
to authenticated
using (
  public.is_super_admin()
  or (public.is_program_coordinator() and program_id = public.current_program_id())
  or (public.current_app_role() = 'teacher'::public.app_role and teacher_id = public.current_teacher_id())
  or (
    public.current_app_role() = 'student'::public.app_role
    and public.student_enrolled_in_class_offering(id, public.current_student_id())
  )
);

drop policy if exists class_offerings_write_policy on public.class_offerings;
create policy class_offerings_write_policy
on public.class_offerings
for all
to authenticated
using (public.can_manage_program(program_id))
with check (public.can_manage_program(program_id));

drop policy if exists grade_sheet_settings_select_policy on public.grade_sheet_settings;
create policy grade_sheet_settings_select_policy
on public.grade_sheet_settings
for select
to authenticated
using (public.can_manage_class_offering(class_offering_id));

drop policy if exists grade_sheet_settings_write_policy on public.grade_sheet_settings;
create policy grade_sheet_settings_write_policy
on public.grade_sheet_settings
for all
to authenticated
using (public.can_manage_class_offering(class_offering_id))
with check (public.can_manage_class_offering(class_offering_id));

drop policy if exists grade_attendance_entries_select_policy on public.grade_attendance_entries;
create policy grade_attendance_entries_select_policy
on public.grade_attendance_entries
for select
to authenticated
using (public.can_manage_class_offering(class_offering_id));

drop policy if exists grade_attendance_entries_write_policy on public.grade_attendance_entries;
create policy grade_attendance_entries_write_policy
on public.grade_attendance_entries
for all
to authenticated
using (public.can_manage_class_offering(class_offering_id))
with check (public.can_manage_class_offering(class_offering_id));

drop policy if exists grade_components_select_policy on public.grade_components;
create policy grade_components_select_policy
on public.grade_components
for select
to authenticated
using (
  public.can_manage_class_offering(class_offering_id)
  or (
    public.current_app_role() = 'student'::public.app_role
    and student_id = public.current_student_id()
    and status = 'posted'::public.grade_status
    and public.student_enrolled_in_class_offering(class_offering_id, student_id)
  )
);

drop policy if exists grade_components_write_policy on public.grade_components;
create policy grade_components_write_policy
on public.grade_components
for all
to authenticated
using (public.can_manage_class_offering(class_offering_id))
with check (public.can_manage_class_offering(class_offering_id));

drop policy if exists grades_select_policy on public.grades;
create policy grades_select_policy
on public.grades
for select
to authenticated
using (
  public.can_manage_class_offering(class_offering_id)
  or (
    public.current_app_role() = 'student'::public.app_role
    and student_id = public.current_student_id()
    and status = 'posted'::public.grade_status
    and public.student_enrolled_in_class_offering(class_offering_id, student_id)
  )
);

drop policy if exists grades_write_policy on public.grades;
create policy grades_write_policy
on public.grades
for all
to authenticated
using (public.can_manage_class_offering(class_offering_id))
with check (public.can_manage_class_offering(class_offering_id));

drop policy if exists grade_audit_logs_select_policy on public.grade_audit_logs;
create policy grade_audit_logs_select_policy
on public.grade_audit_logs
for select
to authenticated
using (
  public.is_super_admin()
  or exists (
    select 1
    from public.class_offerings co
    where co.id = grade_audit_logs.class_offering_id
      and (
        (public.is_program_coordinator() and co.program_id = public.current_program_id())
        or (public.current_app_role() = 'teacher'::public.app_role and co.teacher_id = public.current_teacher_id())
      )
  )
);

drop policy if exists grade_audit_logs_insert_policy on public.grade_audit_logs;
create policy grade_audit_logs_insert_policy
on public.grade_audit_logs
for insert
to authenticated
with check (
  actor_id = auth.uid()
  and (
    public.is_super_admin()
    or public.is_program_coordinator()
    or public.current_app_role() = 'teacher'::public.app_role
  )
);

-- Honors + notifications + media

drop policy if exists academic_honors_select_policy on public.academic_honors;
create policy academic_honors_select_policy
on public.academic_honors
for select
to authenticated
using (
  public.is_super_admin()
  or (
    public.is_program_coordinator()
    and exists (
      select 1
      from public.students s
      where s.id = academic_honors.student_id
        and s.program_id = public.current_program_id()
    )
  )
  or exists (
    select 1
    from public.students s
    where s.id = academic_honors.student_id
      and s.user_id = auth.uid()
  )
);

drop policy if exists academic_honors_write_policy on public.academic_honors;
create policy academic_honors_write_policy
on public.academic_honors
for all
to authenticated
using (public.is_super_admin() or public.is_program_coordinator())
with check (public.is_super_admin() or public.is_program_coordinator());

drop policy if exists notifications_select_policy on public.notifications;
create policy notifications_select_policy
on public.notifications
for select
to authenticated
using (
  recipient_user_id = auth.uid()
  or public.is_super_admin()
  or (public.is_program_coordinator() and (program_id is null or program_id = public.current_program_id()))
);

drop policy if exists notifications_insert_policy on public.notifications;
create policy notifications_insert_policy
on public.notifications
for insert
to authenticated
with check (
  public.is_super_admin()
  or public.is_program_coordinator()
  or public.current_app_role() = 'teacher'::public.app_role
);

drop policy if exists notifications_update_policy on public.notifications;
create policy notifications_update_policy
on public.notifications
for update
to authenticated
using (recipient_user_id = auth.uid() or public.is_super_admin())
with check (recipient_user_id = auth.uid() or public.is_super_admin());

drop policy if exists media_uploads_select_policy on public.media_uploads;
create policy media_uploads_select_policy
on public.media_uploads
for select
to authenticated
using (
  owner_user_id = auth.uid()
  or public.is_super_admin()
  or public.is_program_coordinator()
);

drop policy if exists media_uploads_insert_policy on public.media_uploads;
create policy media_uploads_insert_policy
on public.media_uploads
for insert
to authenticated
with check (owner_user_id = auth.uid() or public.is_super_admin());

drop policy if exists media_uploads_update_policy on public.media_uploads;
create policy media_uploads_update_policy
on public.media_uploads
for update
to authenticated
using (owner_user_id = auth.uid() or public.is_super_admin())
with check (owner_user_id = auth.uid() or public.is_super_admin());

drop policy if exists media_uploads_delete_policy on public.media_uploads;
create policy media_uploads_delete_policy
on public.media_uploads
for delete
to authenticated
using (owner_user_id = auth.uid() or public.is_super_admin());

-- ----------------------------------------------------------------------------
-- Realtime registration helpers and table registration
-- ----------------------------------------------------------------------------
create or replace function public.add_table_to_realtime(p_table_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  execute format('alter publication supabase_realtime add table public.%I', p_table_name);
exception
  when duplicate_object then
    null;
  when undefined_object then
    null;
end;
$$;

select public.add_table_to_realtime('schedule_entries');
select public.add_table_to_realtime('schedule_conflicts');
select public.add_table_to_realtime('schedule_generation_logs');
select public.add_table_to_realtime('academic_terms');
select public.add_table_to_realtime('sections');
select public.add_table_to_realtime('teachers');
select public.add_table_to_realtime('venues');
select public.add_table_to_realtime('letters_of_intent');
select public.add_table_to_realtime('irregular_plans');
select public.add_table_to_realtime('enrollments');
select public.add_table_to_realtime('grade_components');
select public.add_table_to_realtime('grades');
select public.add_table_to_realtime('notifications');

-- ----------------------------------------------------------------------------
-- Storage buckets and policies (smart picture upload handling)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('admin-avatars', 'admin-avatars', true, 5242880, array['image/png', 'image/jpeg', 'image/webp']),
  ('teacher-avatars', 'teacher-avatars', true, 5242880, array['image/png', 'image/jpeg', 'image/webp']),
  ('student-avatars', 'student-avatars', true, 5242880, array['image/png', 'image/jpeg', 'image/webp']),
  ('grade-evidences', 'grade-evidences', false, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
  
-- Public read for avatar buckets
drop policy if exists avatars_public_read on storage.objects;
create policy avatars_public_read
on storage.objects
for select
to public
using (bucket_id in ('admin-avatars', 'teacher-avatars', 'student-avatars'));

-- Admin avatar upload/update/delete in own folder path: <auth.uid()>/file.ext
drop policy if exists admin_avatar_insert_own on storage.objects;
create policy admin_avatar_insert_own
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'admin-avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
  and public.current_app_role() in ('super_admin'::public.app_role, 'program_coordinator_admin'::public.app_role)
);

drop policy if exists admin_avatar_update_own on storage.objects;
create policy admin_avatar_update_own
on storage.objects
for update
to authenticated
using (
  bucket_id = 'admin-avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'admin-avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists admin_avatar_delete_own on storage.objects;
create policy admin_avatar_delete_own
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'admin-avatars'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_super_admin()
  )
);

-- Teacher avatar upload/update/delete in own folder path: <auth.uid()>/file.ext
drop policy if exists teacher_avatar_insert_own on storage.objects;
create policy teacher_avatar_insert_own
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'teacher-avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
  and public.current_app_role() = 'teacher'::public.app_role
);

drop policy if exists teacher_avatar_update_own on storage.objects;
create policy teacher_avatar_update_own
on storage.objects
for update
to authenticated
using (
  bucket_id = 'teacher-avatars'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_super_admin()
  )
)
with check (
  bucket_id = 'teacher-avatars'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_super_admin()
  )
);

drop policy if exists teacher_avatar_delete_own on storage.objects;
create policy teacher_avatar_delete_own
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'teacher-avatars'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_super_admin()
  )
);

-- Student avatar upload/update/delete in own folder path: <auth.uid()>/file.ext
drop policy if exists student_avatar_insert_own on storage.objects;
create policy student_avatar_insert_own
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'student-avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
  and public.current_app_role() = 'student'::public.app_role
);

drop policy if exists student_avatar_update_own on storage.objects;
create policy student_avatar_update_own
on storage.objects
for update
to authenticated
using (
  bucket_id = 'student-avatars'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_super_admin()
  )
)
with check (
  bucket_id = 'student-avatars'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_super_admin()
  )
);

drop policy if exists student_avatar_delete_own on storage.objects;
create policy student_avatar_delete_own
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'student-avatars'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_super_admin()
  )
);

-- Grade evidences are private; uploader owns folder path <auth.uid()>/...
-- Read by uploader + teacher + coordinator + super admin
drop policy if exists grade_evidences_select_policy on storage.objects;
create policy grade_evidences_select_policy
on storage.objects
for select
to authenticated
using (
  bucket_id = 'grade-evidences'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.current_app_role() = 'teacher'::public.app_role
    or public.is_program_coordinator()
    or public.is_super_admin()
  )
);

drop policy if exists grade_evidences_insert_policy on storage.objects;
create policy grade_evidences_insert_policy
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'grade-evidences'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists grade_evidences_update_policy on storage.objects;
create policy grade_evidences_update_policy
on storage.objects
for update
to authenticated
using (
  bucket_id = 'grade-evidences'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_super_admin()
  )
)
with check (
  bucket_id = 'grade-evidences'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_super_admin()
  )
);

drop policy if exists grade_evidences_delete_policy on storage.objects;
create policy grade_evidences_delete_policy
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'grade-evidences'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_super_admin()
  )
);

-- Super admin global storage access fallback
drop policy if exists super_admin_storage_all_policy on storage.objects;
create policy super_admin_storage_all_policy
on storage.objects
for all
to authenticated
using (public.is_super_admin())
with check (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- Grants (RLS still enforced)
-- ----------------------------------------------------------------------------
grant usage on schema public to authenticated, anon;
grant select on all tables in schema public to authenticated;
grant insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ============================================================================
-- END OF GRADUS FULL SCHEMA
-- ============================================================================
