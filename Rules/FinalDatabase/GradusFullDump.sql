--
-- PostgreSQL database dump
--
-- 2026-04-21: Snapshot includes two-domain email policy (@pampangastateu.edu.ph, @gmail.com).

\restrict RVEgTB78RRel7Ka3gIR9NASOCO9075eoUPKUxLakqlE81C1J0CV1WiDIrzMzDWW

-- Dumped from database version 17.6
-- Dumped by pg_dump version 17.9

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: auth; Type: SCHEMA; Schema: -; Owner: supabase_admin
--

CREATE SCHEMA "auth";


ALTER SCHEMA "auth" OWNER TO "supabase_admin";

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: pg_database_owner
--

CREATE SCHEMA "public";


ALTER SCHEMA "public" OWNER TO "pg_database_owner";

--
-- Name: SCHEMA "public"; Type: COMMENT; Schema: -; Owner: pg_database_owner
--

COMMENT ON SCHEMA "public" IS 'standard public schema';


--
-- Name: storage; Type: SCHEMA; Schema: -; Owner: supabase_admin
--

CREATE SCHEMA "storage";


ALTER SCHEMA "storage" OWNER TO "supabase_admin";

--
-- Name: aal_level; Type: TYPE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TYPE "auth"."aal_level" AS ENUM (
    'aal1',
    'aal2',
    'aal3'
);


ALTER TYPE "auth"."aal_level" OWNER TO "supabase_auth_admin";

--
-- Name: code_challenge_method; Type: TYPE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TYPE "auth"."code_challenge_method" AS ENUM (
    's256',
    'plain'
);


ALTER TYPE "auth"."code_challenge_method" OWNER TO "supabase_auth_admin";

--
-- Name: factor_status; Type: TYPE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TYPE "auth"."factor_status" AS ENUM (
    'unverified',
    'verified'
);


ALTER TYPE "auth"."factor_status" OWNER TO "supabase_auth_admin";

--
-- Name: factor_type; Type: TYPE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TYPE "auth"."factor_type" AS ENUM (
    'totp',
    'webauthn',
    'phone'
);


ALTER TYPE "auth"."factor_type" OWNER TO "supabase_auth_admin";

--
-- Name: oauth_authorization_status; Type: TYPE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TYPE "auth"."oauth_authorization_status" AS ENUM (
    'pending',
    'approved',
    'denied',
    'expired'
);


ALTER TYPE "auth"."oauth_authorization_status" OWNER TO "supabase_auth_admin";

--
-- Name: oauth_client_type; Type: TYPE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TYPE "auth"."oauth_client_type" AS ENUM (
    'public',
    'confidential'
);


ALTER TYPE "auth"."oauth_client_type" OWNER TO "supabase_auth_admin";

--
-- Name: oauth_registration_type; Type: TYPE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TYPE "auth"."oauth_registration_type" AS ENUM (
    'dynamic',
    'manual'
);


ALTER TYPE "auth"."oauth_registration_type" OWNER TO "supabase_auth_admin";

--
-- Name: oauth_response_type; Type: TYPE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TYPE "auth"."oauth_response_type" AS ENUM (
    'code'
);


ALTER TYPE "auth"."oauth_response_type" OWNER TO "supabase_auth_admin";

--
-- Name: one_time_token_type; Type: TYPE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TYPE "auth"."one_time_token_type" AS ENUM (
    'confirmation_token',
    'reauthentication_token',
    'recovery_token',
    'email_change_token_new',
    'email_change_token_current',
    'phone_change_token'
);


ALTER TYPE "auth"."one_time_token_type" OWNER TO "supabase_auth_admin";

--
-- Name: academic_history_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."academic_history_status" AS ENUM (
    'pending_term',
    'not_applicable',
    'incomplete',
    'complete'
);


ALTER TYPE "public"."academic_history_status" OWNER TO "postgres";

--
-- Name: app_role; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."app_role" AS ENUM (
    'super_admin',
    'program_coordinator_admin',
    'teacher',
    'student'
);


ALTER TYPE "public"."app_role" OWNER TO "postgres";

--
-- Name: approval_decision; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."approval_decision" AS ENUM (
    'approved',
    'rejected',
    'overridden'
);


ALTER TYPE "public"."approval_decision" OWNER TO "postgres";

--
-- Name: class_type; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."class_type" AS ENUM (
    'lab',
    'non_lab'
);


ALTER TYPE "public"."class_type" OWNER TO "postgres";

--
-- Name: conflict_type; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."conflict_type" AS ENUM (
    'teacher_overlap',
    'room_overlap',
    'section_overlap',
    'venue_mismatch',
    'venue_program_restriction',
    'saturday_violation',
    'other'
);


ALTER TYPE "public"."conflict_type" OWNER TO "postgres";

--
-- Name: delivery_pattern; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."delivery_pattern" AS ENUM (
    'split_lec_lab',
    'combined_lec_lab',
    'flexible',
    'single_day'
);


ALTER TYPE "public"."delivery_pattern" OWNER TO "postgres";

--
-- Name: employment_type; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."employment_type" AS ENUM (
    'full_time',
    'part_time'
);


ALTER TYPE "public"."employment_type" OWNER TO "postgres";

--
-- Name: enrollment_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."enrollment_status" AS ENUM (
    'enrolled',
    'dropped',
    'withdrawn',
    'completed'
);


ALTER TYPE "public"."enrollment_status" OWNER TO "postgres";

--
-- Name: enrollment_type; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."enrollment_type" AS ENUM (
    'regular',
    'irregular'
);


ALTER TYPE "public"."enrollment_type" OWNER TO "postgres";

--
-- Name: generation_scope; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."generation_scope" AS ENUM (
    'single_section',
    'multiple_sections',
    'year_level',
    'program',
    'whole_term'
);


ALTER TYPE "public"."generation_scope" OWNER TO "postgres";

--
-- Name: grade_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."grade_status" AS ENUM (
    'draft',
    'posted'
);


ALTER TYPE "public"."grade_status" OWNER TO "postgres";

--
-- Name: grading_period; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."grading_period" AS ENUM (
    'midterm',
    'final'
);


ALTER TYPE "public"."grading_period" OWNER TO "postgres";

--
-- Name: irregular_plan_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."irregular_plan_status" AS ENUM (
    'draft',
    'pending_review',
    'approved',
    'rejected',
    'correction_requested',
    'enrolled',
    'cancelled'
);


ALTER TYPE "public"."irregular_plan_status" OWNER TO "postgres";

--
-- Name: job_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."job_status" AS ENUM (
    'pending',
    'running',
    'completed',
    'failed',
    'cancelled'
);


ALTER TYPE "public"."job_status" OWNER TO "postgres";

--
-- Name: loi_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."loi_status" AS ENUM (
    'submitted_early',
    'waiting_schedule',
    'ready_for_review',
    'pending',
    'approved',
    'rejected',
    'enrolled',
    'cancelled'
);


ALTER TYPE "public"."loi_status" OWNER TO "postgres";

--
-- Name: notification_type; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."notification_type" AS ENUM (
    'schedule_published',
    'loi_submitted',
    'loi_decision',
    'irregular_plan_submitted',
    'irregular_plan_decision',
    'grade_posted',
    'general'
);


ALTER TYPE "public"."notification_type" OWNER TO "postgres";

--
-- Name: plan_item_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."plan_item_status" AS ENUM (
    'selected',
    'approved',
    'rejected',
    'waitlisted'
);


ALTER TYPE "public"."plan_item_status" OWNER TO "postgres";

--
-- Name: regeneration_mode; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."regeneration_mode" AS ENUM (
    'generate_unscheduled',
    'replace_section',
    'full_regeneration'
);


ALTER TYPE "public"."regeneration_mode" OWNER TO "postgres";

--
-- Name: schedule_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."schedule_status" AS ENUM (
    'draft',
    'reviewed',
    'published',
    'archived'
);


ALTER TYPE "public"."schedule_status" OWNER TO "postgres";

--
-- Name: standing_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."standing_status" AS ENUM (
    'regular',
    'irregular'
);


ALTER TYPE "public"."standing_status" OWNER TO "postgres";

--
-- Name: student_type; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."student_type" AS ENUM (
    'fresh',
    'regular',
    'irregular'
);


ALTER TYPE "public"."student_type" OWNER TO "postgres";

--
-- Name: subject_type; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."subject_type" AS ENUM (
    'lecture_only',
    'lecture_lab',
    'pe',
    'practicum',
    'ojt',
    'internship',
    'field_study',
    'nstp'
);


ALTER TYPE "public"."subject_type" OWNER TO "postgres";

--
-- Name: venue_type; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE "public"."venue_type" AS ENUM (
    'lecture',
    'lab',
    'open_area',
    'off_campus'
);


ALTER TYPE "public"."venue_type" OWNER TO "postgres";

--
-- Name: buckettype; Type: TYPE; Schema: storage; Owner: supabase_storage_admin
--

CREATE TYPE "storage"."buckettype" AS ENUM (
    'STANDARD',
    'ANALYTICS',
    'VECTOR'
);


ALTER TYPE "storage"."buckettype" OWNER TO "supabase_storage_admin";

--
-- Name: email(); Type: FUNCTION; Schema: auth; Owner: supabase_auth_admin
--

CREATE FUNCTION "auth"."email"() RETURNS "text"
    LANGUAGE "sql" STABLE
    AS $$
  select 
  coalesce(
    nullif(current_setting('request.jwt.claim.email', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email')
  )::text
$$;


ALTER FUNCTION "auth"."email"() OWNER TO "supabase_auth_admin";

--
-- Name: FUNCTION "email"(); Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON FUNCTION "auth"."email"() IS 'Deprecated. Use auth.jwt() -> ''email'' instead.';


--
-- Name: jwt(); Type: FUNCTION; Schema: auth; Owner: supabase_auth_admin
--

CREATE FUNCTION "auth"."jwt"() RETURNS "jsonb"
    LANGUAGE "sql" STABLE
    AS $$
  select 
    coalesce(
        nullif(current_setting('request.jwt.claim', true), ''),
        nullif(current_setting('request.jwt.claims', true), '')
    )::jsonb
$$;


ALTER FUNCTION "auth"."jwt"() OWNER TO "supabase_auth_admin";

--
-- Name: role(); Type: FUNCTION; Schema: auth; Owner: supabase_auth_admin
--

CREATE FUNCTION "auth"."role"() RETURNS "text"
    LANGUAGE "sql" STABLE
    AS $$
  select 
  coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role')
  )::text
$$;


ALTER FUNCTION "auth"."role"() OWNER TO "supabase_auth_admin";

--
-- Name: FUNCTION "role"(); Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON FUNCTION "auth"."role"() IS 'Deprecated. Use auth.jwt() -> ''role'' instead.';


--
-- Name: uid(); Type: FUNCTION; Schema: auth; Owner: supabase_auth_admin
--

CREATE FUNCTION "auth"."uid"() RETURNS "uuid"
    LANGUAGE "sql" STABLE
    AS $$
  select 
  coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;


ALTER FUNCTION "auth"."uid"() OWNER TO "supabase_auth_admin";

--
-- Name: FUNCTION "uid"(); Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON FUNCTION "auth"."uid"() IS 'Deprecated. Use auth.jwt() -> ''sub'' instead.';


--
-- Name: add_table_to_realtime("text"); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION "public"."add_table_to_realtime"("p_table_name" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  execute format('alter publication supabase_realtime add table public.%I', p_table_name);
exception
  when duplicate_object then
    null;
  when undefined_object then
    null;
end;
$$;


ALTER FUNCTION "public"."add_table_to_realtime"("p_table_name" "text") OWNER TO "postgres";

--
-- Name: can_manage_class_offering("uuid"); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION "public"."can_manage_class_offering"("p_class_offering_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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


ALTER FUNCTION "public"."can_manage_class_offering"("p_class_offering_id" "uuid") OWNER TO "postgres";

--
-- Name: can_manage_program("uuid"); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION "public"."can_manage_program"("p_program_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select (
    public.is_super_admin()
    or (
      public.is_program_coordinator()
      and public.current_program_id() = p_program_id
    )
  );
$$;


ALTER FUNCTION "public"."can_manage_program"("p_program_id" "uuid") OWNER TO "postgres";

--
-- Name: current_app_role(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION "public"."current_app_role"() RETURNS "public"."app_role"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select p.app_role
  from public.profiles p
  where p.user_id = auth.uid();
$$;


ALTER FUNCTION "public"."current_app_role"() OWNER TO "postgres";

--
-- Name: current_program_id(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION "public"."current_program_id"() RETURNS "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select ap.program_id
  from public.admin_profile ap
  where ap.user_id = auth.uid();
$$;


ALTER FUNCTION "public"."current_program_id"() OWNER TO "postgres";

--
-- Name: current_student_id(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION "public"."current_student_id"() RETURNS "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select s.id
  from public.students s
  where s.user_id = auth.uid();
$$;


ALTER FUNCTION "public"."current_student_id"() OWNER TO "postgres";

--
-- Name: current_teacher_id(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION "public"."current_teacher_id"() RETURNS "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select t.id
  from public.teachers t
  where t.user_id = auth.uid();
$$;


ALTER FUNCTION "public"."current_teacher_id"() OWNER TO "postgres";

--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $_$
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
$_$;


ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";

--
-- Name: is_program_coordinator(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION "public"."is_program_coordinator"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select coalesce(public.current_app_role() = 'program_coordinator_admin'::public.app_role, false);
$$;


ALTER FUNCTION "public"."is_program_coordinator"() OWNER TO "postgres";

--
-- Name: is_super_admin(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION "public"."is_super_admin"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select coalesce(public.current_app_role() = 'super_admin'::public.app_role, false);
$$;


ALTER FUNCTION "public"."is_super_admin"() OWNER TO "postgres";

--
-- Name: normalize_subject_code("text"); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION "public"."normalize_subject_code"("p_code" "text") RETURNS "text"
    LANGUAGE "sql" IMMUTABLE
    AS $$
  select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
$$;


ALTER FUNCTION "public"."normalize_subject_code"("p_code" "text") OWNER TO "postgres";

--
-- Name: rls_auto_enable(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION "public"."rls_auto_enable"() RETURNS "event_trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'pg_catalog'
    AS $$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$$;


ALTER FUNCTION "public"."rls_auto_enable"() OWNER TO "postgres";

--
-- Name: sections_set_year1_saturday_blocked(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION "public"."sections_set_year1_saturday_blocked"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  if new.year_level = 1 then
    new.saturday_blocked = true;
  end if;
  return new;
end;
$$;


ALTER FUNCTION "public"."sections_set_year1_saturday_blocked"() OWNER TO "postgres";

--
-- Name: set_updated_at(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION "public"."set_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  new.updated_at = now();
  return new;
end;
$$;


ALTER FUNCTION "public"."set_updated_at"() OWNER TO "postgres";

--
-- Name: student_enrolled_in_class_offering("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION "public"."student_enrolled_in_class_offering"("p_class_offering_id" "uuid", "p_student_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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


ALTER FUNCTION "public"."student_enrolled_in_class_offering"("p_class_offering_id" "uuid", "p_student_id" "uuid") OWNER TO "postgres";

--
-- Name: subjects_set_normalized_code(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION "public"."subjects_set_normalized_code"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  new.normalized_subject_code = public.normalize_subject_code(new.subject_code);
  return new;
end;
$$;


ALTER FUNCTION "public"."subjects_set_normalized_code"() OWNER TO "postgres";

--
-- Name: sync_section_enrolled_count(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION "public"."sync_section_enrolled_count"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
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


ALTER FUNCTION "public"."sync_section_enrolled_count"() OWNER TO "postgres";

--
-- Name: teacher_owns_class_offering("uuid"); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION "public"."teacher_owns_class_offering"("p_class_offering_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select exists (
    select 1
    from public.class_offerings co
    where co.id = p_class_offering_id
      and co.teacher_id = public.current_teacher_id()
  );
$$;


ALTER FUNCTION "public"."teacher_owns_class_offering"("p_class_offering_id" "uuid") OWNER TO "postgres";

--
-- Name: allow_any_operation("text"[]); Type: FUNCTION; Schema: storage; Owner: supabase_storage_admin
--

CREATE FUNCTION "storage"."allow_any_operation"("expected_operations" "text"[]) RETURNS boolean
    LANGUAGE "sql" STABLE
    AS $$
  WITH current_operation AS (
    SELECT storage.operation() AS raw_operation
  ),
  normalized AS (
    SELECT CASE
      WHEN raw_operation LIKE 'storage.%' THEN substr(raw_operation, 9)
      ELSE raw_operation
    END AS current_operation
    FROM current_operation
  )
  SELECT EXISTS (
    SELECT 1
    FROM normalized n
    CROSS JOIN LATERAL unnest(expected_operations) AS expected_operation
    WHERE expected_operation IS NOT NULL
      AND expected_operation <> ''
      AND n.current_operation = CASE
        WHEN expected_operation LIKE 'storage.%' THEN substr(expected_operation, 9)
        ELSE expected_operation
      END
  );
$$;


ALTER FUNCTION "storage"."allow_any_operation"("expected_operations" "text"[]) OWNER TO "supabase_storage_admin";

--
-- Name: allow_only_operation("text"); Type: FUNCTION; Schema: storage; Owner: supabase_storage_admin
--

CREATE FUNCTION "storage"."allow_only_operation"("expected_operation" "text") RETURNS boolean
    LANGUAGE "sql" STABLE
    AS $$
  WITH current_operation AS (
    SELECT storage.operation() AS raw_operation
  ),
  normalized AS (
    SELECT
      CASE
        WHEN raw_operation LIKE 'storage.%' THEN substr(raw_operation, 9)
        ELSE raw_operation
      END AS current_operation,
      CASE
        WHEN expected_operation LIKE 'storage.%' THEN substr(expected_operation, 9)
        ELSE expected_operation
      END AS requested_operation
    FROM current_operation
  )
  SELECT CASE
    WHEN requested_operation IS NULL OR requested_operation = '' THEN FALSE
    ELSE COALESCE(current_operation = requested_operation, FALSE)
  END
  FROM normalized;
$$;


ALTER FUNCTION "storage"."allow_only_operation"("expected_operation" "text") OWNER TO "supabase_storage_admin";

--
-- Name: can_insert_object("text", "text", "uuid", "jsonb"); Type: FUNCTION; Schema: storage; Owner: supabase_storage_admin
--

CREATE FUNCTION "storage"."can_insert_object"("bucketid" "text", "name" "text", "owner" "uuid", "metadata" "jsonb") RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO "storage"."objects" ("bucket_id", "name", "owner", "metadata") VALUES (bucketid, name, owner, metadata);
  -- hack to rollback the successful insert
  RAISE sqlstate 'PT200' using
  message = 'ROLLBACK',
  detail = 'rollback successful insert';
END
$$;


ALTER FUNCTION "storage"."can_insert_object"("bucketid" "text", "name" "text", "owner" "uuid", "metadata" "jsonb") OWNER TO "supabase_storage_admin";

--
-- Name: enforce_bucket_name_length(); Type: FUNCTION; Schema: storage; Owner: supabase_storage_admin
--

CREATE FUNCTION "storage"."enforce_bucket_name_length"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
    if length(new.name) > 100 then
        raise exception 'bucket name "%" is too long (% characters). Max is 100.', new.name, length(new.name);
    end if;
    return new;
end;
$$;


ALTER FUNCTION "storage"."enforce_bucket_name_length"() OWNER TO "supabase_storage_admin";

--
-- Name: extension("text"); Type: FUNCTION; Schema: storage; Owner: supabase_storage_admin
--

CREATE FUNCTION "storage"."extension"("name" "text") RETURNS "text"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
_parts text[];
_filename text;
BEGIN
	select string_to_array(name, '/') into _parts;
	select _parts[array_length(_parts,1)] into _filename;
	-- @todo return the last part instead of 2
	return reverse(split_part(reverse(_filename), '.', 1));
END
$$;


ALTER FUNCTION "storage"."extension"("name" "text") OWNER TO "supabase_storage_admin";

--
-- Name: filename("text"); Type: FUNCTION; Schema: storage; Owner: supabase_storage_admin
--

CREATE FUNCTION "storage"."filename"("name" "text") RETURNS "text"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
_parts text[];
BEGIN
	select string_to_array(name, '/') into _parts;
	return _parts[array_length(_parts,1)];
END
$$;


ALTER FUNCTION "storage"."filename"("name" "text") OWNER TO "supabase_storage_admin";

--
-- Name: foldername("text"); Type: FUNCTION; Schema: storage; Owner: supabase_storage_admin
--

CREATE FUNCTION "storage"."foldername"("name" "text") RETURNS "text"[]
    LANGUAGE "plpgsql"
    AS $$
DECLARE
_parts text[];
BEGIN
	select string_to_array(name, '/') into _parts;
	return _parts[1:array_length(_parts,1)-1];
END
$$;


ALTER FUNCTION "storage"."foldername"("name" "text") OWNER TO "supabase_storage_admin";

--
-- Name: get_common_prefix("text", "text", "text"); Type: FUNCTION; Schema: storage; Owner: supabase_storage_admin
--

CREATE FUNCTION "storage"."get_common_prefix"("p_key" "text", "p_prefix" "text", "p_delimiter" "text") RETURNS "text"
    LANGUAGE "sql" IMMUTABLE
    AS $$
SELECT CASE
    WHEN position(p_delimiter IN substring(p_key FROM length(p_prefix) + 1)) > 0
    THEN left(p_key, length(p_prefix) + position(p_delimiter IN substring(p_key FROM length(p_prefix) + 1)))
    ELSE NULL
END;
$$;


ALTER FUNCTION "storage"."get_common_prefix"("p_key" "text", "p_prefix" "text", "p_delimiter" "text") OWNER TO "supabase_storage_admin";

--
-- Name: get_size_by_bucket(); Type: FUNCTION; Schema: storage; Owner: supabase_storage_admin
--

CREATE FUNCTION "storage"."get_size_by_bucket"() RETURNS TABLE("size" bigint, "bucket_id" "text")
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    return query
        select sum((metadata->>'size')::int) as size, obj.bucket_id
        from "storage".objects as obj
        group by obj.bucket_id;
END
$$;


ALTER FUNCTION "storage"."get_size_by_bucket"() OWNER TO "supabase_storage_admin";

--
-- Name: list_multipart_uploads_with_delimiter("text", "text", "text", integer, "text", "text"); Type: FUNCTION; Schema: storage; Owner: supabase_storage_admin
--

CREATE FUNCTION "storage"."list_multipart_uploads_with_delimiter"("bucket_id" "text", "prefix_param" "text", "delimiter_param" "text", "max_keys" integer DEFAULT 100, "next_key_token" "text" DEFAULT ''::"text", "next_upload_token" "text" DEFAULT ''::"text") RETURNS TABLE("key" "text", "id" "text", "created_at" timestamp with time zone)
    LANGUAGE "plpgsql"
    AS $_$
BEGIN
    RETURN QUERY EXECUTE
        'SELECT DISTINCT ON(key COLLATE "C") * from (
            SELECT
                CASE
                    WHEN position($2 IN substring(key from length($1) + 1)) > 0 THEN
                        substring(key from 1 for length($1) + position($2 IN substring(key from length($1) + 1)))
                    ELSE
                        key
                END AS key, id, created_at
            FROM
                storage.s3_multipart_uploads
            WHERE
                bucket_id = $5 AND
                key ILIKE $1 || ''%'' AND
                CASE
                    WHEN $4 != '''' AND $6 = '''' THEN
                        CASE
                            WHEN position($2 IN substring(key from length($1) + 1)) > 0 THEN
                                substring(key from 1 for length($1) + position($2 IN substring(key from length($1) + 1))) COLLATE "C" > $4
                            ELSE
                                key COLLATE "C" > $4
                            END
                    ELSE
                        true
                END AND
                CASE
                    WHEN $6 != '''' THEN
                        id COLLATE "C" > $6
                    ELSE
                        true
                    END
            ORDER BY
                key COLLATE "C" ASC, created_at ASC) as e order by key COLLATE "C" LIMIT $3'
        USING prefix_param, delimiter_param, max_keys, next_key_token, bucket_id, next_upload_token;
END;
$_$;


ALTER FUNCTION "storage"."list_multipart_uploads_with_delimiter"("bucket_id" "text", "prefix_param" "text", "delimiter_param" "text", "max_keys" integer, "next_key_token" "text", "next_upload_token" "text") OWNER TO "supabase_storage_admin";

--
-- Name: list_objects_with_delimiter("text", "text", "text", integer, "text", "text", "text"); Type: FUNCTION; Schema: storage; Owner: supabase_storage_admin
--

CREATE FUNCTION "storage"."list_objects_with_delimiter"("_bucket_id" "text", "prefix_param" "text", "delimiter_param" "text", "max_keys" integer DEFAULT 100, "start_after" "text" DEFAULT ''::"text", "next_token" "text" DEFAULT ''::"text", "sort_order" "text" DEFAULT 'asc'::"text") RETURNS TABLE("name" "text", "id" "uuid", "metadata" "jsonb", "updated_at" timestamp with time zone, "created_at" timestamp with time zone, "last_accessed_at" timestamp with time zone)
    LANGUAGE "plpgsql" STABLE
    AS $_$
DECLARE
    v_peek_name TEXT;
    v_current RECORD;
    v_common_prefix TEXT;

    -- Configuration
    v_is_asc BOOLEAN;
    v_prefix TEXT;
    v_start TEXT;
    v_upper_bound TEXT;
    v_file_batch_size INT;

    -- Seek state
    v_next_seek TEXT;
    v_count INT := 0;

    -- Dynamic SQL for batch query only
    v_batch_query TEXT;

BEGIN
    -- ========================================================================
    -- INITIALIZATION
    -- ========================================================================
    v_is_asc := lower(coalesce(sort_order, 'asc')) = 'asc';
    v_prefix := coalesce(prefix_param, '');
    v_start := CASE WHEN coalesce(next_token, '') <> '' THEN next_token ELSE coalesce(start_after, '') END;
    v_file_batch_size := LEAST(GREATEST(max_keys * 2, 100), 1000);

    -- Calculate upper bound for prefix filtering (bytewise, using COLLATE "C")
    IF v_prefix = '' THEN
        v_upper_bound := NULL;
    ELSIF right(v_prefix, 1) = delimiter_param THEN
        v_upper_bound := left(v_prefix, -1) || chr(ascii(delimiter_param) + 1);
    ELSE
        v_upper_bound := left(v_prefix, -1) || chr(ascii(right(v_prefix, 1)) + 1);
    END IF;

    -- Build batch query (dynamic SQL - called infrequently, amortized over many rows)
    IF v_is_asc THEN
        IF v_upper_bound IS NOT NULL THEN
            v_batch_query := 'SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata ' ||
                'FROM storage.objects o WHERE o.bucket_id = $1 AND o.name COLLATE "C" >= $2 ' ||
                'AND o.name COLLATE "C" < $3 ORDER BY o.name COLLATE "C" ASC LIMIT $4';
        ELSE
            v_batch_query := 'SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata ' ||
                'FROM storage.objects o WHERE o.bucket_id = $1 AND o.name COLLATE "C" >= $2 ' ||
                'ORDER BY o.name COLLATE "C" ASC LIMIT $4';
        END IF;
    ELSE
        IF v_upper_bound IS NOT NULL THEN
            v_batch_query := 'SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata ' ||
                'FROM storage.objects o WHERE o.bucket_id = $1 AND o.name COLLATE "C" < $2 ' ||
                'AND o.name COLLATE "C" >= $3 ORDER BY o.name COLLATE "C" DESC LIMIT $4';
        ELSE
            v_batch_query := 'SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata ' ||
                'FROM storage.objects o WHERE o.bucket_id = $1 AND o.name COLLATE "C" < $2 ' ||
                'ORDER BY o.name COLLATE "C" DESC LIMIT $4';
        END IF;
    END IF;

    -- ========================================================================
    -- SEEK INITIALIZATION: Determine starting position
    -- ========================================================================
    IF v_start = '' THEN
        IF v_is_asc THEN
            v_next_seek := v_prefix;
        ELSE
            -- DESC without cursor: find the last item in range
            IF v_upper_bound IS NOT NULL THEN
                SELECT o.name INTO v_next_seek FROM storage.objects o
                WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" >= v_prefix AND o.name COLLATE "C" < v_upper_bound
                ORDER BY o.name COLLATE "C" DESC LIMIT 1;
            ELSIF v_prefix <> '' THEN
                SELECT o.name INTO v_next_seek FROM storage.objects o
                WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" >= v_prefix
                ORDER BY o.name COLLATE "C" DESC LIMIT 1;
            ELSE
                SELECT o.name INTO v_next_seek FROM storage.objects o
                WHERE o.bucket_id = _bucket_id
                ORDER BY o.name COLLATE "C" DESC LIMIT 1;
            END IF;

            IF v_next_seek IS NOT NULL THEN
                v_next_seek := v_next_seek || delimiter_param;
            ELSE
                RETURN;
            END IF;
        END IF;
    ELSE
        -- Cursor provided: determine if it refers to a folder or leaf
        IF EXISTS (
            SELECT 1 FROM storage.objects o
            WHERE o.bucket_id = _bucket_id
              AND o.name COLLATE "C" LIKE v_start || delimiter_param || '%'
            LIMIT 1
        ) THEN
            -- Cursor refers to a folder
            IF v_is_asc THEN
                v_next_seek := v_start || chr(ascii(delimiter_param) + 1);
            ELSE
                v_next_seek := v_start || delimiter_param;
            END IF;
        ELSE
            -- Cursor refers to a leaf object
            IF v_is_asc THEN
                v_next_seek := v_start || delimiter_param;
            ELSE
                v_next_seek := v_start;
            END IF;
        END IF;
    END IF;

    -- ========================================================================
    -- MAIN LOOP: Hybrid peek-then-batch algorithm
    -- Uses STATIC SQL for peek (hot path) and DYNAMIC SQL for batch
    -- ========================================================================
    LOOP
        EXIT WHEN v_count >= max_keys;

        -- STEP 1: PEEK using STATIC SQL (plan cached, very fast)
        IF v_is_asc THEN
            IF v_upper_bound IS NOT NULL THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" >= v_next_seek AND o.name COLLATE "C" < v_upper_bound
                ORDER BY o.name COLLATE "C" ASC LIMIT 1;
            ELSE
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" >= v_next_seek
                ORDER BY o.name COLLATE "C" ASC LIMIT 1;
            END IF;
        ELSE
            IF v_upper_bound IS NOT NULL THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" < v_next_seek AND o.name COLLATE "C" >= v_prefix
                ORDER BY o.name COLLATE "C" DESC LIMIT 1;
            ELSIF v_prefix <> '' THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" < v_next_seek AND o.name COLLATE "C" >= v_prefix
                ORDER BY o.name COLLATE "C" DESC LIMIT 1;
            ELSE
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" < v_next_seek
                ORDER BY o.name COLLATE "C" DESC LIMIT 1;
            END IF;
        END IF;

        EXIT WHEN v_peek_name IS NULL;

        -- STEP 2: Check if this is a FOLDER or FILE
        v_common_prefix := storage.get_common_prefix(v_peek_name, v_prefix, delimiter_param);

        IF v_common_prefix IS NOT NULL THEN
            -- FOLDER: Emit and skip to next folder (no heap access needed)
            name := rtrim(v_common_prefix, delimiter_param);
            id := NULL;
            updated_at := NULL;
            created_at := NULL;
            last_accessed_at := NULL;
            metadata := NULL;
            RETURN NEXT;
            v_count := v_count + 1;

            -- Advance seek past the folder range
            IF v_is_asc THEN
                v_next_seek := left(v_common_prefix, -1) || chr(ascii(delimiter_param) + 1);
            ELSE
                v_next_seek := v_common_prefix;
            END IF;
        ELSE
            -- FILE: Batch fetch using DYNAMIC SQL (overhead amortized over many rows)
            -- For ASC: upper_bound is the exclusive upper limit (< condition)
            -- For DESC: prefix is the inclusive lower limit (>= condition)
            FOR v_current IN EXECUTE v_batch_query USING _bucket_id, v_next_seek,
                CASE WHEN v_is_asc THEN COALESCE(v_upper_bound, v_prefix) ELSE v_prefix END, v_file_batch_size
            LOOP
                v_common_prefix := storage.get_common_prefix(v_current.name, v_prefix, delimiter_param);

                IF v_common_prefix IS NOT NULL THEN
                    -- Hit a folder: exit batch, let peek handle it
                    v_next_seek := v_current.name;
                    EXIT;
                END IF;

                -- Emit file
                name := v_current.name;
                id := v_current.id;
                updated_at := v_current.updated_at;
                created_at := v_current.created_at;
                last_accessed_at := v_current.last_accessed_at;
                metadata := v_current.metadata;
                RETURN NEXT;
                v_count := v_count + 1;

                -- Advance seek past this file
                IF v_is_asc THEN
                    v_next_seek := v_current.name || delimiter_param;
                ELSE
                    v_next_seek := v_current.name;
                END IF;

                EXIT WHEN v_count >= max_keys;
            END LOOP;
        END IF;
    END LOOP;
END;
$_$;


ALTER FUNCTION "storage"."list_objects_with_delimiter"("_bucket_id" "text", "prefix_param" "text", "delimiter_param" "text", "max_keys" integer, "start_after" "text", "next_token" "text", "sort_order" "text") OWNER TO "supabase_storage_admin";

--
-- Name: operation(); Type: FUNCTION; Schema: storage; Owner: supabase_storage_admin
--

CREATE FUNCTION "storage"."operation"() RETURNS "text"
    LANGUAGE "plpgsql" STABLE
    AS $$
BEGIN
    RETURN current_setting('storage.operation', true);
END;
$$;


ALTER FUNCTION "storage"."operation"() OWNER TO "supabase_storage_admin";

--
-- Name: protect_delete(); Type: FUNCTION; Schema: storage; Owner: supabase_storage_admin
--

CREATE FUNCTION "storage"."protect_delete"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    -- Check if storage.allow_delete_query is set to 'true'
    IF COALESCE(current_setting('storage.allow_delete_query', true), 'false') != 'true' THEN
        RAISE EXCEPTION 'Direct deletion from storage tables is not allowed. Use the Storage API instead.'
            USING HINT = 'This prevents accidental data loss from orphaned objects.',
                  ERRCODE = '42501';
    END IF;
    RETURN NULL;
END;
$$;


ALTER FUNCTION "storage"."protect_delete"() OWNER TO "supabase_storage_admin";

--
-- Name: search("text", "text", integer, integer, integer, "text", "text", "text"); Type: FUNCTION; Schema: storage; Owner: supabase_storage_admin
--

CREATE FUNCTION "storage"."search"("prefix" "text", "bucketname" "text", "limits" integer DEFAULT 100, "levels" integer DEFAULT 1, "offsets" integer DEFAULT 0, "search" "text" DEFAULT ''::"text", "sortcolumn" "text" DEFAULT 'name'::"text", "sortorder" "text" DEFAULT 'asc'::"text") RETURNS TABLE("name" "text", "id" "uuid", "updated_at" timestamp with time zone, "created_at" timestamp with time zone, "last_accessed_at" timestamp with time zone, "metadata" "jsonb")
    LANGUAGE "plpgsql" STABLE
    AS $_$
DECLARE
    v_peek_name TEXT;
    v_current RECORD;
    v_common_prefix TEXT;
    v_delimiter CONSTANT TEXT := '/';

    -- Configuration
    v_limit INT;
    v_prefix TEXT;
    v_prefix_lower TEXT;
    v_is_asc BOOLEAN;
    v_order_by TEXT;
    v_sort_order TEXT;
    v_upper_bound TEXT;
    v_file_batch_size INT;

    -- Dynamic SQL for batch query only
    v_batch_query TEXT;

    -- Seek state
    v_next_seek TEXT;
    v_count INT := 0;
    v_skipped INT := 0;
BEGIN
    -- ========================================================================
    -- INITIALIZATION
    -- ========================================================================
    v_limit := LEAST(coalesce(limits, 100), 1500);
    v_prefix := coalesce(prefix, '') || coalesce(search, '');
    v_prefix_lower := lower(v_prefix);
    v_is_asc := lower(coalesce(sortorder, 'asc')) = 'asc';
    v_file_batch_size := LEAST(GREATEST(v_limit * 2, 100), 1000);

    -- Validate sort column
    CASE lower(coalesce(sortcolumn, 'name'))
        WHEN 'name' THEN v_order_by := 'name';
        WHEN 'updated_at' THEN v_order_by := 'updated_at';
        WHEN 'created_at' THEN v_order_by := 'created_at';
        WHEN 'last_accessed_at' THEN v_order_by := 'last_accessed_at';
        ELSE v_order_by := 'name';
    END CASE;

    v_sort_order := CASE WHEN v_is_asc THEN 'asc' ELSE 'desc' END;

    -- ========================================================================
    -- NON-NAME SORTING: Use path_tokens approach (unchanged)
    -- ========================================================================
    IF v_order_by != 'name' THEN
        RETURN QUERY EXECUTE format(
            $sql$
            WITH folders AS (
                SELECT path_tokens[$1] AS folder
                FROM storage.objects
                WHERE objects.name ILIKE $2 || '%%'
                  AND bucket_id = $3
                  AND array_length(objects.path_tokens, 1) <> $1
                GROUP BY folder
                ORDER BY folder %s
            )
            (SELECT folder AS "name",
                   NULL::uuid AS id,
                   NULL::timestamptz AS updated_at,
                   NULL::timestamptz AS created_at,
                   NULL::timestamptz AS last_accessed_at,
                   NULL::jsonb AS metadata FROM folders)
            UNION ALL
            (SELECT path_tokens[$1] AS "name",
                   id, updated_at, created_at, last_accessed_at, metadata
             FROM storage.objects
             WHERE objects.name ILIKE $2 || '%%'
               AND bucket_id = $3
               AND array_length(objects.path_tokens, 1) = $1
             ORDER BY %I %s)
            LIMIT $4 OFFSET $5
            $sql$, v_sort_order, v_order_by, v_sort_order
        ) USING levels, v_prefix, bucketname, v_limit, offsets;
        RETURN;
    END IF;

    -- ========================================================================
    -- NAME SORTING: Hybrid skip-scan with batch optimization
    -- ========================================================================

    -- Calculate upper bound for prefix filtering
    IF v_prefix_lower = '' THEN
        v_upper_bound := NULL;
    ELSIF right(v_prefix_lower, 1) = v_delimiter THEN
        v_upper_bound := left(v_prefix_lower, -1) || chr(ascii(v_delimiter) + 1);
    ELSE
        v_upper_bound := left(v_prefix_lower, -1) || chr(ascii(right(v_prefix_lower, 1)) + 1);
    END IF;

    -- Build batch query (dynamic SQL - called infrequently, amortized over many rows)
    IF v_is_asc THEN
        IF v_upper_bound IS NOT NULL THEN
            v_batch_query := 'SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata ' ||
                'FROM storage.objects o WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" >= $2 ' ||
                'AND lower(o.name) COLLATE "C" < $3 ORDER BY lower(o.name) COLLATE "C" ASC LIMIT $4';
        ELSE
            v_batch_query := 'SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata ' ||
                'FROM storage.objects o WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" >= $2 ' ||
                'ORDER BY lower(o.name) COLLATE "C" ASC LIMIT $4';
        END IF;
    ELSE
        IF v_upper_bound IS NOT NULL THEN
            v_batch_query := 'SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata ' ||
                'FROM storage.objects o WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" < $2 ' ||
                'AND lower(o.name) COLLATE "C" >= $3 ORDER BY lower(o.name) COLLATE "C" DESC LIMIT $4';
        ELSE
            v_batch_query := 'SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata ' ||
                'FROM storage.objects o WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" < $2 ' ||
                'ORDER BY lower(o.name) COLLATE "C" DESC LIMIT $4';
        END IF;
    END IF;

    -- Initialize seek position
    IF v_is_asc THEN
        v_next_seek := v_prefix_lower;
    ELSE
        -- DESC: find the last item in range first (static SQL)
        IF v_upper_bound IS NOT NULL THEN
            SELECT o.name INTO v_peek_name FROM storage.objects o
            WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" >= v_prefix_lower AND lower(o.name) COLLATE "C" < v_upper_bound
            ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1;
        ELSIF v_prefix_lower <> '' THEN
            SELECT o.name INTO v_peek_name FROM storage.objects o
            WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" >= v_prefix_lower
            ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1;
        ELSE
            SELECT o.name INTO v_peek_name FROM storage.objects o
            WHERE o.bucket_id = bucketname
            ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1;
        END IF;

        IF v_peek_name IS NOT NULL THEN
            v_next_seek := lower(v_peek_name) || v_delimiter;
        ELSE
            RETURN;
        END IF;
    END IF;

    -- ========================================================================
    -- MAIN LOOP: Hybrid peek-then-batch algorithm
    -- Uses STATIC SQL for peek (hot path) and DYNAMIC SQL for batch
    -- ========================================================================
    LOOP
        EXIT WHEN v_count >= v_limit;

        -- STEP 1: PEEK using STATIC SQL (plan cached, very fast)
        IF v_is_asc THEN
            IF v_upper_bound IS NOT NULL THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" >= v_next_seek AND lower(o.name) COLLATE "C" < v_upper_bound
                ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1;
            ELSE
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" >= v_next_seek
                ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1;
            END IF;
        ELSE
            IF v_upper_bound IS NOT NULL THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" < v_next_seek AND lower(o.name) COLLATE "C" >= v_prefix_lower
                ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1;
            ELSIF v_prefix_lower <> '' THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" < v_next_seek AND lower(o.name) COLLATE "C" >= v_prefix_lower
                ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1;
            ELSE
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" < v_next_seek
                ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1;
            END IF;
        END IF;

        EXIT WHEN v_peek_name IS NULL;

        -- STEP 2: Check if this is a FOLDER or FILE
        v_common_prefix := storage.get_common_prefix(lower(v_peek_name), v_prefix_lower, v_delimiter);

        IF v_common_prefix IS NOT NULL THEN
            -- FOLDER: Handle offset, emit if needed, skip to next folder
            IF v_skipped < offsets THEN
                v_skipped := v_skipped + 1;
            ELSE
                name := split_part(rtrim(storage.get_common_prefix(v_peek_name, v_prefix, v_delimiter), v_delimiter), v_delimiter, levels);
                id := NULL;
                updated_at := NULL;
                created_at := NULL;
                last_accessed_at := NULL;
                metadata := NULL;
                RETURN NEXT;
                v_count := v_count + 1;
            END IF;

            -- Advance seek past the folder range
            IF v_is_asc THEN
                v_next_seek := lower(left(v_common_prefix, -1)) || chr(ascii(v_delimiter) + 1);
            ELSE
                v_next_seek := lower(v_common_prefix);
            END IF;
        ELSE
            -- FILE: Batch fetch using DYNAMIC SQL (overhead amortized over many rows)
            -- For ASC: upper_bound is the exclusive upper limit (< condition)
            -- For DESC: prefix_lower is the inclusive lower limit (>= condition)
            FOR v_current IN EXECUTE v_batch_query
                USING bucketname, v_next_seek,
                    CASE WHEN v_is_asc THEN COALESCE(v_upper_bound, v_prefix_lower) ELSE v_prefix_lower END, v_file_batch_size
            LOOP
                v_common_prefix := storage.get_common_prefix(lower(v_current.name), v_prefix_lower, v_delimiter);

                IF v_common_prefix IS NOT NULL THEN
                    -- Hit a folder: exit batch, let peek handle it
                    v_next_seek := lower(v_current.name);
                    EXIT;
                END IF;

                -- Handle offset skipping
                IF v_skipped < offsets THEN
                    v_skipped := v_skipped + 1;
                ELSE
                    -- Emit file
                    name := split_part(v_current.name, v_delimiter, levels);
                    id := v_current.id;
                    updated_at := v_current.updated_at;
                    created_at := v_current.created_at;
                    last_accessed_at := v_current.last_accessed_at;
                    metadata := v_current.metadata;
                    RETURN NEXT;
                    v_count := v_count + 1;
                END IF;

                -- Advance seek past this file
                IF v_is_asc THEN
                    v_next_seek := lower(v_current.name) || v_delimiter;
                ELSE
                    v_next_seek := lower(v_current.name);
                END IF;

                EXIT WHEN v_count >= v_limit;
            END LOOP;
        END IF;
    END LOOP;
END;
$_$;


ALTER FUNCTION "storage"."search"("prefix" "text", "bucketname" "text", "limits" integer, "levels" integer, "offsets" integer, "search" "text", "sortcolumn" "text", "sortorder" "text") OWNER TO "supabase_storage_admin";

--
-- Name: search_by_timestamp("text", "text", integer, integer, "text", "text", "text", "text"); Type: FUNCTION; Schema: storage; Owner: supabase_storage_admin
--

CREATE FUNCTION "storage"."search_by_timestamp"("p_prefix" "text", "p_bucket_id" "text", "p_limit" integer, "p_level" integer, "p_start_after" "text", "p_sort_order" "text", "p_sort_column" "text", "p_sort_column_after" "text") RETURNS TABLE("key" "text", "name" "text", "id" "uuid", "updated_at" timestamp with time zone, "created_at" timestamp with time zone, "last_accessed_at" timestamp with time zone, "metadata" "jsonb")
    LANGUAGE "plpgsql" STABLE
    AS $_$
DECLARE
    v_cursor_op text;
    v_query text;
    v_prefix text;
BEGIN
    v_prefix := coalesce(p_prefix, '');

    IF p_sort_order = 'asc' THEN
        v_cursor_op := '>';
    ELSE
        v_cursor_op := '<';
    END IF;

    v_query := format($sql$
        WITH raw_objects AS (
            SELECT
                o.name AS obj_name,
                o.id AS obj_id,
                o.updated_at AS obj_updated_at,
                o.created_at AS obj_created_at,
                o.last_accessed_at AS obj_last_accessed_at,
                o.metadata AS obj_metadata,
                storage.get_common_prefix(o.name, $1, '/') AS common_prefix
            FROM storage.objects o
            WHERE o.bucket_id = $2
              AND o.name COLLATE "C" LIKE $1 || '%%'
        ),
        -- Aggregate common prefixes (folders)
        -- Both created_at and updated_at use MIN(obj_created_at) to match the old prefixes table behavior
        aggregated_prefixes AS (
            SELECT
                rtrim(common_prefix, '/') AS name,
                NULL::uuid AS id,
                MIN(obj_created_at) AS updated_at,
                MIN(obj_created_at) AS created_at,
                NULL::timestamptz AS last_accessed_at,
                NULL::jsonb AS metadata,
                TRUE AS is_prefix
            FROM raw_objects
            WHERE common_prefix IS NOT NULL
            GROUP BY common_prefix
        ),
        leaf_objects AS (
            SELECT
                obj_name AS name,
                obj_id AS id,
                obj_updated_at AS updated_at,
                obj_created_at AS created_at,
                obj_last_accessed_at AS last_accessed_at,
                obj_metadata AS metadata,
                FALSE AS is_prefix
            FROM raw_objects
            WHERE common_prefix IS NULL
        ),
        combined AS (
            SELECT * FROM aggregated_prefixes
            UNION ALL
            SELECT * FROM leaf_objects
        ),
        filtered AS (
            SELECT *
            FROM combined
            WHERE (
                $5 = ''
                OR ROW(
                    date_trunc('milliseconds', %I),
                    name COLLATE "C"
                ) %s ROW(
                    COALESCE(NULLIF($6, '')::timestamptz, 'epoch'::timestamptz),
                    $5
                )
            )
        )
        SELECT
            split_part(name, '/', $3) AS key,
            name,
            id,
            updated_at,
            created_at,
            last_accessed_at,
            metadata
        FROM filtered
        ORDER BY
            COALESCE(date_trunc('milliseconds', %I), 'epoch'::timestamptz) %s,
            name COLLATE "C" %s
        LIMIT $4
    $sql$,
        p_sort_column,
        v_cursor_op,
        p_sort_column,
        p_sort_order,
        p_sort_order
    );

    RETURN QUERY EXECUTE v_query
    USING v_prefix, p_bucket_id, p_level, p_limit, p_start_after, p_sort_column_after;
END;
$_$;


ALTER FUNCTION "storage"."search_by_timestamp"("p_prefix" "text", "p_bucket_id" "text", "p_limit" integer, "p_level" integer, "p_start_after" "text", "p_sort_order" "text", "p_sort_column" "text", "p_sort_column_after" "text") OWNER TO "supabase_storage_admin";

--
-- Name: search_v2("text", "text", integer, integer, "text", "text", "text", "text"); Type: FUNCTION; Schema: storage; Owner: supabase_storage_admin
--

CREATE FUNCTION "storage"."search_v2"("prefix" "text", "bucket_name" "text", "limits" integer DEFAULT 100, "levels" integer DEFAULT 1, "start_after" "text" DEFAULT ''::"text", "sort_order" "text" DEFAULT 'asc'::"text", "sort_column" "text" DEFAULT 'name'::"text", "sort_column_after" "text" DEFAULT ''::"text") RETURNS TABLE("key" "text", "name" "text", "id" "uuid", "updated_at" timestamp with time zone, "created_at" timestamp with time zone, "last_accessed_at" timestamp with time zone, "metadata" "jsonb")
    LANGUAGE "plpgsql" STABLE
    AS $$
DECLARE
    v_sort_col text;
    v_sort_ord text;
    v_limit int;
BEGIN
    -- Cap limit to maximum of 1500 records
    v_limit := LEAST(coalesce(limits, 100), 1500);

    -- Validate and normalize sort_order
    v_sort_ord := lower(coalesce(sort_order, 'asc'));
    IF v_sort_ord NOT IN ('asc', 'desc') THEN
        v_sort_ord := 'asc';
    END IF;

    -- Validate and normalize sort_column
    v_sort_col := lower(coalesce(sort_column, 'name'));
    IF v_sort_col NOT IN ('name', 'updated_at', 'created_at') THEN
        v_sort_col := 'name';
    END IF;

    -- Route to appropriate implementation
    IF v_sort_col = 'name' THEN
        -- Use list_objects_with_delimiter for name sorting (most efficient: O(k * log n))
        RETURN QUERY
        SELECT
            split_part(l.name, '/', levels) AS key,
            l.name AS name,
            l.id,
            l.updated_at,
            l.created_at,
            l.last_accessed_at,
            l.metadata
        FROM storage.list_objects_with_delimiter(
            bucket_name,
            coalesce(prefix, ''),
            '/',
            v_limit,
            start_after,
            '',
            v_sort_ord
        ) l;
    ELSE
        -- Use aggregation approach for timestamp sorting
        -- Not efficient for large datasets but supports correct pagination
        RETURN QUERY SELECT * FROM storage.search_by_timestamp(
            prefix, bucket_name, v_limit, levels, start_after,
            v_sort_ord, v_sort_col, sort_column_after
        );
    END IF;
END;
$$;


ALTER FUNCTION "storage"."search_v2"("prefix" "text", "bucket_name" "text", "limits" integer, "levels" integer, "start_after" "text", "sort_order" "text", "sort_column" "text", "sort_column_after" "text") OWNER TO "supabase_storage_admin";

--
-- Name: update_updated_at_column(); Type: FUNCTION; Schema: storage; Owner: supabase_storage_admin
--

CREATE FUNCTION "storage"."update_updated_at_column"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW; 
END;
$$;


ALTER FUNCTION "storage"."update_updated_at_column"() OWNER TO "supabase_storage_admin";

SET default_tablespace = '';

SET default_table_access_method = "heap";

--
-- Name: audit_log_entries; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."audit_log_entries" (
    "instance_id" "uuid",
    "id" "uuid" NOT NULL,
    "payload" json,
    "created_at" timestamp with time zone,
    "ip_address" character varying(64) DEFAULT ''::character varying NOT NULL
);


ALTER TABLE "auth"."audit_log_entries" OWNER TO "supabase_auth_admin";

--
-- Name: TABLE "audit_log_entries"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON TABLE "auth"."audit_log_entries" IS 'Auth: Audit trail for user actions.';


--
-- Name: custom_oauth_providers; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."custom_oauth_providers" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "provider_type" "text" NOT NULL,
    "identifier" "text" NOT NULL,
    "name" "text" NOT NULL,
    "client_id" "text" NOT NULL,
    "client_secret" "text" NOT NULL,
    "acceptable_client_ids" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "scopes" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "pkce_enabled" boolean DEFAULT true NOT NULL,
    "attribute_mapping" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "authorization_params" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "enabled" boolean DEFAULT true NOT NULL,
    "email_optional" boolean DEFAULT false NOT NULL,
    "issuer" "text",
    "discovery_url" "text",
    "skip_nonce_check" boolean DEFAULT false NOT NULL,
    "cached_discovery" "jsonb",
    "discovery_cached_at" timestamp with time zone,
    "authorization_url" "text",
    "token_url" "text",
    "userinfo_url" "text",
    "jwks_uri" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "custom_oauth_providers_authorization_url_https" CHECK ((("authorization_url" IS NULL) OR ("authorization_url" ~~ 'https://%'::"text"))),
    CONSTRAINT "custom_oauth_providers_authorization_url_length" CHECK ((("authorization_url" IS NULL) OR ("char_length"("authorization_url") <= 2048))),
    CONSTRAINT "custom_oauth_providers_client_id_length" CHECK ((("char_length"("client_id") >= 1) AND ("char_length"("client_id") <= 512))),
    CONSTRAINT "custom_oauth_providers_discovery_url_length" CHECK ((("discovery_url" IS NULL) OR ("char_length"("discovery_url") <= 2048))),
    CONSTRAINT "custom_oauth_providers_identifier_format" CHECK (("identifier" ~ '^[a-z0-9][a-z0-9:-]{0,48}[a-z0-9]$'::"text")),
    CONSTRAINT "custom_oauth_providers_issuer_length" CHECK ((("issuer" IS NULL) OR (("char_length"("issuer") >= 1) AND ("char_length"("issuer") <= 2048)))),
    CONSTRAINT "custom_oauth_providers_jwks_uri_https" CHECK ((("jwks_uri" IS NULL) OR ("jwks_uri" ~~ 'https://%'::"text"))),
    CONSTRAINT "custom_oauth_providers_jwks_uri_length" CHECK ((("jwks_uri" IS NULL) OR ("char_length"("jwks_uri") <= 2048))),
    CONSTRAINT "custom_oauth_providers_name_length" CHECK ((("char_length"("name") >= 1) AND ("char_length"("name") <= 100))),
    CONSTRAINT "custom_oauth_providers_oauth2_requires_endpoints" CHECK ((("provider_type" <> 'oauth2'::"text") OR (("authorization_url" IS NOT NULL) AND ("token_url" IS NOT NULL) AND ("userinfo_url" IS NOT NULL)))),
    CONSTRAINT "custom_oauth_providers_oidc_discovery_url_https" CHECK ((("provider_type" <> 'oidc'::"text") OR ("discovery_url" IS NULL) OR ("discovery_url" ~~ 'https://%'::"text"))),
    CONSTRAINT "custom_oauth_providers_oidc_issuer_https" CHECK ((("provider_type" <> 'oidc'::"text") OR ("issuer" IS NULL) OR ("issuer" ~~ 'https://%'::"text"))),
    CONSTRAINT "custom_oauth_providers_oidc_requires_issuer" CHECK ((("provider_type" <> 'oidc'::"text") OR ("issuer" IS NOT NULL))),
    CONSTRAINT "custom_oauth_providers_provider_type_check" CHECK (("provider_type" = ANY (ARRAY['oauth2'::"text", 'oidc'::"text"]))),
    CONSTRAINT "custom_oauth_providers_token_url_https" CHECK ((("token_url" IS NULL) OR ("token_url" ~~ 'https://%'::"text"))),
    CONSTRAINT "custom_oauth_providers_token_url_length" CHECK ((("token_url" IS NULL) OR ("char_length"("token_url") <= 2048))),
    CONSTRAINT "custom_oauth_providers_userinfo_url_https" CHECK ((("userinfo_url" IS NULL) OR ("userinfo_url" ~~ 'https://%'::"text"))),
    CONSTRAINT "custom_oauth_providers_userinfo_url_length" CHECK ((("userinfo_url" IS NULL) OR ("char_length"("userinfo_url") <= 2048)))
);


ALTER TABLE "auth"."custom_oauth_providers" OWNER TO "supabase_auth_admin";

--
-- Name: flow_state; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."flow_state" (
    "id" "uuid" NOT NULL,
    "user_id" "uuid",
    "auth_code" "text",
    "code_challenge_method" "auth"."code_challenge_method",
    "code_challenge" "text",
    "provider_type" "text" NOT NULL,
    "provider_access_token" "text",
    "provider_refresh_token" "text",
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone,
    "authentication_method" "text" NOT NULL,
    "auth_code_issued_at" timestamp with time zone,
    "invite_token" "text",
    "referrer" "text",
    "oauth_client_state_id" "uuid",
    "linking_target_id" "uuid",
    "email_optional" boolean DEFAULT false NOT NULL
);


ALTER TABLE "auth"."flow_state" OWNER TO "supabase_auth_admin";

--
-- Name: TABLE "flow_state"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON TABLE "auth"."flow_state" IS 'Stores metadata for all OAuth/SSO login flows';


--
-- Name: identities; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."identities" (
    "provider_id" "text" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "identity_data" "jsonb" NOT NULL,
    "provider" "text" NOT NULL,
    "last_sign_in_at" timestamp with time zone,
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone,
    "email" "text" GENERATED ALWAYS AS ("lower"(("identity_data" ->> 'email'::"text"))) STORED,
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL
);


ALTER TABLE "auth"."identities" OWNER TO "supabase_auth_admin";

--
-- Name: TABLE "identities"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON TABLE "auth"."identities" IS 'Auth: Stores identities associated to a user.';


--
-- Name: COLUMN "identities"."email"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON COLUMN "auth"."identities"."email" IS 'Auth: Email is a generated column that references the optional email property in the identity_data';


--
-- Name: instances; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."instances" (
    "id" "uuid" NOT NULL,
    "uuid" "uuid",
    "raw_base_config" "text",
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone
);


ALTER TABLE "auth"."instances" OWNER TO "supabase_auth_admin";

--
-- Name: TABLE "instances"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON TABLE "auth"."instances" IS 'Auth: Manages users across multiple sites.';


--
-- Name: mfa_amr_claims; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."mfa_amr_claims" (
    "session_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone NOT NULL,
    "updated_at" timestamp with time zone NOT NULL,
    "authentication_method" "text" NOT NULL,
    "id" "uuid" NOT NULL
);


ALTER TABLE "auth"."mfa_amr_claims" OWNER TO "supabase_auth_admin";

--
-- Name: TABLE "mfa_amr_claims"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON TABLE "auth"."mfa_amr_claims" IS 'auth: stores authenticator method reference claims for multi factor authentication';


--
-- Name: mfa_challenges; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."mfa_challenges" (
    "id" "uuid" NOT NULL,
    "factor_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone NOT NULL,
    "verified_at" timestamp with time zone,
    "ip_address" "inet" NOT NULL,
    "otp_code" "text",
    "web_authn_session_data" "jsonb"
);


ALTER TABLE "auth"."mfa_challenges" OWNER TO "supabase_auth_admin";

--
-- Name: TABLE "mfa_challenges"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON TABLE "auth"."mfa_challenges" IS 'auth: stores metadata about challenge requests made';


--
-- Name: mfa_factors; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."mfa_factors" (
    "id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "friendly_name" "text",
    "factor_type" "auth"."factor_type" NOT NULL,
    "status" "auth"."factor_status" NOT NULL,
    "created_at" timestamp with time zone NOT NULL,
    "updated_at" timestamp with time zone NOT NULL,
    "secret" "text",
    "phone" "text",
    "last_challenged_at" timestamp with time zone,
    "web_authn_credential" "jsonb",
    "web_authn_aaguid" "uuid",
    "last_webauthn_challenge_data" "jsonb"
);


ALTER TABLE "auth"."mfa_factors" OWNER TO "supabase_auth_admin";

--
-- Name: TABLE "mfa_factors"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON TABLE "auth"."mfa_factors" IS 'auth: stores metadata about factors';


--
-- Name: COLUMN "mfa_factors"."last_webauthn_challenge_data"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON COLUMN "auth"."mfa_factors"."last_webauthn_challenge_data" IS 'Stores the latest WebAuthn challenge data including attestation/assertion for customer verification';


--
-- Name: oauth_authorizations; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."oauth_authorizations" (
    "id" "uuid" NOT NULL,
    "authorization_id" "text" NOT NULL,
    "client_id" "uuid" NOT NULL,
    "user_id" "uuid",
    "redirect_uri" "text" NOT NULL,
    "scope" "text" NOT NULL,
    "state" "text",
    "resource" "text",
    "code_challenge" "text",
    "code_challenge_method" "auth"."code_challenge_method",
    "response_type" "auth"."oauth_response_type" DEFAULT 'code'::"auth"."oauth_response_type" NOT NULL,
    "status" "auth"."oauth_authorization_status" DEFAULT 'pending'::"auth"."oauth_authorization_status" NOT NULL,
    "authorization_code" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "expires_at" timestamp with time zone DEFAULT ("now"() + '00:03:00'::interval) NOT NULL,
    "approved_at" timestamp with time zone,
    "nonce" "text",
    CONSTRAINT "oauth_authorizations_authorization_code_length" CHECK (("char_length"("authorization_code") <= 255)),
    CONSTRAINT "oauth_authorizations_code_challenge_length" CHECK (("char_length"("code_challenge") <= 128)),
    CONSTRAINT "oauth_authorizations_expires_at_future" CHECK (("expires_at" > "created_at")),
    CONSTRAINT "oauth_authorizations_nonce_length" CHECK (("char_length"("nonce") <= 255)),
    CONSTRAINT "oauth_authorizations_redirect_uri_length" CHECK (("char_length"("redirect_uri") <= 2048)),
    CONSTRAINT "oauth_authorizations_resource_length" CHECK (("char_length"("resource") <= 2048)),
    CONSTRAINT "oauth_authorizations_scope_length" CHECK (("char_length"("scope") <= 4096)),
    CONSTRAINT "oauth_authorizations_state_length" CHECK (("char_length"("state") <= 4096))
);


ALTER TABLE "auth"."oauth_authorizations" OWNER TO "supabase_auth_admin";

--
-- Name: oauth_client_states; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."oauth_client_states" (
    "id" "uuid" NOT NULL,
    "provider_type" "text" NOT NULL,
    "code_verifier" "text",
    "created_at" timestamp with time zone NOT NULL
);


ALTER TABLE "auth"."oauth_client_states" OWNER TO "supabase_auth_admin";

--
-- Name: TABLE "oauth_client_states"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON TABLE "auth"."oauth_client_states" IS 'Stores OAuth states for third-party provider authentication flows where Supabase acts as the OAuth client.';


--
-- Name: oauth_clients; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."oauth_clients" (
    "id" "uuid" NOT NULL,
    "client_secret_hash" "text",
    "registration_type" "auth"."oauth_registration_type" NOT NULL,
    "redirect_uris" "text" NOT NULL,
    "grant_types" "text" NOT NULL,
    "client_name" "text",
    "client_uri" "text",
    "logo_uri" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "deleted_at" timestamp with time zone,
    "client_type" "auth"."oauth_client_type" DEFAULT 'confidential'::"auth"."oauth_client_type" NOT NULL,
    "token_endpoint_auth_method" "text" NOT NULL,
    CONSTRAINT "oauth_clients_client_name_length" CHECK (("char_length"("client_name") <= 1024)),
    CONSTRAINT "oauth_clients_client_uri_length" CHECK (("char_length"("client_uri") <= 2048)),
    CONSTRAINT "oauth_clients_logo_uri_length" CHECK (("char_length"("logo_uri") <= 2048)),
    CONSTRAINT "oauth_clients_token_endpoint_auth_method_check" CHECK (("token_endpoint_auth_method" = ANY (ARRAY['client_secret_basic'::"text", 'client_secret_post'::"text", 'none'::"text"])))
);


ALTER TABLE "auth"."oauth_clients" OWNER TO "supabase_auth_admin";

--
-- Name: oauth_consents; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."oauth_consents" (
    "id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "client_id" "uuid" NOT NULL,
    "scopes" "text" NOT NULL,
    "granted_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "revoked_at" timestamp with time zone,
    CONSTRAINT "oauth_consents_revoked_after_granted" CHECK ((("revoked_at" IS NULL) OR ("revoked_at" >= "granted_at"))),
    CONSTRAINT "oauth_consents_scopes_length" CHECK (("char_length"("scopes") <= 2048)),
    CONSTRAINT "oauth_consents_scopes_not_empty" CHECK (("char_length"(TRIM(BOTH FROM "scopes")) > 0))
);


ALTER TABLE "auth"."oauth_consents" OWNER TO "supabase_auth_admin";

--
-- Name: one_time_tokens; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."one_time_tokens" (
    "id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "token_type" "auth"."one_time_token_type" NOT NULL,
    "token_hash" "text" NOT NULL,
    "relates_to" "text" NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "one_time_tokens_token_hash_check" CHECK (("char_length"("token_hash") > 0))
);


ALTER TABLE "auth"."one_time_tokens" OWNER TO "supabase_auth_admin";

--
-- Name: refresh_tokens; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."refresh_tokens" (
    "instance_id" "uuid",
    "id" bigint NOT NULL,
    "token" character varying(255),
    "user_id" character varying(255),
    "revoked" boolean,
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone,
    "parent" character varying(255),
    "session_id" "uuid"
);


ALTER TABLE "auth"."refresh_tokens" OWNER TO "supabase_auth_admin";

--
-- Name: TABLE "refresh_tokens"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON TABLE "auth"."refresh_tokens" IS 'Auth: Store of tokens used to refresh JWT tokens once they expire.';


--
-- Name: refresh_tokens_id_seq; Type: SEQUENCE; Schema: auth; Owner: supabase_auth_admin
--

CREATE SEQUENCE "auth"."refresh_tokens_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "auth"."refresh_tokens_id_seq" OWNER TO "supabase_auth_admin";

--
-- Name: refresh_tokens_id_seq; Type: SEQUENCE OWNED BY; Schema: auth; Owner: supabase_auth_admin
--

ALTER SEQUENCE "auth"."refresh_tokens_id_seq" OWNED BY "auth"."refresh_tokens"."id";


--
-- Name: saml_providers; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."saml_providers" (
    "id" "uuid" NOT NULL,
    "sso_provider_id" "uuid" NOT NULL,
    "entity_id" "text" NOT NULL,
    "metadata_xml" "text" NOT NULL,
    "metadata_url" "text",
    "attribute_mapping" "jsonb",
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone,
    "name_id_format" "text",
    CONSTRAINT "entity_id not empty" CHECK (("char_length"("entity_id") > 0)),
    CONSTRAINT "metadata_url not empty" CHECK ((("metadata_url" = NULL::"text") OR ("char_length"("metadata_url") > 0))),
    CONSTRAINT "metadata_xml not empty" CHECK (("char_length"("metadata_xml") > 0))
);


ALTER TABLE "auth"."saml_providers" OWNER TO "supabase_auth_admin";

--
-- Name: TABLE "saml_providers"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON TABLE "auth"."saml_providers" IS 'Auth: Manages SAML Identity Provider connections.';


--
-- Name: saml_relay_states; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."saml_relay_states" (
    "id" "uuid" NOT NULL,
    "sso_provider_id" "uuid" NOT NULL,
    "request_id" "text" NOT NULL,
    "for_email" "text",
    "redirect_to" "text",
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone,
    "flow_state_id" "uuid",
    CONSTRAINT "request_id not empty" CHECK (("char_length"("request_id") > 0))
);


ALTER TABLE "auth"."saml_relay_states" OWNER TO "supabase_auth_admin";

--
-- Name: TABLE "saml_relay_states"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON TABLE "auth"."saml_relay_states" IS 'Auth: Contains SAML Relay State information for each Service Provider initiated login.';


--
-- Name: schema_migrations; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."schema_migrations" (
    "version" character varying(255) NOT NULL
);


ALTER TABLE "auth"."schema_migrations" OWNER TO "supabase_auth_admin";

--
-- Name: TABLE "schema_migrations"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON TABLE "auth"."schema_migrations" IS 'Auth: Manages updates to the auth system.';


--
-- Name: sessions; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."sessions" (
    "id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone,
    "factor_id" "uuid",
    "aal" "auth"."aal_level",
    "not_after" timestamp with time zone,
    "refreshed_at" timestamp without time zone,
    "user_agent" "text",
    "ip" "inet",
    "tag" "text",
    "oauth_client_id" "uuid",
    "refresh_token_hmac_key" "text",
    "refresh_token_counter" bigint,
    "scopes" "text",
    CONSTRAINT "sessions_scopes_length" CHECK (("char_length"("scopes") <= 4096))
);


ALTER TABLE "auth"."sessions" OWNER TO "supabase_auth_admin";

--
-- Name: TABLE "sessions"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON TABLE "auth"."sessions" IS 'Auth: Stores session data associated to a user.';


--
-- Name: COLUMN "sessions"."not_after"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON COLUMN "auth"."sessions"."not_after" IS 'Auth: Not after is a nullable column that contains a timestamp after which the session should be regarded as expired.';


--
-- Name: COLUMN "sessions"."refresh_token_hmac_key"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON COLUMN "auth"."sessions"."refresh_token_hmac_key" IS 'Holds a HMAC-SHA256 key used to sign refresh tokens for this session.';


--
-- Name: COLUMN "sessions"."refresh_token_counter"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON COLUMN "auth"."sessions"."refresh_token_counter" IS 'Holds the ID (counter) of the last issued refresh token.';


--
-- Name: sso_domains; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."sso_domains" (
    "id" "uuid" NOT NULL,
    "sso_provider_id" "uuid" NOT NULL,
    "domain" "text" NOT NULL,
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone,
    CONSTRAINT "domain not empty" CHECK (("char_length"("domain") > 0))
);


ALTER TABLE "auth"."sso_domains" OWNER TO "supabase_auth_admin";

--
-- Name: TABLE "sso_domains"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON TABLE "auth"."sso_domains" IS 'Auth: Manages SSO email address domain mapping to an SSO Identity Provider.';


--
-- Name: sso_providers; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."sso_providers" (
    "id" "uuid" NOT NULL,
    "resource_id" "text",
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone,
    "disabled" boolean,
    CONSTRAINT "resource_id not empty" CHECK ((("resource_id" = NULL::"text") OR ("char_length"("resource_id") > 0)))
);


ALTER TABLE "auth"."sso_providers" OWNER TO "supabase_auth_admin";

--
-- Name: TABLE "sso_providers"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON TABLE "auth"."sso_providers" IS 'Auth: Manages SSO identity provider information; see saml_providers for SAML.';


--
-- Name: COLUMN "sso_providers"."resource_id"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON COLUMN "auth"."sso_providers"."resource_id" IS 'Auth: Uniquely identifies a SSO provider according to a user-chosen resource ID (case insensitive), useful in infrastructure as code.';


--
-- Name: users; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."users" (
    "instance_id" "uuid",
    "id" "uuid" NOT NULL,
    "aud" character varying(255),
    "role" character varying(255),
    "email" character varying(255),
    "encrypted_password" character varying(255),
    "email_confirmed_at" timestamp with time zone,
    "invited_at" timestamp with time zone,
    "confirmation_token" character varying(255),
    "confirmation_sent_at" timestamp with time zone,
    "recovery_token" character varying(255),
    "recovery_sent_at" timestamp with time zone,
    "email_change_token_new" character varying(255),
    "email_change" character varying(255),
    "email_change_sent_at" timestamp with time zone,
    "last_sign_in_at" timestamp with time zone,
    "raw_app_meta_data" "jsonb",
    "raw_user_meta_data" "jsonb",
    "is_super_admin" boolean,
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone,
    "phone" "text" DEFAULT NULL::character varying,
    "phone_confirmed_at" timestamp with time zone,
    "phone_change" "text" DEFAULT ''::character varying,
    "phone_change_token" character varying(255) DEFAULT ''::character varying,
    "phone_change_sent_at" timestamp with time zone,
    "confirmed_at" timestamp with time zone GENERATED ALWAYS AS (LEAST("email_confirmed_at", "phone_confirmed_at")) STORED,
    "email_change_token_current" character varying(255) DEFAULT ''::character varying,
    "email_change_confirm_status" smallint DEFAULT 0,
    "banned_until" timestamp with time zone,
    "reauthentication_token" character varying(255) DEFAULT ''::character varying,
    "reauthentication_sent_at" timestamp with time zone,
    "is_sso_user" boolean DEFAULT false NOT NULL,
    "deleted_at" timestamp with time zone,
    "is_anonymous" boolean DEFAULT false NOT NULL,
    CONSTRAINT "users_email_change_confirm_status_check" CHECK ((("email_change_confirm_status" >= 0) AND ("email_change_confirm_status" <= 2)))
);


ALTER TABLE "auth"."users" OWNER TO "supabase_auth_admin";

--
-- Name: TABLE "users"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON TABLE "auth"."users" IS 'Auth: Stores user login data within a secure schema.';


--
-- Name: COLUMN "users"."is_sso_user"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON COLUMN "auth"."users"."is_sso_user" IS 'Auth: Set this column to true when the account comes from SSO. These accounts can have duplicate emails.';


--
-- Name: webauthn_challenges; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."webauthn_challenges" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "challenge_type" "text" NOT NULL,
    "session_data" "jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "expires_at" timestamp with time zone NOT NULL,
    CONSTRAINT "webauthn_challenges_challenge_type_check" CHECK (("challenge_type" = ANY (ARRAY['signup'::"text", 'registration'::"text", 'authentication'::"text"])))
);


ALTER TABLE "auth"."webauthn_challenges" OWNER TO "supabase_auth_admin";

--
-- Name: webauthn_credentials; Type: TABLE; Schema: auth; Owner: supabase_auth_admin
--

CREATE TABLE "auth"."webauthn_credentials" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "credential_id" "bytea" NOT NULL,
    "public_key" "bytea" NOT NULL,
    "attestation_type" "text" DEFAULT ''::"text" NOT NULL,
    "aaguid" "uuid",
    "sign_count" bigint DEFAULT 0 NOT NULL,
    "transports" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "backup_eligible" boolean DEFAULT false NOT NULL,
    "backed_up" boolean DEFAULT false NOT NULL,
    "friendly_name" "text" DEFAULT ''::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "last_used_at" timestamp with time zone
);


ALTER TABLE "auth"."webauthn_credentials" OWNER TO "supabase_auth_admin";

--
-- Name: academic_honors; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."academic_honors" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "student_id" "uuid" NOT NULL,
    "term_id" "uuid" NOT NULL,
    "honor_type" "text" NOT NULL,
    "gwa" numeric(5,2) NOT NULL,
    "certificate_url" "text",
    "awarded_by" "uuid",
    "awarded_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "academic_honors_honor_type_check" CHECK (("honor_type" = ANY (ARRAY['presidents_list'::"text", 'deans_list'::"text"])))
);


ALTER TABLE "public"."academic_honors" OWNER TO "postgres";

--
-- Name: academic_terms; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."academic_terms" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "school_year" "text" NOT NULL,
    "semester" smallint NOT NULL,
    "start_date" "date",
    "end_date" "date",
    "is_active" boolean DEFAULT false NOT NULL,
    "is_locked" boolean DEFAULT false NOT NULL,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "academic_terms_semester_check" CHECK (("semester" = ANY (ARRAY[1, 2, 3])))
);


ALTER TABLE "public"."academic_terms" OWNER TO "postgres";

--
-- Name: admin_profile; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."admin_profile" (
    "user_id" "uuid" NOT NULL,
    "program_id" "uuid",
    "title" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."admin_profile" OWNER TO "postgres";

--
-- Name: approval_audit_logs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."approval_audit_logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "actor_id" "uuid" NOT NULL,
    "actor_role" "public"."app_role" NOT NULL,
    "program_id" "uuid",
    "target_table" "text" NOT NULL,
    "target_id" "uuid" NOT NULL,
    "decision" "public"."approval_decision" NOT NULL,
    "reason" "text" NOT NULL,
    "previous_state" "jsonb",
    "new_state" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."approval_audit_logs" OWNER TO "postgres";

--
-- Name: class_offerings; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."class_offerings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "term_id" "uuid" NOT NULL,
    "program_id" "uuid" NOT NULL,
    "section_id" "uuid" NOT NULL,
    "subject_id" "uuid" NOT NULL,
    "teacher_id" "uuid" NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."class_offerings" OWNER TO "postgres";

--
-- Name: curriculum_versions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."curriculum_versions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "program_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "effective_from_term_id" "uuid",
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."curriculum_versions" OWNER TO "postgres";

--
-- Name: enrollments; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."enrollments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "student_id" "uuid" NOT NULL,
    "term_id" "uuid" NOT NULL,
    "program_id" "uuid" NOT NULL,
    "section_id" "uuid",
    "subject_id" "uuid" NOT NULL,
    "schedule_entry_id" "uuid",
    "source_loi_id" "uuid",
    "source_irregular_plan_id" "uuid",
    "enrollment_type" "public"."enrollment_type" NOT NULL,
    "status" "public"."enrollment_status" DEFAULT 'enrolled'::"public"."enrollment_status" NOT NULL,
    "enrolled_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "dropped_at" timestamp with time zone,
    "completed_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."enrollments" OWNER TO "postgres";

--
-- Name: grade_attendance_entries; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."grade_attendance_entries" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "class_offering_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "meeting_date" "date" NOT NULL,
    "period" "public"."grading_period" NOT NULL,
    "attendance_value" numeric(6,2) NOT NULL,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."grade_attendance_entries" OWNER TO "postgres";

--
-- Name: grade_audit_logs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."grade_audit_logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "class_offering_id" "uuid",
    "student_id" "uuid",
    "actor_id" "uuid" NOT NULL,
    "actor_role" "public"."app_role" NOT NULL,
    "action_type" "text" NOT NULL,
    "before_value" "jsonb",
    "after_value" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."grade_audit_logs" OWNER TO "postgres";

--
-- Name: grade_components; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."grade_components" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "class_offering_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "period" "public"."grading_period" NOT NULL,
    "quizzes_raw" numeric(8,2),
    "quizzes_transmuted" numeric(8,2),
    "quizzes_weighted" numeric(8,2),
    "activities_raw" numeric(8,2),
    "activities_transmuted" numeric(8,2),
    "activities_weighted" numeric(8,2),
    "attendance_raw" numeric(8,2),
    "attendance_weighted" numeric(8,2),
    "recitation_raw" numeric(8,2),
    "recitation_weighted" numeric(8,2),
    "laboratory_raw" numeric(8,2),
    "laboratory_transmuted" numeric(8,2),
    "laboratory_weighted" numeric(8,2),
    "major_exam_raw" numeric(8,2),
    "major_exam_transmuted" numeric(8,2),
    "major_exam_weighted" numeric(8,2),
    "term_grade_numeric" numeric(8,2),
    "term_grade_label" "text" DEFAULT 'NORMAL'::"text" NOT NULL,
    "status" "public"."grade_status" DEFAULT 'draft'::"public"."grade_status" NOT NULL,
    "posted_at" timestamp with time zone,
    "posted_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "grade_components_term_grade_label_check" CHECK (("term_grade_label" = ANY (ARRAY['NORMAL'::"text", 'DRP'::"text", 'FA'::"text"])))
);


ALTER TABLE "public"."grade_components" OWNER TO "postgres";

--
-- Name: grade_sheet_settings; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."grade_sheet_settings" (
    "class_offering_id" "uuid" NOT NULL,
    "semester" smallint,
    "academic_year" "text",
    "subject_code" "text",
    "subject_description" "text",
    "class_section" "text",
    "class_type" "public"."class_type" DEFAULT 'non_lab'::"public"."class_type" NOT NULL,
    "weight_attendance" numeric(6,2) DEFAULT 0 NOT NULL,
    "weight_quizzes" numeric(6,2) DEFAULT 0 NOT NULL,
    "weight_activities" numeric(6,2) DEFAULT 0 NOT NULL,
    "weight_recitation" numeric(6,2) DEFAULT 0 NOT NULL,
    "weight_laboratory" numeric(6,2) DEFAULT 0 NOT NULL,
    "weight_major_exam" numeric(6,2) DEFAULT 0 NOT NULL,
    "total_weight" numeric(6,2) GENERATED ALWAYS AS ((((((COALESCE("weight_attendance", (0)::numeric) + COALESCE("weight_quizzes", (0)::numeric)) + COALESCE("weight_activities", (0)::numeric)) + COALESCE("weight_recitation", (0)::numeric)) + COALESCE("weight_laboratory", (0)::numeric)) + COALESCE("weight_major_exam", (0)::numeric))) STORED,
    "is_locked" boolean DEFAULT false NOT NULL,
    "locked_at" timestamp with time zone,
    "locked_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."grade_sheet_settings" OWNER TO "postgres";

--
-- Name: grades; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."grades" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "class_offering_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "midterm_grade" "text",
    "final_term_grade" "text",
    "midterm_points" numeric(8,2),
    "final_term_points" numeric(8,2),
    "incentive_points" numeric(8,2) DEFAULT 0 NOT NULL,
    "final_points" numeric(8,2),
    "equivalent_grade" numeric(8,2),
    "remarks" "text",
    "status" "public"."grade_status" DEFAULT 'draft'::"public"."grade_status" NOT NULL,
    "posted_at" timestamp with time zone,
    "posted_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."grades" OWNER TO "postgres";

--
-- Name: irregular_plan_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."irregular_plan_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "plan_id" "uuid" NOT NULL,
    "subject_id" "uuid" NOT NULL,
    "section_id" "uuid",
    "schedule_entry_id" "uuid",
    "units" numeric(6,2),
    "is_retake" boolean DEFAULT false NOT NULL,
    "is_advance" boolean DEFAULT false NOT NULL,
    "status" "public"."plan_item_status" DEFAULT 'selected'::"public"."plan_item_status" NOT NULL,
    "validation_notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."irregular_plan_items" OWNER TO "postgres";

--
-- Name: irregular_plans; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."irregular_plans" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "plan_code" "text",
    "student_id" "uuid" NOT NULL,
    "term_id" "uuid" NOT NULL,
    "program_id" "uuid" NOT NULL,
    "home_section_id" "uuid",
    "status" "public"."irregular_plan_status" DEFAULT 'draft'::"public"."irregular_plan_status" NOT NULL,
    "recommended_units" numeric(6,2),
    "approved_units" numeric(6,2),
    "submitted_at" timestamp with time zone,
    "reviewed_at" timestamp with time zone,
    "reviewed_by" "uuid",
    "decision_reason" "text",
    "override_by" "uuid",
    "override_reason" "text",
    "metadata" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."irregular_plans" OWNER TO "postgres";

--
-- Name: letters_of_intent; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."letters_of_intent" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "loi_code" "text",
    "student_id" "uuid" NOT NULL,
    "term_id" "uuid" NOT NULL,
    "program_id" "uuid" NOT NULL,
    "section_id" "uuid",
    "total_subjects" integer,
    "total_units" numeric(6,2),
    "status" "public"."loi_status" DEFAULT 'pending'::"public"."loi_status" NOT NULL,
    "submitted_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "reviewed_at" timestamp with time zone,
    "reviewed_by" "uuid",
    "reviewer_role" "public"."app_role",
    "decision_reason" "text",
    "override_by" "uuid",
    "override_reason" "text",
    "metadata" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."letters_of_intent" OWNER TO "postgres";

--
-- Name: media_uploads; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."media_uploads" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "owner_user_id" "uuid" NOT NULL,
    "related_table" "text",
    "related_id" "uuid",
    "bucket_id" "text" NOT NULL,
    "object_path" "text" NOT NULL,
    "mime_type" "text",
    "size_bytes" bigint,
    "width" integer,
    "height" integer,
    "is_public" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "media_uploads_size_chk" CHECK ((("size_bytes" IS NULL) OR ("size_bytes" >= 0)))
);


ALTER TABLE "public"."media_uploads" OWNER TO "postgres";

--
-- Name: notifications; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."notifications" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "recipient_user_id" "uuid" NOT NULL,
    "recipient_role" "public"."app_role",
    "program_id" "uuid",
    "notification_type" "public"."notification_type" DEFAULT 'general'::"public"."notification_type" NOT NULL,
    "title" "text" NOT NULL,
    "message" "text" NOT NULL,
    "link" "text",
    "metadata" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "is_read" boolean DEFAULT false NOT NULL,
    "read_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."notifications" OWNER TO "postgres";

--
-- Name: profiles; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."profiles" (
    "user_id" "uuid" NOT NULL,
    "email" "text" NOT NULL,
    "full_name" "text" NOT NULL,
    "app_role" "public"."app_role" NOT NULL,
    "avatar_url" "text",
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "profiles_email_domain_chk" CHECK (("lower"("email") ~ '^[a-z0-9._%+-]+@(pampangastateu\.edu\.ph|gmail\.com)$'::"text"))
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";

--
-- Name: programs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."programs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "code" "text" NOT NULL,
    "name" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "programs_code_chk" CHECK (("code" = ANY (ARRAY['BSIT'::"text", 'BSBA'::"text", 'BEED'::"text", 'BSHM'::"text"])))
);


ALTER TABLE "public"."programs" OWNER TO "postgres";

--
-- Name: schedule_entries; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."schedule_entries" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "term_id" "uuid" NOT NULL,
    "program_id" "uuid" NOT NULL,
    "curriculum_version_id" "uuid",
    "section_id" "uuid" NOT NULL,
    "subject_id" "uuid" NOT NULL,
    "teacher_id" "uuid",
    "venue_id" "uuid",
    "generation_log_id" "uuid",
    "publication_id" "uuid",
    "day_of_week" smallint NOT NULL,
    "start_time" time without time zone NOT NULL,
    "end_time" time without time zone NOT NULL,
    "duration_minutes" integer GENERATED ALWAYS AS (((EXTRACT(epoch FROM ("end_time" - "start_time")) / (60)::numeric))::integer) STORED,
    "session_type" "text",
    "schedule_status" "public"."schedule_status" DEFAULT 'draft'::"public"."schedule_status" NOT NULL,
    "is_manual" boolean DEFAULT false NOT NULL,
    "conflict_flag" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "schedule_entries_day_of_week_check" CHECK ((("day_of_week" >= 1) AND ("day_of_week" <= 6))),
    CONSTRAINT "schedule_entries_time_chk" CHECK (("end_time" > "start_time"))
);


ALTER TABLE "public"."schedule_entries" OWNER TO "postgres";

--
-- Name: sections; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."sections" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "term_id" "uuid" NOT NULL,
    "program_id" "uuid" NOT NULL,
    "curriculum_version_id" "uuid" NOT NULL,
    "section_code" "text" NOT NULL,
    "year_level" integer NOT NULL,
    "semester" smallint NOT NULL,
    "capacity" integer DEFAULT 40 NOT NULL,
    "enrolled_count" integer DEFAULT 0 NOT NULL,
    "saturday_blocked" boolean DEFAULT false NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "sections_capacity_check" CHECK (("capacity" > 0)),
    CONSTRAINT "sections_enrolled_count_check" CHECK (("enrolled_count" >= 0)),
    CONSTRAINT "sections_enrolled_le_capacity_chk" CHECK (("enrolled_count" <= "capacity")),
    CONSTRAINT "sections_semester_check" CHECK (("semester" = ANY (ARRAY[1, 2, 3]))),
    CONSTRAINT "sections_year_level_check" CHECK ((("year_level" >= 1) AND ("year_level" <= 6)))
);


ALTER TABLE "public"."sections" OWNER TO "postgres";

--
-- Name: subjects; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."subjects" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "curriculum_version_id" "uuid" NOT NULL,
    "program_id" "uuid" NOT NULL,
    "subject_code" "text" NOT NULL,
    "normalized_subject_code" "text" NOT NULL,
    "title" "text" NOT NULL,
    "year_level" integer NOT NULL,
    "semester" smallint NOT NULL,
    "lec_units" numeric(5,2) DEFAULT 0 NOT NULL,
    "lab_units" numeric(5,2) DEFAULT 0 NOT NULL,
    "credit_units" numeric(5,2) NOT NULL,
    "subject_type" "public"."subject_type" NOT NULL,
    "delivery_pattern" "public"."delivery_pattern" NOT NULL,
    "required_venue_type" "public"."venue_type",
    "required_venue_subtype" "text",
    "color_hex" "text" DEFAULT '#3b82f6'::"text",
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "subjects_color_hex_chk" CHECK (("color_hex" ~ '^#[0-9A-Fa-f]{6}$'::"text")),
    CONSTRAINT "subjects_nstp_rule_chk" CHECK ((("subject_type" <> 'nstp'::"public"."subject_type") OR (("lec_units" = (0)::numeric) AND ("lab_units" = (0)::numeric) AND ("credit_units" = (3)::numeric) AND ("delivery_pattern" = 'single_day'::"public"."delivery_pattern")))),
    CONSTRAINT "subjects_pe_rule_chk" CHECK ((("subject_type" <> 'pe'::"public"."subject_type") OR (("lec_units" = (0)::numeric) AND ("lab_units" = (0)::numeric) AND ("credit_units" = (2)::numeric) AND ("delivery_pattern" = 'single_day'::"public"."delivery_pattern")))),
    CONSTRAINT "subjects_semester_check" CHECK (("semester" = ANY (ARRAY[1, 2, 3]))),
    CONSTRAINT "subjects_year_level_check" CHECK ((("year_level" >= 1) AND ("year_level" <= 6)))
);


ALTER TABLE "public"."subjects" OWNER TO "postgres";

--
-- Name: teachers; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."teachers" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "employee_no" "text",
    "first_name" "text" NOT NULL,
    "middle_name" "text",
    "last_name" "text" NOT NULL,
    "employment_type" "public"."employment_type" DEFAULT 'full_time'::"public"."employment_type" NOT NULL,
    "max_teaching_days" integer DEFAULT 6 NOT NULL,
    "max_load_units" numeric(5,2) DEFAULT 24 NOT NULL,
    "department_tags" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "avatar_url" "text",
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "teachers_max_teaching_days_check" CHECK ((("max_teaching_days" >= 1) AND ("max_teaching_days" <= 6)))
);


ALTER TABLE "public"."teachers" OWNER TO "postgres";

--
-- Name: venues; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."venues" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "venue_type" "public"."venue_type" NOT NULL,
    "venue_subtype" "text",
    "capacity" integer,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "venues_capacity_check" CHECK ((("capacity" IS NULL) OR ("capacity" > 0)))
);


ALTER TABLE "public"."venues" OWNER TO "postgres";

--
-- Name: published_schedule_offerings_view; Type: VIEW; Schema: public; Owner: postgres
--

CREATE VIEW "public"."published_schedule_offerings_view" AS
 SELECT "se"."id" AS "schedule_entry_id",
    "se"."term_id",
    "at"."school_year",
    "at"."semester",
    "se"."program_id",
    "p"."code" AS "program_code",
    "se"."section_id",
    "s"."section_code",
    "s"."year_level",
    "se"."subject_id",
    "sub"."subject_code",
    "sub"."title" AS "subject_title",
    "sub"."subject_type",
    "se"."teacher_id",
    "concat_ws"(' '::"text", "t"."first_name", "t"."last_name") AS "teacher_name",
    "se"."venue_id",
    "v"."name" AS "venue_name",
    "se"."day_of_week",
    "se"."start_time",
    "se"."end_time",
    "se"."session_type"
   FROM (((((("public"."schedule_entries" "se"
     JOIN "public"."academic_terms" "at" ON (("at"."id" = "se"."term_id")))
     JOIN "public"."programs" "p" ON (("p"."id" = "se"."program_id")))
     JOIN "public"."sections" "s" ON (("s"."id" = "se"."section_id")))
     JOIN "public"."subjects" "sub" ON (("sub"."id" = "se"."subject_id")))
     LEFT JOIN "public"."teachers" "t" ON (("t"."id" = "se"."teacher_id")))
     LEFT JOIN "public"."venues" "v" ON (("v"."id" = "se"."venue_id")))
  WHERE ("se"."schedule_status" = 'published'::"public"."schedule_status");


ALTER VIEW "public"."published_schedule_offerings_view" OWNER TO "postgres";

--
-- Name: schedule_conflicts; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."schedule_conflicts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "term_id" "uuid" NOT NULL,
    "program_id" "uuid",
    "generation_log_id" "uuid",
    "schedule_entry_id" "uuid",
    "conflict_type" "public"."conflict_type" NOT NULL,
    "severity" smallint DEFAULT 3 NOT NULL,
    "description" "text" NOT NULL,
    "metadata" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "is_resolved" boolean DEFAULT false NOT NULL,
    "resolved_by" "uuid",
    "resolved_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "schedule_conflicts_severity_check" CHECK ((("severity" >= 1) AND ("severity" <= 5)))
);


ALTER TABLE "public"."schedule_conflicts" OWNER TO "postgres";

--
-- Name: schedule_generation_logs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."schedule_generation_logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "term_id" "uuid" NOT NULL,
    "program_id" "uuid",
    "scope" "public"."generation_scope" NOT NULL,
    "regeneration_mode" "public"."regeneration_mode" NOT NULL,
    "strategy" "text" DEFAULT 'auto_best'::"text" NOT NULL,
    "status" "public"."job_status" DEFAULT 'pending'::"public"."job_status" NOT NULL,
    "started_by" "uuid",
    "started_at" timestamp with time zone,
    "finished_at" timestamp with time zone,
    "summary" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."schedule_generation_logs" OWNER TO "postgres";

--
-- Name: schedule_publication_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."schedule_publication_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "publication_id" "uuid" NOT NULL,
    "schedule_entry_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."schedule_publication_items" OWNER TO "postgres";

--
-- Name: schedule_publications; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."schedule_publications" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "term_id" "uuid" NOT NULL,
    "program_id" "uuid",
    "version_no" integer DEFAULT 1 NOT NULL,
    "status" "public"."schedule_status" DEFAULT 'draft'::"public"."schedule_status" NOT NULL,
    "published_by" "uuid",
    "published_at" timestamp with time zone,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."schedule_publications" OWNER TO "postgres";

--
-- Name: standing_evaluations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."standing_evaluations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "student_id" "uuid" NOT NULL,
    "term_id" "uuid" NOT NULL,
    "previous_standing" "public"."standing_status",
    "new_standing" "public"."standing_status" NOT NULL,
    "current_year_level" integer,
    "reason" "text",
    "details" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "evaluated_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "standing_evaluations_current_year_level_check" CHECK ((("current_year_level" >= 1) AND ("current_year_level" <= 6)))
);


ALTER TABLE "public"."standing_evaluations" OWNER TO "postgres";

--
-- Name: student_posted_grades_view; Type: VIEW; Schema: public; Owner: postgres
--

CREATE VIEW "public"."student_posted_grades_view" AS
 SELECT "g"."id" AS "grade_id",
    "g"."student_id",
    "g"."class_offering_id",
    "co"."term_id",
    "co"."program_id",
    "co"."section_id",
    "co"."subject_id",
    "sub"."subject_code",
    "sub"."title" AS "subject_title",
    "g"."midterm_grade",
    "g"."final_term_grade",
    "g"."final_points",
    "g"."equivalent_grade",
    "g"."remarks",
    "g"."posted_at"
   FROM (("public"."grades" "g"
     JOIN "public"."class_offerings" "co" ON (("co"."id" = "g"."class_offering_id")))
     JOIN "public"."subjects" "sub" ON (("sub"."id" = "co"."subject_id")))
  WHERE ("g"."status" = 'posted'::"public"."grade_status");


ALTER VIEW "public"."student_posted_grades_view" OWNER TO "postgres";

--
-- Name: student_subject_completions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."student_subject_completions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "student_id" "uuid" NOT NULL,
    "subject_id" "uuid" NOT NULL,
    "term_taken" "text" NOT NULL,
    "school_year" "text",
    "semester" smallint,
    "grade_text" "text",
    "grade_numeric" numeric(5,2),
    "remarks" "text",
    "passed" boolean NOT NULL,
    "units" numeric(5,2),
    "imported_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."student_subject_completions" OWNER TO "postgres";

--
-- Name: students; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."students" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "student_number" "text" NOT NULL,
    "email" "text" NOT NULL,
    "first_name" "text" NOT NULL,
    "middle_name" "text",
    "last_name" "text" NOT NULL,
    "contact_number" "text",
    "program_id" "uuid" NOT NULL,
    "student_type" "public"."student_type",
    "standing_status" "public"."standing_status",
    "academic_history_status" "public"."academic_history_status",
    "current_year_level" integer,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "students_current_year_level_check" CHECK ((("current_year_level" >= 1) AND ("current_year_level" <= 6))),
    CONSTRAINT "students_email_domain_chk" CHECK (("lower"("email") ~ '^[a-z0-9._%+-]+@(pampangastateu\.edu\.ph|gmail\.com)$'::"text"))
);


ALTER TABLE "public"."students" OWNER TO "postgres";

--
-- Name: subject_prerequisites; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."subject_prerequisites" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "subject_id" "uuid" NOT NULL,
    "prerequisite_subject_id" "uuid" NOT NULL,
    "minimum_grade" numeric(5,2),
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "subject_prereq_not_self_chk" CHECK (("subject_id" <> "prerequisite_subject_id"))
);


ALTER TABLE "public"."subject_prerequisites" OWNER TO "postgres";

--
-- Name: teacher_availability; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."teacher_availability" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "teacher_id" "uuid" NOT NULL,
    "term_id" "uuid" NOT NULL,
    "day_of_week" smallint NOT NULL,
    "start_time" time without time zone NOT NULL,
    "end_time" time without time zone NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "teacher_availability_day_of_week_check" CHECK ((("day_of_week" >= 1) AND ("day_of_week" <= 6))),
    CONSTRAINT "teacher_availability_time_chk" CHECK (("end_time" > "start_time"))
);


ALTER TABLE "public"."teacher_availability" OWNER TO "postgres";

--
-- Name: teacher_subject_assignments; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."teacher_subject_assignments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "teacher_id" "uuid" NOT NULL,
    "subject_id" "uuid" NOT NULL,
    "term_id" "uuid" NOT NULL,
    "program_id" "uuid",
    "assigned_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."teacher_subject_assignments" OWNER TO "postgres";

--
-- Name: venue_program_restrictions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE "public"."venue_program_restrictions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "venue_id" "uuid" NOT NULL,
    "program_id" "uuid" NOT NULL,
    "is_allowed" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."venue_program_restrictions" OWNER TO "postgres";

--
-- Name: buckets; Type: TABLE; Schema: storage; Owner: supabase_storage_admin
--

CREATE TABLE "storage"."buckets" (
    "id" "text" NOT NULL,
    "name" "text" NOT NULL,
    "owner" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "public" boolean DEFAULT false,
    "avif_autodetection" boolean DEFAULT false,
    "file_size_limit" bigint,
    "allowed_mime_types" "text"[],
    "owner_id" "text",
    "type" "storage"."buckettype" DEFAULT 'STANDARD'::"storage"."buckettype" NOT NULL
);


ALTER TABLE "storage"."buckets" OWNER TO "supabase_storage_admin";

--
-- Name: COLUMN "buckets"."owner"; Type: COMMENT; Schema: storage; Owner: supabase_storage_admin
--

COMMENT ON COLUMN "storage"."buckets"."owner" IS 'Field is deprecated, use owner_id instead';


--
-- Name: buckets_analytics; Type: TABLE; Schema: storage; Owner: supabase_storage_admin
--

CREATE TABLE "storage"."buckets_analytics" (
    "name" "text" NOT NULL,
    "type" "storage"."buckettype" DEFAULT 'ANALYTICS'::"storage"."buckettype" NOT NULL,
    "format" "text" DEFAULT 'ICEBERG'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "deleted_at" timestamp with time zone
);


ALTER TABLE "storage"."buckets_analytics" OWNER TO "supabase_storage_admin";

--
-- Name: buckets_vectors; Type: TABLE; Schema: storage; Owner: supabase_storage_admin
--

CREATE TABLE "storage"."buckets_vectors" (
    "id" "text" NOT NULL,
    "type" "storage"."buckettype" DEFAULT 'VECTOR'::"storage"."buckettype" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "storage"."buckets_vectors" OWNER TO "supabase_storage_admin";

--
-- Name: migrations; Type: TABLE; Schema: storage; Owner: supabase_storage_admin
--

CREATE TABLE "storage"."migrations" (
    "id" integer NOT NULL,
    "name" character varying(100) NOT NULL,
    "hash" character varying(40) NOT NULL,
    "executed_at" timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE "storage"."migrations" OWNER TO "supabase_storage_admin";

--
-- Name: objects; Type: TABLE; Schema: storage; Owner: supabase_storage_admin
--

CREATE TABLE "storage"."objects" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "bucket_id" "text",
    "name" "text",
    "owner" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "last_accessed_at" timestamp with time zone DEFAULT "now"(),
    "metadata" "jsonb",
    "path_tokens" "text"[] GENERATED ALWAYS AS ("string_to_array"("name", '/'::"text")) STORED,
    "version" "text",
    "owner_id" "text",
    "user_metadata" "jsonb"
);


ALTER TABLE "storage"."objects" OWNER TO "supabase_storage_admin";

--
-- Name: COLUMN "objects"."owner"; Type: COMMENT; Schema: storage; Owner: supabase_storage_admin
--

COMMENT ON COLUMN "storage"."objects"."owner" IS 'Field is deprecated, use owner_id instead';


--
-- Name: s3_multipart_uploads; Type: TABLE; Schema: storage; Owner: supabase_storage_admin
--

CREATE TABLE "storage"."s3_multipart_uploads" (
    "id" "text" NOT NULL,
    "in_progress_size" bigint DEFAULT 0 NOT NULL,
    "upload_signature" "text" NOT NULL,
    "bucket_id" "text" NOT NULL,
    "key" "text" NOT NULL COLLATE "pg_catalog"."C",
    "version" "text" NOT NULL,
    "owner_id" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "user_metadata" "jsonb",
    "metadata" "jsonb"
);


ALTER TABLE "storage"."s3_multipart_uploads" OWNER TO "supabase_storage_admin";

--
-- Name: s3_multipart_uploads_parts; Type: TABLE; Schema: storage; Owner: supabase_storage_admin
--

CREATE TABLE "storage"."s3_multipart_uploads_parts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "upload_id" "text" NOT NULL,
    "size" bigint DEFAULT 0 NOT NULL,
    "part_number" integer NOT NULL,
    "bucket_id" "text" NOT NULL,
    "key" "text" NOT NULL COLLATE "pg_catalog"."C",
    "etag" "text" NOT NULL,
    "owner_id" "text",
    "version" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "storage"."s3_multipart_uploads_parts" OWNER TO "supabase_storage_admin";

--
-- Name: vector_indexes; Type: TABLE; Schema: storage; Owner: supabase_storage_admin
--

CREATE TABLE "storage"."vector_indexes" (
    "id" "text" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL COLLATE "pg_catalog"."C",
    "bucket_id" "text" NOT NULL,
    "data_type" "text" NOT NULL,
    "dimension" integer NOT NULL,
    "distance_metric" "text" NOT NULL,
    "metadata_configuration" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "storage"."vector_indexes" OWNER TO "supabase_storage_admin";

--
-- Name: refresh_tokens id; Type: DEFAULT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."refresh_tokens" ALTER COLUMN "id" SET DEFAULT "nextval"('"auth"."refresh_tokens_id_seq"'::"regclass");


--
-- Name: mfa_amr_claims amr_id_pk; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."mfa_amr_claims"
    ADD CONSTRAINT "amr_id_pk" PRIMARY KEY ("id");


--
-- Name: audit_log_entries audit_log_entries_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."audit_log_entries"
    ADD CONSTRAINT "audit_log_entries_pkey" PRIMARY KEY ("id");


--
-- Name: custom_oauth_providers custom_oauth_providers_identifier_key; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."custom_oauth_providers"
    ADD CONSTRAINT "custom_oauth_providers_identifier_key" UNIQUE ("identifier");


--
-- Name: custom_oauth_providers custom_oauth_providers_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."custom_oauth_providers"
    ADD CONSTRAINT "custom_oauth_providers_pkey" PRIMARY KEY ("id");


--
-- Name: flow_state flow_state_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."flow_state"
    ADD CONSTRAINT "flow_state_pkey" PRIMARY KEY ("id");


--
-- Name: identities identities_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."identities"
    ADD CONSTRAINT "identities_pkey" PRIMARY KEY ("id");


--
-- Name: identities identities_provider_id_provider_unique; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."identities"
    ADD CONSTRAINT "identities_provider_id_provider_unique" UNIQUE ("provider_id", "provider");


--
-- Name: instances instances_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."instances"
    ADD CONSTRAINT "instances_pkey" PRIMARY KEY ("id");


--
-- Name: mfa_amr_claims mfa_amr_claims_session_id_authentication_method_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."mfa_amr_claims"
    ADD CONSTRAINT "mfa_amr_claims_session_id_authentication_method_pkey" UNIQUE ("session_id", "authentication_method");


--
-- Name: mfa_challenges mfa_challenges_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."mfa_challenges"
    ADD CONSTRAINT "mfa_challenges_pkey" PRIMARY KEY ("id");


--
-- Name: mfa_factors mfa_factors_last_challenged_at_key; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."mfa_factors"
    ADD CONSTRAINT "mfa_factors_last_challenged_at_key" UNIQUE ("last_challenged_at");


--
-- Name: mfa_factors mfa_factors_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."mfa_factors"
    ADD CONSTRAINT "mfa_factors_pkey" PRIMARY KEY ("id");


--
-- Name: oauth_authorizations oauth_authorizations_authorization_code_key; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."oauth_authorizations"
    ADD CONSTRAINT "oauth_authorizations_authorization_code_key" UNIQUE ("authorization_code");


--
-- Name: oauth_authorizations oauth_authorizations_authorization_id_key; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."oauth_authorizations"
    ADD CONSTRAINT "oauth_authorizations_authorization_id_key" UNIQUE ("authorization_id");


--
-- Name: oauth_authorizations oauth_authorizations_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."oauth_authorizations"
    ADD CONSTRAINT "oauth_authorizations_pkey" PRIMARY KEY ("id");


--
-- Name: oauth_client_states oauth_client_states_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."oauth_client_states"
    ADD CONSTRAINT "oauth_client_states_pkey" PRIMARY KEY ("id");


--
-- Name: oauth_clients oauth_clients_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."oauth_clients"
    ADD CONSTRAINT "oauth_clients_pkey" PRIMARY KEY ("id");


--
-- Name: oauth_consents oauth_consents_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."oauth_consents"
    ADD CONSTRAINT "oauth_consents_pkey" PRIMARY KEY ("id");


--
-- Name: oauth_consents oauth_consents_user_client_unique; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."oauth_consents"
    ADD CONSTRAINT "oauth_consents_user_client_unique" UNIQUE ("user_id", "client_id");


--
-- Name: one_time_tokens one_time_tokens_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."one_time_tokens"
    ADD CONSTRAINT "one_time_tokens_pkey" PRIMARY KEY ("id");


--
-- Name: refresh_tokens refresh_tokens_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."refresh_tokens"
    ADD CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id");


--
-- Name: refresh_tokens refresh_tokens_token_unique; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."refresh_tokens"
    ADD CONSTRAINT "refresh_tokens_token_unique" UNIQUE ("token");


--
-- Name: saml_providers saml_providers_entity_id_key; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."saml_providers"
    ADD CONSTRAINT "saml_providers_entity_id_key" UNIQUE ("entity_id");


--
-- Name: saml_providers saml_providers_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."saml_providers"
    ADD CONSTRAINT "saml_providers_pkey" PRIMARY KEY ("id");


--
-- Name: saml_relay_states saml_relay_states_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."saml_relay_states"
    ADD CONSTRAINT "saml_relay_states_pkey" PRIMARY KEY ("id");


--
-- Name: schema_migrations schema_migrations_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."schema_migrations"
    ADD CONSTRAINT "schema_migrations_pkey" PRIMARY KEY ("version");


--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."sessions"
    ADD CONSTRAINT "sessions_pkey" PRIMARY KEY ("id");


--
-- Name: sso_domains sso_domains_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."sso_domains"
    ADD CONSTRAINT "sso_domains_pkey" PRIMARY KEY ("id");


--
-- Name: sso_providers sso_providers_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."sso_providers"
    ADD CONSTRAINT "sso_providers_pkey" PRIMARY KEY ("id");


--
-- Name: users users_phone_key; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."users"
    ADD CONSTRAINT "users_phone_key" UNIQUE ("phone");


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."users"
    ADD CONSTRAINT "users_pkey" PRIMARY KEY ("id");


--
-- Name: webauthn_challenges webauthn_challenges_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."webauthn_challenges"
    ADD CONSTRAINT "webauthn_challenges_pkey" PRIMARY KEY ("id");


--
-- Name: webauthn_credentials webauthn_credentials_pkey; Type: CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."webauthn_credentials"
    ADD CONSTRAINT "webauthn_credentials_pkey" PRIMARY KEY ("id");


--
-- Name: academic_honors academic_honors_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."academic_honors"
    ADD CONSTRAINT "academic_honors_pkey" PRIMARY KEY ("id");


--
-- Name: academic_honors academic_honors_student_id_term_id_honor_type_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."academic_honors"
    ADD CONSTRAINT "academic_honors_student_id_term_id_honor_type_key" UNIQUE ("student_id", "term_id", "honor_type");


--
-- Name: academic_terms academic_terms_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."academic_terms"
    ADD CONSTRAINT "academic_terms_pkey" PRIMARY KEY ("id");


--
-- Name: academic_terms academic_terms_school_year_semester_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."academic_terms"
    ADD CONSTRAINT "academic_terms_school_year_semester_key" UNIQUE ("school_year", "semester");


--
-- Name: admin_profile admin_profile_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."admin_profile"
    ADD CONSTRAINT "admin_profile_pkey" PRIMARY KEY ("user_id");


--
-- Name: approval_audit_logs approval_audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."approval_audit_logs"
    ADD CONSTRAINT "approval_audit_logs_pkey" PRIMARY KEY ("id");


--
-- Name: class_offerings class_offerings_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."class_offerings"
    ADD CONSTRAINT "class_offerings_pkey" PRIMARY KEY ("id");


--
-- Name: class_offerings class_offerings_term_id_section_id_subject_id_teacher_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."class_offerings"
    ADD CONSTRAINT "class_offerings_term_id_section_id_subject_id_teacher_id_key" UNIQUE ("term_id", "section_id", "subject_id", "teacher_id");


--
-- Name: curriculum_versions curriculum_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."curriculum_versions"
    ADD CONSTRAINT "curriculum_versions_pkey" PRIMARY KEY ("id");


--
-- Name: curriculum_versions curriculum_versions_program_id_name_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."curriculum_versions"
    ADD CONSTRAINT "curriculum_versions_program_id_name_key" UNIQUE ("program_id", "name");


--
-- Name: enrollments enrollments_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "enrollments_pkey" PRIMARY KEY ("id");


--
-- Name: enrollments enrollments_student_id_term_id_subject_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "enrollments_student_id_term_id_subject_id_key" UNIQUE ("student_id", "term_id", "subject_id");


--
-- Name: grade_attendance_entries grade_attendance_entries_class_offering_id_student_id_meeti_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grade_attendance_entries"
    ADD CONSTRAINT "grade_attendance_entries_class_offering_id_student_id_meeti_key" UNIQUE ("class_offering_id", "student_id", "meeting_date", "period");


--
-- Name: grade_attendance_entries grade_attendance_entries_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grade_attendance_entries"
    ADD CONSTRAINT "grade_attendance_entries_pkey" PRIMARY KEY ("id");


--
-- Name: grade_audit_logs grade_audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grade_audit_logs"
    ADD CONSTRAINT "grade_audit_logs_pkey" PRIMARY KEY ("id");


--
-- Name: grade_components grade_components_class_offering_id_student_id_period_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grade_components"
    ADD CONSTRAINT "grade_components_class_offering_id_student_id_period_key" UNIQUE ("class_offering_id", "student_id", "period");


--
-- Name: grade_components grade_components_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grade_components"
    ADD CONSTRAINT "grade_components_pkey" PRIMARY KEY ("id");


--
-- Name: grade_sheet_settings grade_sheet_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grade_sheet_settings"
    ADD CONSTRAINT "grade_sheet_settings_pkey" PRIMARY KEY ("class_offering_id");


--
-- Name: grades grades_class_offering_id_student_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grades"
    ADD CONSTRAINT "grades_class_offering_id_student_id_key" UNIQUE ("class_offering_id", "student_id");


--
-- Name: grades grades_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grades"
    ADD CONSTRAINT "grades_pkey" PRIMARY KEY ("id");


--
-- Name: irregular_plan_items irregular_plan_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."irregular_plan_items"
    ADD CONSTRAINT "irregular_plan_items_pkey" PRIMARY KEY ("id");


--
-- Name: irregular_plan_items irregular_plan_items_plan_id_subject_id_section_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."irregular_plan_items"
    ADD CONSTRAINT "irregular_plan_items_plan_id_subject_id_section_id_key" UNIQUE ("plan_id", "subject_id", "section_id");


--
-- Name: irregular_plans irregular_plans_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."irregular_plans"
    ADD CONSTRAINT "irregular_plans_pkey" PRIMARY KEY ("id");


--
-- Name: irregular_plans irregular_plans_plan_code_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."irregular_plans"
    ADD CONSTRAINT "irregular_plans_plan_code_key" UNIQUE ("plan_code");


--
-- Name: irregular_plans irregular_plans_student_id_term_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."irregular_plans"
    ADD CONSTRAINT "irregular_plans_student_id_term_id_key" UNIQUE ("student_id", "term_id");


--
-- Name: letters_of_intent letters_of_intent_loi_code_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."letters_of_intent"
    ADD CONSTRAINT "letters_of_intent_loi_code_key" UNIQUE ("loi_code");


--
-- Name: letters_of_intent letters_of_intent_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."letters_of_intent"
    ADD CONSTRAINT "letters_of_intent_pkey" PRIMARY KEY ("id");


--
-- Name: letters_of_intent letters_of_intent_student_id_term_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."letters_of_intent"
    ADD CONSTRAINT "letters_of_intent_student_id_term_id_key" UNIQUE ("student_id", "term_id");


--
-- Name: media_uploads media_uploads_object_path_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."media_uploads"
    ADD CONSTRAINT "media_uploads_object_path_key" UNIQUE ("object_path");


--
-- Name: media_uploads media_uploads_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."media_uploads"
    ADD CONSTRAINT "media_uploads_pkey" PRIMARY KEY ("id");


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_pkey" PRIMARY KEY ("id");


--
-- Name: profiles profiles_email_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_email_key" UNIQUE ("email");


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("user_id");


--
-- Name: programs programs_code_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."programs"
    ADD CONSTRAINT "programs_code_key" UNIQUE ("code");


--
-- Name: programs programs_name_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."programs"
    ADD CONSTRAINT "programs_name_key" UNIQUE ("name");


--
-- Name: programs programs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."programs"
    ADD CONSTRAINT "programs_pkey" PRIMARY KEY ("id");


--
-- Name: schedule_conflicts schedule_conflicts_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_conflicts"
    ADD CONSTRAINT "schedule_conflicts_pkey" PRIMARY KEY ("id");


--
-- Name: schedule_entries schedule_entries_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_entries"
    ADD CONSTRAINT "schedule_entries_pkey" PRIMARY KEY ("id");


--
-- Name: schedule_generation_logs schedule_generation_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_generation_logs"
    ADD CONSTRAINT "schedule_generation_logs_pkey" PRIMARY KEY ("id");


--
-- Name: schedule_publication_items schedule_publication_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_publication_items"
    ADD CONSTRAINT "schedule_publication_items_pkey" PRIMARY KEY ("id");


--
-- Name: schedule_publication_items schedule_publication_items_publication_id_schedule_entry_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_publication_items"
    ADD CONSTRAINT "schedule_publication_items_publication_id_schedule_entry_id_key" UNIQUE ("publication_id", "schedule_entry_id");


--
-- Name: schedule_publications schedule_publications_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_publications"
    ADD CONSTRAINT "schedule_publications_pkey" PRIMARY KEY ("id");


--
-- Name: sections sections_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."sections"
    ADD CONSTRAINT "sections_pkey" PRIMARY KEY ("id");


--
-- Name: sections sections_term_id_section_code_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."sections"
    ADD CONSTRAINT "sections_term_id_section_code_key" UNIQUE ("term_id", "section_code");


--
-- Name: standing_evaluations standing_evaluations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."standing_evaluations"
    ADD CONSTRAINT "standing_evaluations_pkey" PRIMARY KEY ("id");


--
-- Name: standing_evaluations standing_evaluations_student_id_term_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."standing_evaluations"
    ADD CONSTRAINT "standing_evaluations_student_id_term_id_key" UNIQUE ("student_id", "term_id");


--
-- Name: student_subject_completions student_subject_completions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."student_subject_completions"
    ADD CONSTRAINT "student_subject_completions_pkey" PRIMARY KEY ("id");


--
-- Name: student_subject_completions student_subject_completions_student_id_subject_id_term_take_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."student_subject_completions"
    ADD CONSTRAINT "student_subject_completions_student_id_subject_id_term_take_key" UNIQUE ("student_id", "subject_id", "term_taken");


--
-- Name: students students_email_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_email_key" UNIQUE ("email");


--
-- Name: students students_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_pkey" PRIMARY KEY ("id");


--
-- Name: students students_student_number_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_student_number_key" UNIQUE ("student_number");


--
-- Name: students students_user_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_user_id_key" UNIQUE ("user_id");


--
-- Name: subject_prerequisites subject_prerequisites_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."subject_prerequisites"
    ADD CONSTRAINT "subject_prerequisites_pkey" PRIMARY KEY ("id");


--
-- Name: subject_prerequisites subject_prerequisites_subject_id_prerequisite_subject_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."subject_prerequisites"
    ADD CONSTRAINT "subject_prerequisites_subject_id_prerequisite_subject_id_key" UNIQUE ("subject_id", "prerequisite_subject_id");


--
-- Name: subjects subjects_code_unique_per_curriculum; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."subjects"
    ADD CONSTRAINT "subjects_code_unique_per_curriculum" UNIQUE ("curriculum_version_id", "normalized_subject_code");


--
-- Name: subjects subjects_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."subjects"
    ADD CONSTRAINT "subjects_pkey" PRIMARY KEY ("id");


--
-- Name: teacher_availability teacher_availability_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."teacher_availability"
    ADD CONSTRAINT "teacher_availability_pkey" PRIMARY KEY ("id");


--
-- Name: teacher_subject_assignments teacher_subject_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."teacher_subject_assignments"
    ADD CONSTRAINT "teacher_subject_assignments_pkey" PRIMARY KEY ("id");


--
-- Name: teacher_subject_assignments teacher_subject_assignments_teacher_id_subject_id_term_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."teacher_subject_assignments"
    ADD CONSTRAINT "teacher_subject_assignments_teacher_id_subject_id_term_id_key" UNIQUE ("teacher_id", "subject_id", "term_id");


--
-- Name: teachers teachers_employee_no_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."teachers"
    ADD CONSTRAINT "teachers_employee_no_key" UNIQUE ("employee_no");


--
-- Name: teachers teachers_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."teachers"
    ADD CONSTRAINT "teachers_pkey" PRIMARY KEY ("id");


--
-- Name: teachers teachers_user_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."teachers"
    ADD CONSTRAINT "teachers_user_id_key" UNIQUE ("user_id");


--
-- Name: venue_program_restrictions venue_program_restrictions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."venue_program_restrictions"
    ADD CONSTRAINT "venue_program_restrictions_pkey" PRIMARY KEY ("id");


--
-- Name: venue_program_restrictions venue_program_restrictions_venue_id_program_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."venue_program_restrictions"
    ADD CONSTRAINT "venue_program_restrictions_venue_id_program_id_key" UNIQUE ("venue_id", "program_id");


--
-- Name: venues venues_name_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."venues"
    ADD CONSTRAINT "venues_name_key" UNIQUE ("name");


--
-- Name: venues venues_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."venues"
    ADD CONSTRAINT "venues_pkey" PRIMARY KEY ("id");


--
-- Name: buckets_analytics buckets_analytics_pkey; Type: CONSTRAINT; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE ONLY "storage"."buckets_analytics"
    ADD CONSTRAINT "buckets_analytics_pkey" PRIMARY KEY ("id");


--
-- Name: buckets buckets_pkey; Type: CONSTRAINT; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE ONLY "storage"."buckets"
    ADD CONSTRAINT "buckets_pkey" PRIMARY KEY ("id");


--
-- Name: buckets_vectors buckets_vectors_pkey; Type: CONSTRAINT; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE ONLY "storage"."buckets_vectors"
    ADD CONSTRAINT "buckets_vectors_pkey" PRIMARY KEY ("id");


--
-- Name: migrations migrations_name_key; Type: CONSTRAINT; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE ONLY "storage"."migrations"
    ADD CONSTRAINT "migrations_name_key" UNIQUE ("name");


--
-- Name: migrations migrations_pkey; Type: CONSTRAINT; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE ONLY "storage"."migrations"
    ADD CONSTRAINT "migrations_pkey" PRIMARY KEY ("id");


--
-- Name: objects objects_pkey; Type: CONSTRAINT; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE ONLY "storage"."objects"
    ADD CONSTRAINT "objects_pkey" PRIMARY KEY ("id");


--
-- Name: s3_multipart_uploads_parts s3_multipart_uploads_parts_pkey; Type: CONSTRAINT; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE ONLY "storage"."s3_multipart_uploads_parts"
    ADD CONSTRAINT "s3_multipart_uploads_parts_pkey" PRIMARY KEY ("id");


--
-- Name: s3_multipart_uploads s3_multipart_uploads_pkey; Type: CONSTRAINT; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE ONLY "storage"."s3_multipart_uploads"
    ADD CONSTRAINT "s3_multipart_uploads_pkey" PRIMARY KEY ("id");


--
-- Name: vector_indexes vector_indexes_pkey; Type: CONSTRAINT; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE ONLY "storage"."vector_indexes"
    ADD CONSTRAINT "vector_indexes_pkey" PRIMARY KEY ("id");


--
-- Name: audit_logs_instance_id_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "audit_logs_instance_id_idx" ON "auth"."audit_log_entries" USING "btree" ("instance_id");


--
-- Name: confirmation_token_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE UNIQUE INDEX "confirmation_token_idx" ON "auth"."users" USING "btree" ("confirmation_token") WHERE (("confirmation_token")::"text" !~ '^[0-9 ]*$'::"text");


--
-- Name: custom_oauth_providers_created_at_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "custom_oauth_providers_created_at_idx" ON "auth"."custom_oauth_providers" USING "btree" ("created_at");


--
-- Name: custom_oauth_providers_enabled_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "custom_oauth_providers_enabled_idx" ON "auth"."custom_oauth_providers" USING "btree" ("enabled");


--
-- Name: custom_oauth_providers_identifier_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "custom_oauth_providers_identifier_idx" ON "auth"."custom_oauth_providers" USING "btree" ("identifier");


--
-- Name: custom_oauth_providers_provider_type_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "custom_oauth_providers_provider_type_idx" ON "auth"."custom_oauth_providers" USING "btree" ("provider_type");


--
-- Name: email_change_token_current_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE UNIQUE INDEX "email_change_token_current_idx" ON "auth"."users" USING "btree" ("email_change_token_current") WHERE (("email_change_token_current")::"text" !~ '^[0-9 ]*$'::"text");


--
-- Name: email_change_token_new_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE UNIQUE INDEX "email_change_token_new_idx" ON "auth"."users" USING "btree" ("email_change_token_new") WHERE (("email_change_token_new")::"text" !~ '^[0-9 ]*$'::"text");


--
-- Name: factor_id_created_at_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "factor_id_created_at_idx" ON "auth"."mfa_factors" USING "btree" ("user_id", "created_at");


--
-- Name: flow_state_created_at_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "flow_state_created_at_idx" ON "auth"."flow_state" USING "btree" ("created_at" DESC);


--
-- Name: identities_email_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "identities_email_idx" ON "auth"."identities" USING "btree" ("email" "text_pattern_ops");


--
-- Name: INDEX "identities_email_idx"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON INDEX "auth"."identities_email_idx" IS 'Auth: Ensures indexed queries on the email column';


--
-- Name: identities_user_id_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "identities_user_id_idx" ON "auth"."identities" USING "btree" ("user_id");


--
-- Name: idx_auth_code; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "idx_auth_code" ON "auth"."flow_state" USING "btree" ("auth_code");


--
-- Name: idx_oauth_client_states_created_at; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "idx_oauth_client_states_created_at" ON "auth"."oauth_client_states" USING "btree" ("created_at");


--
-- Name: idx_user_id_auth_method; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "idx_user_id_auth_method" ON "auth"."flow_state" USING "btree" ("user_id", "authentication_method");


--
-- Name: idx_users_created_at_desc; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "idx_users_created_at_desc" ON "auth"."users" USING "btree" ("created_at" DESC);


--
-- Name: idx_users_email; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "idx_users_email" ON "auth"."users" USING "btree" ("email");


--
-- Name: idx_users_last_sign_in_at_desc; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "idx_users_last_sign_in_at_desc" ON "auth"."users" USING "btree" ("last_sign_in_at" DESC);


--
-- Name: idx_users_name; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "idx_users_name" ON "auth"."users" USING "btree" ((("raw_user_meta_data" ->> 'name'::"text"))) WHERE (("raw_user_meta_data" ->> 'name'::"text") IS NOT NULL);


--
-- Name: mfa_challenge_created_at_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "mfa_challenge_created_at_idx" ON "auth"."mfa_challenges" USING "btree" ("created_at" DESC);


--
-- Name: mfa_factors_user_friendly_name_unique; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE UNIQUE INDEX "mfa_factors_user_friendly_name_unique" ON "auth"."mfa_factors" USING "btree" ("friendly_name", "user_id") WHERE (TRIM(BOTH FROM "friendly_name") <> ''::"text");


--
-- Name: mfa_factors_user_id_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "mfa_factors_user_id_idx" ON "auth"."mfa_factors" USING "btree" ("user_id");


--
-- Name: oauth_auth_pending_exp_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "oauth_auth_pending_exp_idx" ON "auth"."oauth_authorizations" USING "btree" ("expires_at") WHERE ("status" = 'pending'::"auth"."oauth_authorization_status");


--
-- Name: oauth_clients_deleted_at_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "oauth_clients_deleted_at_idx" ON "auth"."oauth_clients" USING "btree" ("deleted_at");


--
-- Name: oauth_consents_active_client_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "oauth_consents_active_client_idx" ON "auth"."oauth_consents" USING "btree" ("client_id") WHERE ("revoked_at" IS NULL);


--
-- Name: oauth_consents_active_user_client_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "oauth_consents_active_user_client_idx" ON "auth"."oauth_consents" USING "btree" ("user_id", "client_id") WHERE ("revoked_at" IS NULL);


--
-- Name: oauth_consents_user_order_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "oauth_consents_user_order_idx" ON "auth"."oauth_consents" USING "btree" ("user_id", "granted_at" DESC);


--
-- Name: one_time_tokens_relates_to_hash_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "one_time_tokens_relates_to_hash_idx" ON "auth"."one_time_tokens" USING "hash" ("relates_to");


--
-- Name: one_time_tokens_token_hash_hash_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "one_time_tokens_token_hash_hash_idx" ON "auth"."one_time_tokens" USING "hash" ("token_hash");


--
-- Name: one_time_tokens_user_id_token_type_key; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE UNIQUE INDEX "one_time_tokens_user_id_token_type_key" ON "auth"."one_time_tokens" USING "btree" ("user_id", "token_type");


--
-- Name: reauthentication_token_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE UNIQUE INDEX "reauthentication_token_idx" ON "auth"."users" USING "btree" ("reauthentication_token") WHERE (("reauthentication_token")::"text" !~ '^[0-9 ]*$'::"text");


--
-- Name: recovery_token_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE UNIQUE INDEX "recovery_token_idx" ON "auth"."users" USING "btree" ("recovery_token") WHERE (("recovery_token")::"text" !~ '^[0-9 ]*$'::"text");


--
-- Name: refresh_tokens_instance_id_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "refresh_tokens_instance_id_idx" ON "auth"."refresh_tokens" USING "btree" ("instance_id");


--
-- Name: refresh_tokens_instance_id_user_id_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "refresh_tokens_instance_id_user_id_idx" ON "auth"."refresh_tokens" USING "btree" ("instance_id", "user_id");


--
-- Name: refresh_tokens_parent_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "refresh_tokens_parent_idx" ON "auth"."refresh_tokens" USING "btree" ("parent");


--
-- Name: refresh_tokens_session_id_revoked_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "refresh_tokens_session_id_revoked_idx" ON "auth"."refresh_tokens" USING "btree" ("session_id", "revoked");


--
-- Name: refresh_tokens_updated_at_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "refresh_tokens_updated_at_idx" ON "auth"."refresh_tokens" USING "btree" ("updated_at" DESC);


--
-- Name: saml_providers_sso_provider_id_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "saml_providers_sso_provider_id_idx" ON "auth"."saml_providers" USING "btree" ("sso_provider_id");


--
-- Name: saml_relay_states_created_at_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "saml_relay_states_created_at_idx" ON "auth"."saml_relay_states" USING "btree" ("created_at" DESC);


--
-- Name: saml_relay_states_for_email_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "saml_relay_states_for_email_idx" ON "auth"."saml_relay_states" USING "btree" ("for_email");


--
-- Name: saml_relay_states_sso_provider_id_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "saml_relay_states_sso_provider_id_idx" ON "auth"."saml_relay_states" USING "btree" ("sso_provider_id");


--
-- Name: sessions_not_after_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "sessions_not_after_idx" ON "auth"."sessions" USING "btree" ("not_after" DESC);


--
-- Name: sessions_oauth_client_id_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "sessions_oauth_client_id_idx" ON "auth"."sessions" USING "btree" ("oauth_client_id");


--
-- Name: sessions_user_id_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "sessions_user_id_idx" ON "auth"."sessions" USING "btree" ("user_id");


--
-- Name: sso_domains_domain_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE UNIQUE INDEX "sso_domains_domain_idx" ON "auth"."sso_domains" USING "btree" ("lower"("domain"));


--
-- Name: sso_domains_sso_provider_id_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "sso_domains_sso_provider_id_idx" ON "auth"."sso_domains" USING "btree" ("sso_provider_id");


--
-- Name: sso_providers_resource_id_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE UNIQUE INDEX "sso_providers_resource_id_idx" ON "auth"."sso_providers" USING "btree" ("lower"("resource_id"));


--
-- Name: sso_providers_resource_id_pattern_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "sso_providers_resource_id_pattern_idx" ON "auth"."sso_providers" USING "btree" ("resource_id" "text_pattern_ops");


--
-- Name: unique_phone_factor_per_user; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE UNIQUE INDEX "unique_phone_factor_per_user" ON "auth"."mfa_factors" USING "btree" ("user_id", "phone");


--
-- Name: user_id_created_at_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "user_id_created_at_idx" ON "auth"."sessions" USING "btree" ("user_id", "created_at");


--
-- Name: users_email_partial_key; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE UNIQUE INDEX "users_email_partial_key" ON "auth"."users" USING "btree" ("email") WHERE ("is_sso_user" = false);


--
-- Name: INDEX "users_email_partial_key"; Type: COMMENT; Schema: auth; Owner: supabase_auth_admin
--

COMMENT ON INDEX "auth"."users_email_partial_key" IS 'Auth: A partial unique index that applies only when is_sso_user is false';


--
-- Name: users_instance_id_email_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "users_instance_id_email_idx" ON "auth"."users" USING "btree" ("instance_id", "lower"(("email")::"text"));


--
-- Name: users_instance_id_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "users_instance_id_idx" ON "auth"."users" USING "btree" ("instance_id");


--
-- Name: users_is_anonymous_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "users_is_anonymous_idx" ON "auth"."users" USING "btree" ("is_anonymous");


--
-- Name: webauthn_challenges_expires_at_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "webauthn_challenges_expires_at_idx" ON "auth"."webauthn_challenges" USING "btree" ("expires_at");


--
-- Name: webauthn_challenges_user_id_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "webauthn_challenges_user_id_idx" ON "auth"."webauthn_challenges" USING "btree" ("user_id");


--
-- Name: webauthn_credentials_credential_id_key; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE UNIQUE INDEX "webauthn_credentials_credential_id_key" ON "auth"."webauthn_credentials" USING "btree" ("credential_id");


--
-- Name: webauthn_credentials_user_id_idx; Type: INDEX; Schema: auth; Owner: supabase_auth_admin
--

CREATE INDEX "webauthn_credentials_user_id_idx" ON "auth"."webauthn_credentials" USING "btree" ("user_id");


--
-- Name: idx_class_offerings_term_program; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_class_offerings_term_program" ON "public"."class_offerings" USING "btree" ("term_id", "program_id");


--
-- Name: idx_enrollments_section_subject_term; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_enrollments_section_subject_term" ON "public"."enrollments" USING "btree" ("section_id", "subject_id", "term_id");


--
-- Name: idx_enrollments_student_term; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_enrollments_student_term" ON "public"."enrollments" USING "btree" ("student_id", "term_id");


--
-- Name: idx_grade_components_class_student_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_grade_components_class_student_status" ON "public"."grade_components" USING "btree" ("class_offering_id", "student_id", "status");


--
-- Name: idx_grades_class_student_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_grades_class_student_status" ON "public"."grades" USING "btree" ("class_offering_id", "student_id", "status");


--
-- Name: idx_irregular_plans_term_status_program; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_irregular_plans_term_status_program" ON "public"."irregular_plans" USING "btree" ("term_id", "status", "program_id");


--
-- Name: idx_loi_term_status_program; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_loi_term_status_program" ON "public"."letters_of_intent" USING "btree" ("term_id", "status", "program_id");


--
-- Name: idx_notifications_recipient_read; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_notifications_recipient_read" ON "public"."notifications" USING "btree" ("recipient_user_id", "is_read");


--
-- Name: idx_schedule_conflicts_term_resolved; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_schedule_conflicts_term_resolved" ON "public"."schedule_conflicts" USING "btree" ("term_id", "is_resolved");


--
-- Name: idx_schedule_entries_section_day_time; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_schedule_entries_section_day_time" ON "public"."schedule_entries" USING "btree" ("section_id", "day_of_week", "start_time", "end_time");


--
-- Name: idx_schedule_entries_teacher_day_time; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_schedule_entries_teacher_day_time" ON "public"."schedule_entries" USING "btree" ("teacher_id", "day_of_week", "start_time", "end_time");


--
-- Name: idx_schedule_entries_term_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_schedule_entries_term_status" ON "public"."schedule_entries" USING "btree" ("term_id", "schedule_status");


--
-- Name: idx_schedule_entries_venue_day_time; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_schedule_entries_venue_day_time" ON "public"."schedule_entries" USING "btree" ("venue_id", "day_of_week", "start_time", "end_time");


--
-- Name: idx_sections_term_program; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_sections_term_program" ON "public"."sections" USING "btree" ("term_id", "program_id");


--
-- Name: idx_sections_year_semester; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_sections_year_semester" ON "public"."sections" USING "btree" ("year_level", "semester");


--
-- Name: idx_students_program_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_students_program_id" ON "public"."students" USING "btree" ("program_id");


--
-- Name: idx_students_standing_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_students_standing_status" ON "public"."students" USING "btree" ("standing_status");


--
-- Name: idx_students_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_students_user_id" ON "public"."students" USING "btree" ("user_id");


--
-- Name: idx_subjects_program_year_sem; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_subjects_program_year_sem" ON "public"."subjects" USING "btree" ("program_id", "year_level", "semester");


--
-- Name: idx_teacher_availability_term_teacher; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_teacher_availability_term_teacher" ON "public"."teacher_availability" USING "btree" ("term_id", "teacher_id");


--
-- Name: idx_tsa_term_subject; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "idx_tsa_term_subject" ON "public"."teacher_subject_assignments" USING "btree" ("term_id", "subject_id");


--
-- Name: ux_academic_terms_single_active; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "ux_academic_terms_single_active" ON "public"."academic_terms" USING "btree" ("is_active") WHERE ("is_active" = true);


--
-- Name: ux_schedule_publications_term_program_version; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "ux_schedule_publications_term_program_version" ON "public"."schedule_publications" USING "btree" ("term_id", COALESCE("program_id", '00000000-0000-0000-0000-000000000000'::"uuid"), "version_no");


--
-- Name: bname; Type: INDEX; Schema: storage; Owner: supabase_storage_admin
--

CREATE UNIQUE INDEX "bname" ON "storage"."buckets" USING "btree" ("name");


--
-- Name: bucketid_objname; Type: INDEX; Schema: storage; Owner: supabase_storage_admin
--

CREATE UNIQUE INDEX "bucketid_objname" ON "storage"."objects" USING "btree" ("bucket_id", "name");


--
-- Name: buckets_analytics_unique_name_idx; Type: INDEX; Schema: storage; Owner: supabase_storage_admin
--

CREATE UNIQUE INDEX "buckets_analytics_unique_name_idx" ON "storage"."buckets_analytics" USING "btree" ("name") WHERE ("deleted_at" IS NULL);


--
-- Name: idx_multipart_uploads_list; Type: INDEX; Schema: storage; Owner: supabase_storage_admin
--

CREATE INDEX "idx_multipart_uploads_list" ON "storage"."s3_multipart_uploads" USING "btree" ("bucket_id", "key", "created_at");


--
-- Name: idx_objects_bucket_id_name; Type: INDEX; Schema: storage; Owner: supabase_storage_admin
--

CREATE INDEX "idx_objects_bucket_id_name" ON "storage"."objects" USING "btree" ("bucket_id", "name" COLLATE "C");


--
-- Name: idx_objects_bucket_id_name_lower; Type: INDEX; Schema: storage; Owner: supabase_storage_admin
--

CREATE INDEX "idx_objects_bucket_id_name_lower" ON "storage"."objects" USING "btree" ("bucket_id", "lower"("name") COLLATE "C");


--
-- Name: name_prefix_search; Type: INDEX; Schema: storage; Owner: supabase_storage_admin
--

CREATE INDEX "name_prefix_search" ON "storage"."objects" USING "btree" ("name" "text_pattern_ops");


--
-- Name: vector_indexes_name_bucket_id_idx; Type: INDEX; Schema: storage; Owner: supabase_storage_admin
--

CREATE UNIQUE INDEX "vector_indexes_name_bucket_id_idx" ON "storage"."vector_indexes" USING "btree" ("name", "bucket_id");


--
-- Name: users on_auth_user_created; Type: TRIGGER; Schema: auth; Owner: supabase_auth_admin
--

CREATE TRIGGER "on_auth_user_created" AFTER INSERT ON "auth"."users" FOR EACH ROW EXECUTE FUNCTION "public"."handle_new_user"();


--
-- Name: sections trg_sections_set_year1_saturday_blocked; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_sections_set_year1_saturday_blocked" BEFORE INSERT OR UPDATE OF "year_level" ON "public"."sections" FOR EACH ROW EXECUTE FUNCTION "public"."sections_set_year1_saturday_blocked"();


--
-- Name: academic_honors trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."academic_honors" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: academic_terms trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."academic_terms" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: admin_profile trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."admin_profile" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: approval_audit_logs trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."approval_audit_logs" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: class_offerings trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."class_offerings" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: curriculum_versions trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."curriculum_versions" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: enrollments trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."enrollments" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: grade_attendance_entries trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."grade_attendance_entries" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: grade_audit_logs trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."grade_audit_logs" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: grade_components trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."grade_components" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: grade_sheet_settings trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."grade_sheet_settings" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: grades trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."grades" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: irregular_plan_items trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."irregular_plan_items" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: irregular_plans trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."irregular_plans" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: letters_of_intent trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."letters_of_intent" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: media_uploads trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."media_uploads" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: notifications trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."notifications" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: profiles trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: programs trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."programs" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: schedule_conflicts trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."schedule_conflicts" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: schedule_entries trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."schedule_entries" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: schedule_generation_logs trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."schedule_generation_logs" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: schedule_publications trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."schedule_publications" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: sections trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."sections" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: standing_evaluations trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."standing_evaluations" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: student_subject_completions trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."student_subject_completions" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: students trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."students" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: subject_prerequisites trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."subject_prerequisites" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: subjects trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."subjects" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: teacher_availability trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."teacher_availability" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: teacher_subject_assignments trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."teacher_subject_assignments" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: teachers trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."teachers" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: venue_program_restrictions trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."venue_program_restrictions" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: venues trg_set_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."venues" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();


--
-- Name: subjects trg_subjects_set_normalized_code; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_subjects_set_normalized_code" BEFORE INSERT OR UPDATE OF "subject_code" ON "public"."subjects" FOR EACH ROW EXECUTE FUNCTION "public"."subjects_set_normalized_code"();


--
-- Name: enrollments trg_sync_section_enrolled_count; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER "trg_sync_section_enrolled_count" AFTER INSERT OR DELETE OR UPDATE ON "public"."enrollments" FOR EACH ROW EXECUTE FUNCTION "public"."sync_section_enrolled_count"();


--
-- Name: buckets enforce_bucket_name_length_trigger; Type: TRIGGER; Schema: storage; Owner: supabase_storage_admin
--

CREATE TRIGGER "enforce_bucket_name_length_trigger" BEFORE INSERT OR UPDATE OF "name" ON "storage"."buckets" FOR EACH ROW EXECUTE FUNCTION "storage"."enforce_bucket_name_length"();


--
-- Name: buckets protect_buckets_delete; Type: TRIGGER; Schema: storage; Owner: supabase_storage_admin
--

CREATE TRIGGER "protect_buckets_delete" BEFORE DELETE ON "storage"."buckets" FOR EACH STATEMENT EXECUTE FUNCTION "storage"."protect_delete"();


--
-- Name: objects protect_objects_delete; Type: TRIGGER; Schema: storage; Owner: supabase_storage_admin
--

CREATE TRIGGER "protect_objects_delete" BEFORE DELETE ON "storage"."objects" FOR EACH STATEMENT EXECUTE FUNCTION "storage"."protect_delete"();


--
-- Name: objects update_objects_updated_at; Type: TRIGGER; Schema: storage; Owner: supabase_storage_admin
--

CREATE TRIGGER "update_objects_updated_at" BEFORE UPDATE ON "storage"."objects" FOR EACH ROW EXECUTE FUNCTION "storage"."update_updated_at_column"();


--
-- Name: identities identities_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."identities"
    ADD CONSTRAINT "identities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;


--
-- Name: mfa_amr_claims mfa_amr_claims_session_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."mfa_amr_claims"
    ADD CONSTRAINT "mfa_amr_claims_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "auth"."sessions"("id") ON DELETE CASCADE;


--
-- Name: mfa_challenges mfa_challenges_auth_factor_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."mfa_challenges"
    ADD CONSTRAINT "mfa_challenges_auth_factor_id_fkey" FOREIGN KEY ("factor_id") REFERENCES "auth"."mfa_factors"("id") ON DELETE CASCADE;


--
-- Name: mfa_factors mfa_factors_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."mfa_factors"
    ADD CONSTRAINT "mfa_factors_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;


--
-- Name: oauth_authorizations oauth_authorizations_client_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."oauth_authorizations"
    ADD CONSTRAINT "oauth_authorizations_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "auth"."oauth_clients"("id") ON DELETE CASCADE;


--
-- Name: oauth_authorizations oauth_authorizations_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."oauth_authorizations"
    ADD CONSTRAINT "oauth_authorizations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;


--
-- Name: oauth_consents oauth_consents_client_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."oauth_consents"
    ADD CONSTRAINT "oauth_consents_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "auth"."oauth_clients"("id") ON DELETE CASCADE;


--
-- Name: oauth_consents oauth_consents_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."oauth_consents"
    ADD CONSTRAINT "oauth_consents_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;


--
-- Name: one_time_tokens one_time_tokens_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."one_time_tokens"
    ADD CONSTRAINT "one_time_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;


--
-- Name: refresh_tokens refresh_tokens_session_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."refresh_tokens"
    ADD CONSTRAINT "refresh_tokens_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "auth"."sessions"("id") ON DELETE CASCADE;


--
-- Name: saml_providers saml_providers_sso_provider_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."saml_providers"
    ADD CONSTRAINT "saml_providers_sso_provider_id_fkey" FOREIGN KEY ("sso_provider_id") REFERENCES "auth"."sso_providers"("id") ON DELETE CASCADE;


--
-- Name: saml_relay_states saml_relay_states_flow_state_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."saml_relay_states"
    ADD CONSTRAINT "saml_relay_states_flow_state_id_fkey" FOREIGN KEY ("flow_state_id") REFERENCES "auth"."flow_state"("id") ON DELETE CASCADE;


--
-- Name: saml_relay_states saml_relay_states_sso_provider_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."saml_relay_states"
    ADD CONSTRAINT "saml_relay_states_sso_provider_id_fkey" FOREIGN KEY ("sso_provider_id") REFERENCES "auth"."sso_providers"("id") ON DELETE CASCADE;


--
-- Name: sessions sessions_oauth_client_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."sessions"
    ADD CONSTRAINT "sessions_oauth_client_id_fkey" FOREIGN KEY ("oauth_client_id") REFERENCES "auth"."oauth_clients"("id") ON DELETE CASCADE;


--
-- Name: sessions sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."sessions"
    ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;


--
-- Name: sso_domains sso_domains_sso_provider_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."sso_domains"
    ADD CONSTRAINT "sso_domains_sso_provider_id_fkey" FOREIGN KEY ("sso_provider_id") REFERENCES "auth"."sso_providers"("id") ON DELETE CASCADE;


--
-- Name: webauthn_challenges webauthn_challenges_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."webauthn_challenges"
    ADD CONSTRAINT "webauthn_challenges_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;


--
-- Name: webauthn_credentials webauthn_credentials_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE ONLY "auth"."webauthn_credentials"
    ADD CONSTRAINT "webauthn_credentials_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;


--
-- Name: academic_honors academic_honors_awarded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."academic_honors"
    ADD CONSTRAINT "academic_honors_awarded_by_fkey" FOREIGN KEY ("awarded_by") REFERENCES "public"."profiles"("user_id") ON DELETE SET NULL;


--
-- Name: academic_honors academic_honors_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."academic_honors"
    ADD CONSTRAINT "academic_honors_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;


--
-- Name: academic_honors academic_honors_term_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."academic_honors"
    ADD CONSTRAINT "academic_honors_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."academic_terms"("id") ON DELETE CASCADE;


--
-- Name: academic_terms academic_terms_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."academic_terms"
    ADD CONSTRAINT "academic_terms_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("user_id") ON DELETE SET NULL;


--
-- Name: admin_profile admin_profile_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."admin_profile"
    ADD CONSTRAINT "admin_profile_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE SET NULL;


--
-- Name: admin_profile admin_profile_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."admin_profile"
    ADD CONSTRAINT "admin_profile_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE CASCADE;


--
-- Name: approval_audit_logs approval_audit_logs_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."approval_audit_logs"
    ADD CONSTRAINT "approval_audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "public"."profiles"("user_id") ON DELETE RESTRICT;


--
-- Name: approval_audit_logs approval_audit_logs_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."approval_audit_logs"
    ADD CONSTRAINT "approval_audit_logs_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE SET NULL;


--
-- Name: class_offerings class_offerings_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."class_offerings"
    ADD CONSTRAINT "class_offerings_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE RESTRICT;


--
-- Name: class_offerings class_offerings_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."class_offerings"
    ADD CONSTRAINT "class_offerings_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE RESTRICT;


--
-- Name: class_offerings class_offerings_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."class_offerings"
    ADD CONSTRAINT "class_offerings_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE RESTRICT;


--
-- Name: class_offerings class_offerings_teacher_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."class_offerings"
    ADD CONSTRAINT "class_offerings_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "public"."teachers"("id") ON DELETE RESTRICT;


--
-- Name: class_offerings class_offerings_term_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."class_offerings"
    ADD CONSTRAINT "class_offerings_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."academic_terms"("id") ON DELETE CASCADE;


--
-- Name: curriculum_versions curriculum_versions_effective_from_term_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."curriculum_versions"
    ADD CONSTRAINT "curriculum_versions_effective_from_term_id_fkey" FOREIGN KEY ("effective_from_term_id") REFERENCES "public"."academic_terms"("id") ON DELETE SET NULL;


--
-- Name: curriculum_versions curriculum_versions_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."curriculum_versions"
    ADD CONSTRAINT "curriculum_versions_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE RESTRICT;


--
-- Name: enrollments enrollments_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "enrollments_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE RESTRICT;


--
-- Name: enrollments enrollments_schedule_entry_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "enrollments_schedule_entry_id_fkey" FOREIGN KEY ("schedule_entry_id") REFERENCES "public"."schedule_entries"("id") ON DELETE SET NULL;


--
-- Name: enrollments enrollments_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "enrollments_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE SET NULL;


--
-- Name: enrollments enrollments_source_irregular_plan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "enrollments_source_irregular_plan_id_fkey" FOREIGN KEY ("source_irregular_plan_id") REFERENCES "public"."irregular_plans"("id") ON DELETE SET NULL;


--
-- Name: enrollments enrollments_source_loi_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "enrollments_source_loi_id_fkey" FOREIGN KEY ("source_loi_id") REFERENCES "public"."letters_of_intent"("id") ON DELETE SET NULL;


--
-- Name: enrollments enrollments_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "enrollments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;


--
-- Name: enrollments enrollments_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "enrollments_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE RESTRICT;


--
-- Name: enrollments enrollments_term_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "enrollments_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."academic_terms"("id") ON DELETE CASCADE;


--
-- Name: grade_attendance_entries grade_attendance_entries_class_offering_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grade_attendance_entries"
    ADD CONSTRAINT "grade_attendance_entries_class_offering_id_fkey" FOREIGN KEY ("class_offering_id") REFERENCES "public"."class_offerings"("id") ON DELETE CASCADE;


--
-- Name: grade_attendance_entries grade_attendance_entries_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grade_attendance_entries"
    ADD CONSTRAINT "grade_attendance_entries_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("user_id") ON DELETE SET NULL;


--
-- Name: grade_attendance_entries grade_attendance_entries_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grade_attendance_entries"
    ADD CONSTRAINT "grade_attendance_entries_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;


--
-- Name: grade_audit_logs grade_audit_logs_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grade_audit_logs"
    ADD CONSTRAINT "grade_audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "public"."profiles"("user_id") ON DELETE RESTRICT;


--
-- Name: grade_audit_logs grade_audit_logs_class_offering_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grade_audit_logs"
    ADD CONSTRAINT "grade_audit_logs_class_offering_id_fkey" FOREIGN KEY ("class_offering_id") REFERENCES "public"."class_offerings"("id") ON DELETE SET NULL;


--
-- Name: grade_audit_logs grade_audit_logs_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grade_audit_logs"
    ADD CONSTRAINT "grade_audit_logs_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE SET NULL;


--
-- Name: grade_components grade_components_class_offering_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grade_components"
    ADD CONSTRAINT "grade_components_class_offering_id_fkey" FOREIGN KEY ("class_offering_id") REFERENCES "public"."class_offerings"("id") ON DELETE CASCADE;


--
-- Name: grade_components grade_components_posted_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grade_components"
    ADD CONSTRAINT "grade_components_posted_by_fkey" FOREIGN KEY ("posted_by") REFERENCES "public"."profiles"("user_id") ON DELETE SET NULL;


--
-- Name: grade_components grade_components_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grade_components"
    ADD CONSTRAINT "grade_components_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;


--
-- Name: grade_sheet_settings grade_sheet_settings_class_offering_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grade_sheet_settings"
    ADD CONSTRAINT "grade_sheet_settings_class_offering_id_fkey" FOREIGN KEY ("class_offering_id") REFERENCES "public"."class_offerings"("id") ON DELETE CASCADE;


--
-- Name: grade_sheet_settings grade_sheet_settings_locked_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grade_sheet_settings"
    ADD CONSTRAINT "grade_sheet_settings_locked_by_fkey" FOREIGN KEY ("locked_by") REFERENCES "public"."profiles"("user_id") ON DELETE SET NULL;


--
-- Name: grades grades_class_offering_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grades"
    ADD CONSTRAINT "grades_class_offering_id_fkey" FOREIGN KEY ("class_offering_id") REFERENCES "public"."class_offerings"("id") ON DELETE CASCADE;


--
-- Name: grades grades_posted_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grades"
    ADD CONSTRAINT "grades_posted_by_fkey" FOREIGN KEY ("posted_by") REFERENCES "public"."profiles"("user_id") ON DELETE SET NULL;


--
-- Name: grades grades_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."grades"
    ADD CONSTRAINT "grades_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;


--
-- Name: irregular_plan_items irregular_plan_items_plan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."irregular_plan_items"
    ADD CONSTRAINT "irregular_plan_items_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "public"."irregular_plans"("id") ON DELETE CASCADE;


--
-- Name: irregular_plan_items irregular_plan_items_schedule_entry_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."irregular_plan_items"
    ADD CONSTRAINT "irregular_plan_items_schedule_entry_id_fkey" FOREIGN KEY ("schedule_entry_id") REFERENCES "public"."schedule_entries"("id") ON DELETE SET NULL;


--
-- Name: irregular_plan_items irregular_plan_items_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."irregular_plan_items"
    ADD CONSTRAINT "irregular_plan_items_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE SET NULL;


--
-- Name: irregular_plan_items irregular_plan_items_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."irregular_plan_items"
    ADD CONSTRAINT "irregular_plan_items_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE RESTRICT;


--
-- Name: irregular_plans irregular_plans_home_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."irregular_plans"
    ADD CONSTRAINT "irregular_plans_home_section_id_fkey" FOREIGN KEY ("home_section_id") REFERENCES "public"."sections"("id") ON DELETE SET NULL;


--
-- Name: irregular_plans irregular_plans_override_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."irregular_plans"
    ADD CONSTRAINT "irregular_plans_override_by_fkey" FOREIGN KEY ("override_by") REFERENCES "public"."profiles"("user_id") ON DELETE SET NULL;


--
-- Name: irregular_plans irregular_plans_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."irregular_plans"
    ADD CONSTRAINT "irregular_plans_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE RESTRICT;


--
-- Name: irregular_plans irregular_plans_reviewed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."irregular_plans"
    ADD CONSTRAINT "irregular_plans_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "public"."profiles"("user_id") ON DELETE SET NULL;


--
-- Name: irregular_plans irregular_plans_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."irregular_plans"
    ADD CONSTRAINT "irregular_plans_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;


--
-- Name: irregular_plans irregular_plans_term_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."irregular_plans"
    ADD CONSTRAINT "irregular_plans_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."academic_terms"("id") ON DELETE CASCADE;


--
-- Name: letters_of_intent letters_of_intent_override_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."letters_of_intent"
    ADD CONSTRAINT "letters_of_intent_override_by_fkey" FOREIGN KEY ("override_by") REFERENCES "public"."profiles"("user_id") ON DELETE SET NULL;


--
-- Name: letters_of_intent letters_of_intent_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."letters_of_intent"
    ADD CONSTRAINT "letters_of_intent_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE RESTRICT;


--
-- Name: letters_of_intent letters_of_intent_reviewed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."letters_of_intent"
    ADD CONSTRAINT "letters_of_intent_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "public"."profiles"("user_id") ON DELETE SET NULL;


--
-- Name: letters_of_intent letters_of_intent_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."letters_of_intent"
    ADD CONSTRAINT "letters_of_intent_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE SET NULL;


--
-- Name: letters_of_intent letters_of_intent_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."letters_of_intent"
    ADD CONSTRAINT "letters_of_intent_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;


--
-- Name: letters_of_intent letters_of_intent_term_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."letters_of_intent"
    ADD CONSTRAINT "letters_of_intent_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."academic_terms"("id") ON DELETE CASCADE;


--
-- Name: media_uploads media_uploads_owner_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."media_uploads"
    ADD CONSTRAINT "media_uploads_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "public"."profiles"("user_id") ON DELETE CASCADE;


--
-- Name: notifications notifications_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE SET NULL;


--
-- Name: notifications notifications_recipient_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_recipient_user_id_fkey" FOREIGN KEY ("recipient_user_id") REFERENCES "public"."profiles"("user_id") ON DELETE CASCADE;


--
-- Name: profiles profiles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;


--
-- Name: schedule_conflicts schedule_conflicts_generation_log_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_conflicts"
    ADD CONSTRAINT "schedule_conflicts_generation_log_id_fkey" FOREIGN KEY ("generation_log_id") REFERENCES "public"."schedule_generation_logs"("id") ON DELETE SET NULL;


--
-- Name: schedule_conflicts schedule_conflicts_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_conflicts"
    ADD CONSTRAINT "schedule_conflicts_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE SET NULL;


--
-- Name: schedule_conflicts schedule_conflicts_resolved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_conflicts"
    ADD CONSTRAINT "schedule_conflicts_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "public"."profiles"("user_id") ON DELETE SET NULL;


--
-- Name: schedule_conflicts schedule_conflicts_schedule_entry_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_conflicts"
    ADD CONSTRAINT "schedule_conflicts_schedule_entry_id_fkey" FOREIGN KEY ("schedule_entry_id") REFERENCES "public"."schedule_entries"("id") ON DELETE CASCADE;


--
-- Name: schedule_conflicts schedule_conflicts_term_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_conflicts"
    ADD CONSTRAINT "schedule_conflicts_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."academic_terms"("id") ON DELETE CASCADE;


--
-- Name: schedule_entries schedule_entries_curriculum_version_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_entries"
    ADD CONSTRAINT "schedule_entries_curriculum_version_id_fkey" FOREIGN KEY ("curriculum_version_id") REFERENCES "public"."curriculum_versions"("id") ON DELETE SET NULL;


--
-- Name: schedule_entries schedule_entries_generation_log_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_entries"
    ADD CONSTRAINT "schedule_entries_generation_log_id_fkey" FOREIGN KEY ("generation_log_id") REFERENCES "public"."schedule_generation_logs"("id") ON DELETE SET NULL;


--
-- Name: schedule_entries schedule_entries_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_entries"
    ADD CONSTRAINT "schedule_entries_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE RESTRICT;


--
-- Name: schedule_entries schedule_entries_publication_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_entries"
    ADD CONSTRAINT "schedule_entries_publication_id_fkey" FOREIGN KEY ("publication_id") REFERENCES "public"."schedule_publications"("id") ON DELETE SET NULL;


--
-- Name: schedule_entries schedule_entries_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_entries"
    ADD CONSTRAINT "schedule_entries_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE CASCADE;


--
-- Name: schedule_entries schedule_entries_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_entries"
    ADD CONSTRAINT "schedule_entries_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE RESTRICT;


--
-- Name: schedule_entries schedule_entries_teacher_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_entries"
    ADD CONSTRAINT "schedule_entries_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "public"."teachers"("id") ON DELETE SET NULL;


--
-- Name: schedule_entries schedule_entries_term_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_entries"
    ADD CONSTRAINT "schedule_entries_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."academic_terms"("id") ON DELETE CASCADE;


--
-- Name: schedule_entries schedule_entries_venue_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_entries"
    ADD CONSTRAINT "schedule_entries_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE SET NULL;


--
-- Name: schedule_generation_logs schedule_generation_logs_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_generation_logs"
    ADD CONSTRAINT "schedule_generation_logs_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE SET NULL;


--
-- Name: schedule_generation_logs schedule_generation_logs_started_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_generation_logs"
    ADD CONSTRAINT "schedule_generation_logs_started_by_fkey" FOREIGN KEY ("started_by") REFERENCES "public"."profiles"("user_id") ON DELETE SET NULL;


--
-- Name: schedule_generation_logs schedule_generation_logs_term_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_generation_logs"
    ADD CONSTRAINT "schedule_generation_logs_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."academic_terms"("id") ON DELETE RESTRICT;


--
-- Name: schedule_publication_items schedule_publication_items_publication_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_publication_items"
    ADD CONSTRAINT "schedule_publication_items_publication_id_fkey" FOREIGN KEY ("publication_id") REFERENCES "public"."schedule_publications"("id") ON DELETE CASCADE;


--
-- Name: schedule_publication_items schedule_publication_items_schedule_entry_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_publication_items"
    ADD CONSTRAINT "schedule_publication_items_schedule_entry_id_fkey" FOREIGN KEY ("schedule_entry_id") REFERENCES "public"."schedule_entries"("id") ON DELETE CASCADE;


--
-- Name: schedule_publications schedule_publications_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_publications"
    ADD CONSTRAINT "schedule_publications_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE SET NULL;


--
-- Name: schedule_publications schedule_publications_published_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_publications"
    ADD CONSTRAINT "schedule_publications_published_by_fkey" FOREIGN KEY ("published_by") REFERENCES "public"."profiles"("user_id") ON DELETE SET NULL;


--
-- Name: schedule_publications schedule_publications_term_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."schedule_publications"
    ADD CONSTRAINT "schedule_publications_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."academic_terms"("id") ON DELETE CASCADE;


--
-- Name: sections sections_curriculum_version_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."sections"
    ADD CONSTRAINT "sections_curriculum_version_id_fkey" FOREIGN KEY ("curriculum_version_id") REFERENCES "public"."curriculum_versions"("id") ON DELETE RESTRICT;


--
-- Name: sections sections_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."sections"
    ADD CONSTRAINT "sections_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE RESTRICT;


--
-- Name: sections sections_term_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."sections"
    ADD CONSTRAINT "sections_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."academic_terms"("id") ON DELETE RESTRICT;


--
-- Name: standing_evaluations standing_evaluations_evaluated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."standing_evaluations"
    ADD CONSTRAINT "standing_evaluations_evaluated_by_fkey" FOREIGN KEY ("evaluated_by") REFERENCES "public"."profiles"("user_id") ON DELETE SET NULL;


--
-- Name: standing_evaluations standing_evaluations_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."standing_evaluations"
    ADD CONSTRAINT "standing_evaluations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;


--
-- Name: standing_evaluations standing_evaluations_term_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."standing_evaluations"
    ADD CONSTRAINT "standing_evaluations_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."academic_terms"("id") ON DELETE CASCADE;


--
-- Name: student_subject_completions student_subject_completions_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."student_subject_completions"
    ADD CONSTRAINT "student_subject_completions_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;


--
-- Name: student_subject_completions student_subject_completions_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."student_subject_completions"
    ADD CONSTRAINT "student_subject_completions_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE RESTRICT;


--
-- Name: students students_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE RESTRICT;


--
-- Name: students students_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE SET NULL;


--
-- Name: subject_prerequisites subject_prerequisites_prerequisite_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."subject_prerequisites"
    ADD CONSTRAINT "subject_prerequisites_prerequisite_subject_id_fkey" FOREIGN KEY ("prerequisite_subject_id") REFERENCES "public"."subjects"("id") ON DELETE CASCADE;


--
-- Name: subject_prerequisites subject_prerequisites_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."subject_prerequisites"
    ADD CONSTRAINT "subject_prerequisites_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE CASCADE;


--
-- Name: subjects subjects_curriculum_version_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."subjects"
    ADD CONSTRAINT "subjects_curriculum_version_id_fkey" FOREIGN KEY ("curriculum_version_id") REFERENCES "public"."curriculum_versions"("id") ON DELETE CASCADE;


--
-- Name: subjects subjects_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."subjects"
    ADD CONSTRAINT "subjects_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE RESTRICT;


--
-- Name: teacher_availability teacher_availability_teacher_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."teacher_availability"
    ADD CONSTRAINT "teacher_availability_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "public"."teachers"("id") ON DELETE CASCADE;


--
-- Name: teacher_availability teacher_availability_term_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."teacher_availability"
    ADD CONSTRAINT "teacher_availability_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."academic_terms"("id") ON DELETE CASCADE;


--
-- Name: teacher_subject_assignments teacher_subject_assignments_assigned_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."teacher_subject_assignments"
    ADD CONSTRAINT "teacher_subject_assignments_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "public"."profiles"("user_id") ON DELETE SET NULL;


--
-- Name: teacher_subject_assignments teacher_subject_assignments_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."teacher_subject_assignments"
    ADD CONSTRAINT "teacher_subject_assignments_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE SET NULL;


--
-- Name: teacher_subject_assignments teacher_subject_assignments_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."teacher_subject_assignments"
    ADD CONSTRAINT "teacher_subject_assignments_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE CASCADE;


--
-- Name: teacher_subject_assignments teacher_subject_assignments_teacher_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."teacher_subject_assignments"
    ADD CONSTRAINT "teacher_subject_assignments_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "public"."teachers"("id") ON DELETE CASCADE;


--
-- Name: teacher_subject_assignments teacher_subject_assignments_term_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."teacher_subject_assignments"
    ADD CONSTRAINT "teacher_subject_assignments_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."academic_terms"("id") ON DELETE CASCADE;


--
-- Name: teachers teachers_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."teachers"
    ADD CONSTRAINT "teachers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE SET NULL;


--
-- Name: venue_program_restrictions venue_program_restrictions_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."venue_program_restrictions"
    ADD CONSTRAINT "venue_program_restrictions_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE CASCADE;


--
-- Name: venue_program_restrictions venue_program_restrictions_venue_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY "public"."venue_program_restrictions"
    ADD CONSTRAINT "venue_program_restrictions_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE CASCADE;


--
-- Name: objects objects_bucketId_fkey; Type: FK CONSTRAINT; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE ONLY "storage"."objects"
    ADD CONSTRAINT "objects_bucketId_fkey" FOREIGN KEY ("bucket_id") REFERENCES "storage"."buckets"("id");


--
-- Name: s3_multipart_uploads s3_multipart_uploads_bucket_id_fkey; Type: FK CONSTRAINT; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE ONLY "storage"."s3_multipart_uploads"
    ADD CONSTRAINT "s3_multipart_uploads_bucket_id_fkey" FOREIGN KEY ("bucket_id") REFERENCES "storage"."buckets"("id");


--
-- Name: s3_multipart_uploads_parts s3_multipart_uploads_parts_bucket_id_fkey; Type: FK CONSTRAINT; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE ONLY "storage"."s3_multipart_uploads_parts"
    ADD CONSTRAINT "s3_multipart_uploads_parts_bucket_id_fkey" FOREIGN KEY ("bucket_id") REFERENCES "storage"."buckets"("id");


--
-- Name: s3_multipart_uploads_parts s3_multipart_uploads_parts_upload_id_fkey; Type: FK CONSTRAINT; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE ONLY "storage"."s3_multipart_uploads_parts"
    ADD CONSTRAINT "s3_multipart_uploads_parts_upload_id_fkey" FOREIGN KEY ("upload_id") REFERENCES "storage"."s3_multipart_uploads"("id") ON DELETE CASCADE;


--
-- Name: vector_indexes vector_indexes_bucket_id_fkey; Type: FK CONSTRAINT; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE ONLY "storage"."vector_indexes"
    ADD CONSTRAINT "vector_indexes_bucket_id_fkey" FOREIGN KEY ("bucket_id") REFERENCES "storage"."buckets_vectors"("id");


--
-- Name: audit_log_entries; Type: ROW SECURITY; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE "auth"."audit_log_entries" ENABLE ROW LEVEL SECURITY;

--
-- Name: flow_state; Type: ROW SECURITY; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE "auth"."flow_state" ENABLE ROW LEVEL SECURITY;

--
-- Name: identities; Type: ROW SECURITY; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE "auth"."identities" ENABLE ROW LEVEL SECURITY;

--
-- Name: instances; Type: ROW SECURITY; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE "auth"."instances" ENABLE ROW LEVEL SECURITY;

--
-- Name: mfa_amr_claims; Type: ROW SECURITY; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE "auth"."mfa_amr_claims" ENABLE ROW LEVEL SECURITY;

--
-- Name: mfa_challenges; Type: ROW SECURITY; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE "auth"."mfa_challenges" ENABLE ROW LEVEL SECURITY;

--
-- Name: mfa_factors; Type: ROW SECURITY; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE "auth"."mfa_factors" ENABLE ROW LEVEL SECURITY;

--
-- Name: one_time_tokens; Type: ROW SECURITY; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE "auth"."one_time_tokens" ENABLE ROW LEVEL SECURITY;

--
-- Name: refresh_tokens; Type: ROW SECURITY; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE "auth"."refresh_tokens" ENABLE ROW LEVEL SECURITY;

--
-- Name: saml_providers; Type: ROW SECURITY; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE "auth"."saml_providers" ENABLE ROW LEVEL SECURITY;

--
-- Name: saml_relay_states; Type: ROW SECURITY; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE "auth"."saml_relay_states" ENABLE ROW LEVEL SECURITY;

--
-- Name: schema_migrations; Type: ROW SECURITY; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE "auth"."schema_migrations" ENABLE ROW LEVEL SECURITY;

--
-- Name: sessions; Type: ROW SECURITY; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE "auth"."sessions" ENABLE ROW LEVEL SECURITY;

--
-- Name: sso_domains; Type: ROW SECURITY; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE "auth"."sso_domains" ENABLE ROW LEVEL SECURITY;

--
-- Name: sso_providers; Type: ROW SECURITY; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE "auth"."sso_providers" ENABLE ROW LEVEL SECURITY;

--
-- Name: users; Type: ROW SECURITY; Schema: auth; Owner: supabase_auth_admin
--

ALTER TABLE "auth"."users" ENABLE ROW LEVEL SECURITY;

--
-- Name: academic_honors; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."academic_honors" ENABLE ROW LEVEL SECURITY;

--
-- Name: academic_honors academic_honors_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "academic_honors_select_policy" ON "public"."academic_honors" FOR SELECT TO "authenticated" USING (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND (EXISTS ( SELECT 1
   FROM "public"."students" "s"
  WHERE (("s"."id" = "academic_honors"."student_id") AND ("s"."program_id" = "public"."current_program_id"()))))) OR (EXISTS ( SELECT 1
   FROM "public"."students" "s"
  WHERE (("s"."id" = "academic_honors"."student_id") AND ("s"."user_id" = "auth"."uid"()))))));


--
-- Name: academic_honors academic_honors_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "academic_honors_write_policy" ON "public"."academic_honors" TO "authenticated" USING (("public"."is_super_admin"() OR "public"."is_program_coordinator"())) WITH CHECK (("public"."is_super_admin"() OR "public"."is_program_coordinator"()));


--
-- Name: academic_terms; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."academic_terms" ENABLE ROW LEVEL SECURITY;

--
-- Name: academic_terms academic_terms_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "academic_terms_select_policy" ON "public"."academic_terms" FOR SELECT TO "authenticated" USING (true);


--
-- Name: academic_terms academic_terms_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "academic_terms_write_policy" ON "public"."academic_terms" TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());


--
-- Name: admin_profile; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."admin_profile" ENABLE ROW LEVEL SECURITY;

--
-- Name: admin_profile admin_profile_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "admin_profile_select_policy" ON "public"."admin_profile" FOR SELECT TO "authenticated" USING ((("user_id" = "auth"."uid"()) OR "public"."is_super_admin"()));


--
-- Name: admin_profile admin_profile_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "admin_profile_write_policy" ON "public"."admin_profile" TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());


--
-- Name: approval_audit_logs; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."approval_audit_logs" ENABLE ROW LEVEL SECURITY;

--
-- Name: approval_audit_logs approval_audit_logs_insert_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "approval_audit_logs_insert_policy" ON "public"."approval_audit_logs" FOR INSERT TO "authenticated" WITH CHECK (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND ("program_id" = "public"."current_program_id"()))));


--
-- Name: approval_audit_logs approval_audit_logs_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "approval_audit_logs_select_policy" ON "public"."approval_audit_logs" FOR SELECT TO "authenticated" USING (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND ("program_id" = "public"."current_program_id"()))));


--
-- Name: class_offerings; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."class_offerings" ENABLE ROW LEVEL SECURITY;

--
-- Name: class_offerings class_offerings_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "class_offerings_select_policy" ON "public"."class_offerings" FOR SELECT TO "authenticated" USING (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND ("program_id" = "public"."current_program_id"())) OR (("public"."current_app_role"() = 'teacher'::"public"."app_role") AND ("teacher_id" = "public"."current_teacher_id"())) OR (("public"."current_app_role"() = 'student'::"public"."app_role") AND "public"."student_enrolled_in_class_offering"("id", "public"."current_student_id"()))));


--
-- Name: class_offerings class_offerings_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "class_offerings_write_policy" ON "public"."class_offerings" TO "authenticated" USING ("public"."can_manage_program"("program_id")) WITH CHECK ("public"."can_manage_program"("program_id"));


--
-- Name: curriculum_versions; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."curriculum_versions" ENABLE ROW LEVEL SECURITY;

--
-- Name: curriculum_versions curriculum_versions_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "curriculum_versions_select_policy" ON "public"."curriculum_versions" FOR SELECT TO "authenticated" USING (true);


--
-- Name: curriculum_versions curriculum_versions_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "curriculum_versions_write_policy" ON "public"."curriculum_versions" TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());


--
-- Name: enrollments; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."enrollments" ENABLE ROW LEVEL SECURITY;

--
-- Name: enrollments enrollments_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "enrollments_select_policy" ON "public"."enrollments" FOR SELECT TO "authenticated" USING (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND ("program_id" = "public"."current_program_id"())) OR ("student_id" = "public"."current_student_id"()) OR (EXISTS ( SELECT 1
   FROM "public"."class_offerings" "co"
  WHERE (("co"."term_id" = "enrollments"."term_id") AND ("co"."section_id" = "enrollments"."section_id") AND ("co"."subject_id" = "enrollments"."subject_id") AND ("co"."teacher_id" = "public"."current_teacher_id"()))))));


--
-- Name: enrollments enrollments_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "enrollments_write_policy" ON "public"."enrollments" TO "authenticated" USING ("public"."can_manage_program"("program_id")) WITH CHECK ("public"."can_manage_program"("program_id"));


--
-- Name: grade_attendance_entries; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."grade_attendance_entries" ENABLE ROW LEVEL SECURITY;

--
-- Name: grade_attendance_entries grade_attendance_entries_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "grade_attendance_entries_select_policy" ON "public"."grade_attendance_entries" FOR SELECT TO "authenticated" USING ("public"."can_manage_class_offering"("class_offering_id"));


--
-- Name: grade_attendance_entries grade_attendance_entries_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "grade_attendance_entries_write_policy" ON "public"."grade_attendance_entries" TO "authenticated" USING ("public"."can_manage_class_offering"("class_offering_id")) WITH CHECK ("public"."can_manage_class_offering"("class_offering_id"));


--
-- Name: grade_audit_logs; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."grade_audit_logs" ENABLE ROW LEVEL SECURITY;

--
-- Name: grade_audit_logs grade_audit_logs_insert_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "grade_audit_logs_insert_policy" ON "public"."grade_audit_logs" FOR INSERT TO "authenticated" WITH CHECK ((("actor_id" = "auth"."uid"()) AND ("public"."is_super_admin"() OR "public"."is_program_coordinator"() OR ("public"."current_app_role"() = 'teacher'::"public"."app_role"))));


--
-- Name: grade_audit_logs grade_audit_logs_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "grade_audit_logs_select_policy" ON "public"."grade_audit_logs" FOR SELECT TO "authenticated" USING (("public"."is_super_admin"() OR (EXISTS ( SELECT 1
   FROM "public"."class_offerings" "co"
  WHERE (("co"."id" = "grade_audit_logs"."class_offering_id") AND (("public"."is_program_coordinator"() AND ("co"."program_id" = "public"."current_program_id"())) OR (("public"."current_app_role"() = 'teacher'::"public"."app_role") AND ("co"."teacher_id" = "public"."current_teacher_id"()))))))));


--
-- Name: grade_components; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."grade_components" ENABLE ROW LEVEL SECURITY;

--
-- Name: grade_components grade_components_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "grade_components_select_policy" ON "public"."grade_components" FOR SELECT TO "authenticated" USING (("public"."can_manage_class_offering"("class_offering_id") OR (("public"."current_app_role"() = 'student'::"public"."app_role") AND ("student_id" = "public"."current_student_id"()) AND ("status" = 'posted'::"public"."grade_status") AND "public"."student_enrolled_in_class_offering"("class_offering_id", "student_id"))));


--
-- Name: grade_components grade_components_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "grade_components_write_policy" ON "public"."grade_components" TO "authenticated" USING ("public"."can_manage_class_offering"("class_offering_id")) WITH CHECK ("public"."can_manage_class_offering"("class_offering_id"));


--
-- Name: grade_sheet_settings; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."grade_sheet_settings" ENABLE ROW LEVEL SECURITY;

--
-- Name: grade_sheet_settings grade_sheet_settings_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "grade_sheet_settings_select_policy" ON "public"."grade_sheet_settings" FOR SELECT TO "authenticated" USING ("public"."can_manage_class_offering"("class_offering_id"));


--
-- Name: grade_sheet_settings grade_sheet_settings_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "grade_sheet_settings_write_policy" ON "public"."grade_sheet_settings" TO "authenticated" USING ("public"."can_manage_class_offering"("class_offering_id")) WITH CHECK ("public"."can_manage_class_offering"("class_offering_id"));


--
-- Name: grades; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."grades" ENABLE ROW LEVEL SECURITY;

--
-- Name: grades grades_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "grades_select_policy" ON "public"."grades" FOR SELECT TO "authenticated" USING (("public"."can_manage_class_offering"("class_offering_id") OR (("public"."current_app_role"() = 'student'::"public"."app_role") AND ("student_id" = "public"."current_student_id"()) AND ("status" = 'posted'::"public"."grade_status") AND "public"."student_enrolled_in_class_offering"("class_offering_id", "student_id"))));


--
-- Name: grades grades_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "grades_write_policy" ON "public"."grades" TO "authenticated" USING ("public"."can_manage_class_offering"("class_offering_id")) WITH CHECK ("public"."can_manage_class_offering"("class_offering_id"));


--
-- Name: irregular_plan_items; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."irregular_plan_items" ENABLE ROW LEVEL SECURITY;

--
-- Name: irregular_plan_items irregular_plan_items_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "irregular_plan_items_select_policy" ON "public"."irregular_plan_items" FOR SELECT TO "authenticated" USING (("public"."is_super_admin"() OR (EXISTS ( SELECT 1
   FROM "public"."irregular_plans" "p"
  WHERE (("p"."id" = "irregular_plan_items"."plan_id") AND (("public"."is_program_coordinator"() AND ("p"."program_id" = "public"."current_program_id"())) OR ("p"."student_id" = "public"."current_student_id"())))))));


--
-- Name: irregular_plan_items irregular_plan_items_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "irregular_plan_items_write_policy" ON "public"."irregular_plan_items" TO "authenticated" USING (("public"."is_super_admin"() OR (EXISTS ( SELECT 1
   FROM "public"."irregular_plans" "p"
  WHERE (("p"."id" = "irregular_plan_items"."plan_id") AND (("public"."is_program_coordinator"() AND ("p"."program_id" = "public"."current_program_id"())) OR (("p"."student_id" = "public"."current_student_id"()) AND ("p"."status" = ANY (ARRAY['draft'::"public"."irregular_plan_status", 'correction_requested'::"public"."irregular_plan_status", 'pending_review'::"public"."irregular_plan_status"]))))))))) WITH CHECK (("public"."is_super_admin"() OR (EXISTS ( SELECT 1
   FROM "public"."irregular_plans" "p"
  WHERE (("p"."id" = "irregular_plan_items"."plan_id") AND (("public"."is_program_coordinator"() AND ("p"."program_id" = "public"."current_program_id"())) OR (("p"."student_id" = "public"."current_student_id"()) AND ("p"."status" = ANY (ARRAY['draft'::"public"."irregular_plan_status", 'correction_requested'::"public"."irregular_plan_status", 'pending_review'::"public"."irregular_plan_status"])))))))));


--
-- Name: irregular_plans; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."irregular_plans" ENABLE ROW LEVEL SECURITY;

--
-- Name: irregular_plans irregular_plans_insert_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "irregular_plans_insert_policy" ON "public"."irregular_plans" FOR INSERT TO "authenticated" WITH CHECK (("student_id" = "public"."current_student_id"()));


--
-- Name: irregular_plans irregular_plans_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "irregular_plans_select_policy" ON "public"."irregular_plans" FOR SELECT TO "authenticated" USING (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND ("program_id" = "public"."current_program_id"())) OR ("student_id" = "public"."current_student_id"())));


--
-- Name: irregular_plans irregular_plans_update_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "irregular_plans_update_policy" ON "public"."irregular_plans" FOR UPDATE TO "authenticated" USING (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND ("program_id" = "public"."current_program_id"())) OR (("student_id" = "public"."current_student_id"()) AND ("status" = ANY (ARRAY['draft'::"public"."irregular_plan_status", 'correction_requested'::"public"."irregular_plan_status", 'pending_review'::"public"."irregular_plan_status", 'cancelled'::"public"."irregular_plan_status"]))))) WITH CHECK (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND ("program_id" = "public"."current_program_id"())) OR (("student_id" = "public"."current_student_id"()) AND ("status" = ANY (ARRAY['draft'::"public"."irregular_plan_status", 'correction_requested'::"public"."irregular_plan_status", 'pending_review'::"public"."irregular_plan_status", 'cancelled'::"public"."irregular_plan_status"])))));


--
-- Name: letters_of_intent; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."letters_of_intent" ENABLE ROW LEVEL SECURITY;

--
-- Name: letters_of_intent loi_delete_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "loi_delete_policy" ON "public"."letters_of_intent" FOR DELETE TO "authenticated" USING ("public"."is_super_admin"());


--
-- Name: letters_of_intent loi_insert_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "loi_insert_policy" ON "public"."letters_of_intent" FOR INSERT TO "authenticated" WITH CHECK (("student_id" = "public"."current_student_id"()));


--
-- Name: letters_of_intent loi_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "loi_select_policy" ON "public"."letters_of_intent" FOR SELECT TO "authenticated" USING (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND ("program_id" = "public"."current_program_id"())) OR ("student_id" = "public"."current_student_id"())));


--
-- Name: letters_of_intent loi_update_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "loi_update_policy" ON "public"."letters_of_intent" FOR UPDATE TO "authenticated" USING (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND ("program_id" = "public"."current_program_id"())))) WITH CHECK (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND ("program_id" = "public"."current_program_id"()))));


--
-- Name: media_uploads; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."media_uploads" ENABLE ROW LEVEL SECURITY;

--
-- Name: media_uploads media_uploads_delete_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "media_uploads_delete_policy" ON "public"."media_uploads" FOR DELETE TO "authenticated" USING ((("owner_user_id" = "auth"."uid"()) OR "public"."is_super_admin"()));


--
-- Name: media_uploads media_uploads_insert_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "media_uploads_insert_policy" ON "public"."media_uploads" FOR INSERT TO "authenticated" WITH CHECK ((("owner_user_id" = "auth"."uid"()) OR "public"."is_super_admin"()));


--
-- Name: media_uploads media_uploads_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "media_uploads_select_policy" ON "public"."media_uploads" FOR SELECT TO "authenticated" USING ((("owner_user_id" = "auth"."uid"()) OR "public"."is_super_admin"() OR "public"."is_program_coordinator"()));


--
-- Name: media_uploads media_uploads_update_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "media_uploads_update_policy" ON "public"."media_uploads" FOR UPDATE TO "authenticated" USING ((("owner_user_id" = "auth"."uid"()) OR "public"."is_super_admin"())) WITH CHECK ((("owner_user_id" = "auth"."uid"()) OR "public"."is_super_admin"()));


--
-- Name: notifications; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."notifications" ENABLE ROW LEVEL SECURITY;

--
-- Name: notifications notifications_insert_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "notifications_insert_policy" ON "public"."notifications" FOR INSERT TO "authenticated" WITH CHECK (("public"."is_super_admin"() OR "public"."is_program_coordinator"() OR ("public"."current_app_role"() = 'teacher'::"public"."app_role")));


--
-- Name: notifications notifications_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "notifications_select_policy" ON "public"."notifications" FOR SELECT TO "authenticated" USING ((("recipient_user_id" = "auth"."uid"()) OR "public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND (("program_id" IS NULL) OR ("program_id" = "public"."current_program_id"())))));


--
-- Name: notifications notifications_update_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "notifications_update_policy" ON "public"."notifications" FOR UPDATE TO "authenticated" USING ((("recipient_user_id" = "auth"."uid"()) OR "public"."is_super_admin"())) WITH CHECK ((("recipient_user_id" = "auth"."uid"()) OR "public"."is_super_admin"()));


--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles profiles_insert_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "profiles_insert_policy" ON "public"."profiles" FOR INSERT TO "authenticated" WITH CHECK ((("user_id" = "auth"."uid"()) OR "public"."is_super_admin"()));


--
-- Name: profiles profiles_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "profiles_select_policy" ON "public"."profiles" FOR SELECT TO "authenticated" USING ((("user_id" = "auth"."uid"()) OR "public"."is_super_admin"()));


--
-- Name: profiles profiles_update_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "profiles_update_policy" ON "public"."profiles" FOR UPDATE TO "authenticated" USING ((("user_id" = "auth"."uid"()) OR "public"."is_super_admin"())) WITH CHECK ((("user_id" = "auth"."uid"()) OR "public"."is_super_admin"()));


--
-- Name: programs; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."programs" ENABLE ROW LEVEL SECURITY;

--
-- Name: programs programs_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "programs_select_policy" ON "public"."programs" FOR SELECT TO "authenticated" USING (true);


--
-- Name: programs programs_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "programs_write_policy" ON "public"."programs" TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());


--
-- Name: schedule_conflicts; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."schedule_conflicts" ENABLE ROW LEVEL SECURITY;

--
-- Name: schedule_conflicts schedule_conflicts_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "schedule_conflicts_select_policy" ON "public"."schedule_conflicts" FOR SELECT TO "authenticated" USING (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND (("program_id" IS NULL) OR ("program_id" = "public"."current_program_id"())))));


--
-- Name: schedule_conflicts schedule_conflicts_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "schedule_conflicts_write_policy" ON "public"."schedule_conflicts" TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());


--
-- Name: schedule_entries; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."schedule_entries" ENABLE ROW LEVEL SECURITY;

--
-- Name: schedule_entries schedule_entries_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "schedule_entries_select_policy" ON "public"."schedule_entries" FOR SELECT TO "authenticated" USING (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND ("program_id" = "public"."current_program_id"())) OR (("public"."current_app_role"() = 'teacher'::"public"."app_role") AND (("teacher_id" = "public"."current_teacher_id"()) OR ("schedule_status" = 'published'::"public"."schedule_status"))) OR (("public"."current_app_role"() = 'student'::"public"."app_role") AND ("schedule_status" = 'published'::"public"."schedule_status"))));


--
-- Name: schedule_entries schedule_entries_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "schedule_entries_write_policy" ON "public"."schedule_entries" TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());


--
-- Name: schedule_generation_logs; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."schedule_generation_logs" ENABLE ROW LEVEL SECURITY;

--
-- Name: schedule_generation_logs schedule_generation_logs_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "schedule_generation_logs_select_policy" ON "public"."schedule_generation_logs" FOR SELECT TO "authenticated" USING (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND (("program_id" IS NULL) OR ("program_id" = "public"."current_program_id"()))) OR ("public"."current_app_role"() = 'teacher'::"public"."app_role")));


--
-- Name: schedule_generation_logs schedule_generation_logs_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "schedule_generation_logs_write_policy" ON "public"."schedule_generation_logs" TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());


--
-- Name: schedule_publication_items; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."schedule_publication_items" ENABLE ROW LEVEL SECURITY;

--
-- Name: schedule_publication_items schedule_publication_items_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "schedule_publication_items_select_policy" ON "public"."schedule_publication_items" FOR SELECT TO "authenticated" USING (true);


--
-- Name: schedule_publication_items schedule_publication_items_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "schedule_publication_items_write_policy" ON "public"."schedule_publication_items" TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());


--
-- Name: schedule_publications; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."schedule_publications" ENABLE ROW LEVEL SECURITY;

--
-- Name: schedule_publications schedule_publications_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "schedule_publications_select_policy" ON "public"."schedule_publications" FOR SELECT TO "authenticated" USING (true);


--
-- Name: schedule_publications schedule_publications_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "schedule_publications_write_policy" ON "public"."schedule_publications" TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());


--
-- Name: sections; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."sections" ENABLE ROW LEVEL SECURITY;

--
-- Name: sections sections_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "sections_select_policy" ON "public"."sections" FOR SELECT TO "authenticated" USING (true);


--
-- Name: sections sections_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "sections_write_policy" ON "public"."sections" TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());


--
-- Name: standing_evaluations; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."standing_evaluations" ENABLE ROW LEVEL SECURITY;

--
-- Name: standing_evaluations standing_evaluations_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "standing_evaluations_select_policy" ON "public"."standing_evaluations" FOR SELECT TO "authenticated" USING (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND (EXISTS ( SELECT 1
   FROM "public"."students" "s"
  WHERE (("s"."id" = "standing_evaluations"."student_id") AND ("s"."program_id" = "public"."current_program_id"()))))) OR (EXISTS ( SELECT 1
   FROM "public"."students" "s"
  WHERE (("s"."id" = "standing_evaluations"."student_id") AND ("s"."user_id" = "auth"."uid"()))))));


--
-- Name: standing_evaluations standing_evaluations_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "standing_evaluations_write_policy" ON "public"."standing_evaluations" TO "authenticated" USING (("public"."is_super_admin"() OR "public"."is_program_coordinator"())) WITH CHECK (("public"."is_super_admin"() OR "public"."is_program_coordinator"()));


--
-- Name: student_subject_completions; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."student_subject_completions" ENABLE ROW LEVEL SECURITY;

--
-- Name: student_subject_completions student_subject_completions_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "student_subject_completions_select_policy" ON "public"."student_subject_completions" FOR SELECT TO "authenticated" USING (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND (EXISTS ( SELECT 1
   FROM "public"."students" "s"
  WHERE (("s"."id" = "student_subject_completions"."student_id") AND ("s"."program_id" = "public"."current_program_id"()))))) OR (EXISTS ( SELECT 1
   FROM "public"."students" "s"
  WHERE (("s"."id" = "student_subject_completions"."student_id") AND ("s"."user_id" = "auth"."uid"()))))));


--
-- Name: student_subject_completions student_subject_completions_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "student_subject_completions_write_policy" ON "public"."student_subject_completions" TO "authenticated" USING (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND (EXISTS ( SELECT 1
   FROM "public"."students" "s"
  WHERE (("s"."id" = "student_subject_completions"."student_id") AND ("s"."program_id" = "public"."current_program_id"()))))) OR (EXISTS ( SELECT 1
   FROM "public"."students" "s"
  WHERE (("s"."id" = "student_subject_completions"."student_id") AND ("s"."user_id" = "auth"."uid"())))))) WITH CHECK (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND (EXISTS ( SELECT 1
   FROM "public"."students" "s"
  WHERE (("s"."id" = "student_subject_completions"."student_id") AND ("s"."program_id" = "public"."current_program_id"()))))) OR (EXISTS ( SELECT 1
   FROM "public"."students" "s"
  WHERE (("s"."id" = "student_subject_completions"."student_id") AND ("s"."user_id" = "auth"."uid"()))))));


--
-- Name: students; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."students" ENABLE ROW LEVEL SECURITY;

--
-- Name: students students_delete_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "students_delete_policy" ON "public"."students" FOR DELETE TO "authenticated" USING ("public"."is_super_admin"());


--
-- Name: students students_insert_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "students_insert_policy" ON "public"."students" FOR INSERT TO "authenticated" WITH CHECK ((("user_id" = "auth"."uid"()) OR "public"."is_super_admin"() OR "public"."is_program_coordinator"()));


--
-- Name: students students_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "students_select_policy" ON "public"."students" FOR SELECT TO "authenticated" USING (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND ("program_id" = "public"."current_program_id"())) OR ("user_id" = "auth"."uid"())));


--
-- Name: students students_update_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "students_update_policy" ON "public"."students" FOR UPDATE TO "authenticated" USING (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND ("program_id" = "public"."current_program_id"())) OR ("user_id" = "auth"."uid"()))) WITH CHECK (("public"."is_super_admin"() OR ("public"."is_program_coordinator"() AND ("program_id" = "public"."current_program_id"())) OR ("user_id" = "auth"."uid"())));


--
-- Name: subject_prerequisites; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."subject_prerequisites" ENABLE ROW LEVEL SECURITY;

--
-- Name: subject_prerequisites subject_prerequisites_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "subject_prerequisites_select_policy" ON "public"."subject_prerequisites" FOR SELECT TO "authenticated" USING (true);


--
-- Name: subject_prerequisites subject_prerequisites_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "subject_prerequisites_write_policy" ON "public"."subject_prerequisites" TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());


--
-- Name: subjects; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."subjects" ENABLE ROW LEVEL SECURITY;

--
-- Name: subjects subjects_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "subjects_select_policy" ON "public"."subjects" FOR SELECT TO "authenticated" USING (true);


--
-- Name: subjects subjects_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "subjects_write_policy" ON "public"."subjects" TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());


--
-- Name: teacher_availability; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."teacher_availability" ENABLE ROW LEVEL SECURITY;

--
-- Name: teacher_availability teacher_availability_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "teacher_availability_select_policy" ON "public"."teacher_availability" FOR SELECT TO "authenticated" USING (true);


--
-- Name: teacher_availability teacher_availability_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "teacher_availability_write_policy" ON "public"."teacher_availability" TO "authenticated" USING (("public"."is_super_admin"() OR ("teacher_id" = "public"."current_teacher_id"()))) WITH CHECK (("public"."is_super_admin"() OR ("teacher_id" = "public"."current_teacher_id"())));


--
-- Name: teacher_subject_assignments; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."teacher_subject_assignments" ENABLE ROW LEVEL SECURITY;

--
-- Name: teacher_subject_assignments teacher_subject_assignments_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "teacher_subject_assignments_select_policy" ON "public"."teacher_subject_assignments" FOR SELECT TO "authenticated" USING (true);


--
-- Name: teacher_subject_assignments teacher_subject_assignments_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "teacher_subject_assignments_write_policy" ON "public"."teacher_subject_assignments" TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());


--
-- Name: teachers; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."teachers" ENABLE ROW LEVEL SECURITY;

--
-- Name: teachers teachers_delete_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "teachers_delete_policy" ON "public"."teachers" FOR DELETE TO "authenticated" USING ("public"."is_super_admin"());


--
-- Name: teachers teachers_insert_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "teachers_insert_policy" ON "public"."teachers" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_super_admin"());


--
-- Name: teachers teachers_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "teachers_select_policy" ON "public"."teachers" FOR SELECT TO "authenticated" USING (true);


--
-- Name: teachers teachers_update_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "teachers_update_policy" ON "public"."teachers" FOR UPDATE TO "authenticated" USING (("public"."is_super_admin"() OR ("user_id" = "auth"."uid"()))) WITH CHECK (("public"."is_super_admin"() OR ("user_id" = "auth"."uid"())));


--
-- Name: venue_program_restrictions; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."venue_program_restrictions" ENABLE ROW LEVEL SECURITY;

--
-- Name: venue_program_restrictions venue_program_restrictions_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "venue_program_restrictions_select_policy" ON "public"."venue_program_restrictions" FOR SELECT TO "authenticated" USING (true);


--
-- Name: venue_program_restrictions venue_program_restrictions_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "venue_program_restrictions_write_policy" ON "public"."venue_program_restrictions" TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());


--
-- Name: venues; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE "public"."venues" ENABLE ROW LEVEL SECURITY;

--
-- Name: venues venues_select_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "venues_select_policy" ON "public"."venues" FOR SELECT TO "authenticated" USING (true);


--
-- Name: venues venues_write_policy; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "venues_write_policy" ON "public"."venues" TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());


--
-- Name: objects admin_avatar_delete_own; Type: POLICY; Schema: storage; Owner: supabase_storage_admin
--

CREATE POLICY "admin_avatar_delete_own" ON "storage"."objects" FOR DELETE TO "authenticated" USING ((("bucket_id" = 'admin-avatars'::"text") AND ((("storage"."foldername"("name"))[1] = ("auth"."uid"())::"text") OR "public"."is_super_admin"())));


--
-- Name: objects admin_avatar_insert_own; Type: POLICY; Schema: storage; Owner: supabase_storage_admin
--

CREATE POLICY "admin_avatar_insert_own" ON "storage"."objects" FOR INSERT TO "authenticated" WITH CHECK ((("bucket_id" = 'admin-avatars'::"text") AND (("storage"."foldername"("name"))[1] = ("auth"."uid"())::"text") AND ("public"."current_app_role"() = ANY (ARRAY['super_admin'::"public"."app_role", 'program_coordinator_admin'::"public"."app_role"]))));


--
-- Name: objects admin_avatar_update_own; Type: POLICY; Schema: storage; Owner: supabase_storage_admin
--

CREATE POLICY "admin_avatar_update_own" ON "storage"."objects" FOR UPDATE TO "authenticated" USING ((("bucket_id" = 'admin-avatars'::"text") AND (("storage"."foldername"("name"))[1] = ("auth"."uid"())::"text"))) WITH CHECK ((("bucket_id" = 'admin-avatars'::"text") AND (("storage"."foldername"("name"))[1] = ("auth"."uid"())::"text")));


--
-- Name: objects avatars_public_read; Type: POLICY; Schema: storage; Owner: supabase_storage_admin
--

CREATE POLICY "avatars_public_read" ON "storage"."objects" FOR SELECT USING (("bucket_id" = ANY (ARRAY['admin-avatars'::"text", 'teacher-avatars'::"text", 'student-avatars'::"text"])));


--
-- Name: buckets; Type: ROW SECURITY; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE "storage"."buckets" ENABLE ROW LEVEL SECURITY;

--
-- Name: buckets_analytics; Type: ROW SECURITY; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE "storage"."buckets_analytics" ENABLE ROW LEVEL SECURITY;

--
-- Name: buckets_vectors; Type: ROW SECURITY; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE "storage"."buckets_vectors" ENABLE ROW LEVEL SECURITY;

--
-- Name: objects grade_evidences_delete_policy; Type: POLICY; Schema: storage; Owner: supabase_storage_admin
--

CREATE POLICY "grade_evidences_delete_policy" ON "storage"."objects" FOR DELETE TO "authenticated" USING ((("bucket_id" = 'grade-evidences'::"text") AND ((("storage"."foldername"("name"))[1] = ("auth"."uid"())::"text") OR "public"."is_super_admin"())));


--
-- Name: objects grade_evidences_insert_policy; Type: POLICY; Schema: storage; Owner: supabase_storage_admin
--

CREATE POLICY "grade_evidences_insert_policy" ON "storage"."objects" FOR INSERT TO "authenticated" WITH CHECK ((("bucket_id" = 'grade-evidences'::"text") AND (("storage"."foldername"("name"))[1] = ("auth"."uid"())::"text")));


--
-- Name: objects grade_evidences_select_policy; Type: POLICY; Schema: storage; Owner: supabase_storage_admin
--

CREATE POLICY "grade_evidences_select_policy" ON "storage"."objects" FOR SELECT TO "authenticated" USING ((("bucket_id" = 'grade-evidences'::"text") AND ((("storage"."foldername"("name"))[1] = ("auth"."uid"())::"text") OR ("public"."current_app_role"() = 'teacher'::"public"."app_role") OR "public"."is_program_coordinator"() OR "public"."is_super_admin"())));


--
-- Name: objects grade_evidences_update_policy; Type: POLICY; Schema: storage; Owner: supabase_storage_admin
--

CREATE POLICY "grade_evidences_update_policy" ON "storage"."objects" FOR UPDATE TO "authenticated" USING ((("bucket_id" = 'grade-evidences'::"text") AND ((("storage"."foldername"("name"))[1] = ("auth"."uid"())::"text") OR "public"."is_super_admin"()))) WITH CHECK ((("bucket_id" = 'grade-evidences'::"text") AND ((("storage"."foldername"("name"))[1] = ("auth"."uid"())::"text") OR "public"."is_super_admin"())));


--
-- Name: migrations; Type: ROW SECURITY; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE "storage"."migrations" ENABLE ROW LEVEL SECURITY;

--
-- Name: objects; Type: ROW SECURITY; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE "storage"."objects" ENABLE ROW LEVEL SECURITY;

--
-- Name: s3_multipart_uploads; Type: ROW SECURITY; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE "storage"."s3_multipart_uploads" ENABLE ROW LEVEL SECURITY;

--
-- Name: s3_multipart_uploads_parts; Type: ROW SECURITY; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE "storage"."s3_multipart_uploads_parts" ENABLE ROW LEVEL SECURITY;

--
-- Name: objects student_avatar_delete_own; Type: POLICY; Schema: storage; Owner: supabase_storage_admin
--

CREATE POLICY "student_avatar_delete_own" ON "storage"."objects" FOR DELETE TO "authenticated" USING ((("bucket_id" = 'student-avatars'::"text") AND ((("storage"."foldername"("name"))[1] = ("auth"."uid"())::"text") OR "public"."is_super_admin"())));


--
-- Name: objects student_avatar_insert_own; Type: POLICY; Schema: storage; Owner: supabase_storage_admin
--

CREATE POLICY "student_avatar_insert_own" ON "storage"."objects" FOR INSERT TO "authenticated" WITH CHECK ((("bucket_id" = 'student-avatars'::"text") AND (("storage"."foldername"("name"))[1] = ("auth"."uid"())::"text") AND ("public"."current_app_role"() = 'student'::"public"."app_role")));


--
-- Name: objects student_avatar_update_own; Type: POLICY; Schema: storage; Owner: supabase_storage_admin
--

CREATE POLICY "student_avatar_update_own" ON "storage"."objects" FOR UPDATE TO "authenticated" USING ((("bucket_id" = 'student-avatars'::"text") AND ((("storage"."foldername"("name"))[1] = ("auth"."uid"())::"text") OR "public"."is_super_admin"()))) WITH CHECK ((("bucket_id" = 'student-avatars'::"text") AND ((("storage"."foldername"("name"))[1] = ("auth"."uid"())::"text") OR "public"."is_super_admin"())));


--
-- Name: objects super_admin_storage_all_policy; Type: POLICY; Schema: storage; Owner: supabase_storage_admin
--

CREATE POLICY "super_admin_storage_all_policy" ON "storage"."objects" TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());


--
-- Name: objects teacher_avatar_delete_own; Type: POLICY; Schema: storage; Owner: supabase_storage_admin
--

CREATE POLICY "teacher_avatar_delete_own" ON "storage"."objects" FOR DELETE TO "authenticated" USING ((("bucket_id" = 'teacher-avatars'::"text") AND ((("storage"."foldername"("name"))[1] = ("auth"."uid"())::"text") OR "public"."is_super_admin"())));


--
-- Name: objects teacher_avatar_insert_own; Type: POLICY; Schema: storage; Owner: supabase_storage_admin
--

CREATE POLICY "teacher_avatar_insert_own" ON "storage"."objects" FOR INSERT TO "authenticated" WITH CHECK ((("bucket_id" = 'teacher-avatars'::"text") AND (("storage"."foldername"("name"))[1] = ("auth"."uid"())::"text") AND ("public"."current_app_role"() = 'teacher'::"public"."app_role")));


--
-- Name: objects teacher_avatar_update_own; Type: POLICY; Schema: storage; Owner: supabase_storage_admin
--

CREATE POLICY "teacher_avatar_update_own" ON "storage"."objects" FOR UPDATE TO "authenticated" USING ((("bucket_id" = 'teacher-avatars'::"text") AND ((("storage"."foldername"("name"))[1] = ("auth"."uid"())::"text") OR "public"."is_super_admin"()))) WITH CHECK ((("bucket_id" = 'teacher-avatars'::"text") AND ((("storage"."foldername"("name"))[1] = ("auth"."uid"())::"text") OR "public"."is_super_admin"())));


--
-- Name: vector_indexes; Type: ROW SECURITY; Schema: storage; Owner: supabase_storage_admin
--

ALTER TABLE "storage"."vector_indexes" ENABLE ROW LEVEL SECURITY;

--
-- Name: SCHEMA "auth"; Type: ACL; Schema: -; Owner: supabase_admin
--

GRANT USAGE ON SCHEMA "auth" TO "anon";
GRANT USAGE ON SCHEMA "auth" TO "authenticated";
GRANT USAGE ON SCHEMA "auth" TO "service_role";
GRANT ALL ON SCHEMA "auth" TO "supabase_auth_admin";
GRANT ALL ON SCHEMA "auth" TO "dashboard_user";
GRANT USAGE ON SCHEMA "auth" TO "postgres";


--
-- Name: SCHEMA "public"; Type: ACL; Schema: -; Owner: pg_database_owner
--

GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";


--
-- Name: SCHEMA "storage"; Type: ACL; Schema: -; Owner: supabase_admin
--

GRANT USAGE ON SCHEMA "storage" TO "postgres" WITH GRANT OPTION;
GRANT USAGE ON SCHEMA "storage" TO "anon";
GRANT USAGE ON SCHEMA "storage" TO "authenticated";
GRANT USAGE ON SCHEMA "storage" TO "service_role";
GRANT ALL ON SCHEMA "storage" TO "supabase_storage_admin" WITH GRANT OPTION;
GRANT ALL ON SCHEMA "storage" TO "dashboard_user";


--
-- Name: FUNCTION "email"(); Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT ALL ON FUNCTION "auth"."email"() TO "dashboard_user";


--
-- Name: FUNCTION "jwt"(); Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT ALL ON FUNCTION "auth"."jwt"() TO "postgres";
GRANT ALL ON FUNCTION "auth"."jwt"() TO "dashboard_user";


--
-- Name: FUNCTION "role"(); Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT ALL ON FUNCTION "auth"."role"() TO "dashboard_user";


--
-- Name: FUNCTION "uid"(); Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT ALL ON FUNCTION "auth"."uid"() TO "dashboard_user";


--
-- Name: FUNCTION "add_table_to_realtime"("p_table_name" "text"); Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON FUNCTION "public"."add_table_to_realtime"("p_table_name" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."add_table_to_realtime"("p_table_name" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."add_table_to_realtime"("p_table_name" "text") TO "service_role";


--
-- Name: FUNCTION "can_manage_class_offering"("p_class_offering_id" "uuid"); Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON FUNCTION "public"."can_manage_class_offering"("p_class_offering_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."can_manage_class_offering"("p_class_offering_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."can_manage_class_offering"("p_class_offering_id" "uuid") TO "service_role";


--
-- Name: FUNCTION "can_manage_program"("p_program_id" "uuid"); Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON FUNCTION "public"."can_manage_program"("p_program_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."can_manage_program"("p_program_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."can_manage_program"("p_program_id" "uuid") TO "service_role";


--
-- Name: FUNCTION "current_app_role"(); Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON FUNCTION "public"."current_app_role"() TO "anon";
GRANT ALL ON FUNCTION "public"."current_app_role"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."current_app_role"() TO "service_role";


--
-- Name: FUNCTION "current_program_id"(); Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON FUNCTION "public"."current_program_id"() TO "anon";
GRANT ALL ON FUNCTION "public"."current_program_id"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."current_program_id"() TO "service_role";


--
-- Name: FUNCTION "current_student_id"(); Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON FUNCTION "public"."current_student_id"() TO "anon";
GRANT ALL ON FUNCTION "public"."current_student_id"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."current_student_id"() TO "service_role";


--
-- Name: FUNCTION "current_teacher_id"(); Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON FUNCTION "public"."current_teacher_id"() TO "anon";
GRANT ALL ON FUNCTION "public"."current_teacher_id"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."current_teacher_id"() TO "service_role";


--
-- Name: FUNCTION "handle_new_user"(); Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";


--
-- Name: FUNCTION "is_program_coordinator"(); Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON FUNCTION "public"."is_program_coordinator"() TO "anon";
GRANT ALL ON FUNCTION "public"."is_program_coordinator"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_program_coordinator"() TO "service_role";


--
-- Name: FUNCTION "is_super_admin"(); Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON FUNCTION "public"."is_super_admin"() TO "anon";
GRANT ALL ON FUNCTION "public"."is_super_admin"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_super_admin"() TO "service_role";


--
-- Name: FUNCTION "normalize_subject_code"("p_code" "text"); Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON FUNCTION "public"."normalize_subject_code"("p_code" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."normalize_subject_code"("p_code" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."normalize_subject_code"("p_code" "text") TO "service_role";


--
-- Name: FUNCTION "rls_auto_enable"(); Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON FUNCTION "public"."rls_auto_enable"() TO "anon";
GRANT ALL ON FUNCTION "public"."rls_auto_enable"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."rls_auto_enable"() TO "service_role";


--
-- Name: FUNCTION "sections_set_year1_saturday_blocked"(); Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON FUNCTION "public"."sections_set_year1_saturday_blocked"() TO "anon";
GRANT ALL ON FUNCTION "public"."sections_set_year1_saturday_blocked"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."sections_set_year1_saturday_blocked"() TO "service_role";


--
-- Name: FUNCTION "set_updated_at"(); Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "service_role";


--
-- Name: FUNCTION "student_enrolled_in_class_offering"("p_class_offering_id" "uuid", "p_student_id" "uuid"); Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON FUNCTION "public"."student_enrolled_in_class_offering"("p_class_offering_id" "uuid", "p_student_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."student_enrolled_in_class_offering"("p_class_offering_id" "uuid", "p_student_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."student_enrolled_in_class_offering"("p_class_offering_id" "uuid", "p_student_id" "uuid") TO "service_role";


--
-- Name: FUNCTION "subjects_set_normalized_code"(); Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON FUNCTION "public"."subjects_set_normalized_code"() TO "anon";
GRANT ALL ON FUNCTION "public"."subjects_set_normalized_code"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."subjects_set_normalized_code"() TO "service_role";


--
-- Name: FUNCTION "sync_section_enrolled_count"(); Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON FUNCTION "public"."sync_section_enrolled_count"() TO "anon";
GRANT ALL ON FUNCTION "public"."sync_section_enrolled_count"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."sync_section_enrolled_count"() TO "service_role";


--
-- Name: FUNCTION "teacher_owns_class_offering"("p_class_offering_id" "uuid"); Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON FUNCTION "public"."teacher_owns_class_offering"("p_class_offering_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."teacher_owns_class_offering"("p_class_offering_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."teacher_owns_class_offering"("p_class_offering_id" "uuid") TO "service_role";


--
-- Name: TABLE "audit_log_entries"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT ALL ON TABLE "auth"."audit_log_entries" TO "dashboard_user";
GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "auth"."audit_log_entries" TO "postgres";
GRANT SELECT ON TABLE "auth"."audit_log_entries" TO "postgres" WITH GRANT OPTION;


--
-- Name: TABLE "custom_oauth_providers"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT ALL ON TABLE "auth"."custom_oauth_providers" TO "postgres";
GRANT ALL ON TABLE "auth"."custom_oauth_providers" TO "dashboard_user";


--
-- Name: TABLE "flow_state"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "auth"."flow_state" TO "postgres";
GRANT SELECT ON TABLE "auth"."flow_state" TO "postgres" WITH GRANT OPTION;
GRANT ALL ON TABLE "auth"."flow_state" TO "dashboard_user";


--
-- Name: TABLE "identities"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "auth"."identities" TO "postgres";
GRANT SELECT ON TABLE "auth"."identities" TO "postgres" WITH GRANT OPTION;
GRANT ALL ON TABLE "auth"."identities" TO "dashboard_user";


--
-- Name: TABLE "instances"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT ALL ON TABLE "auth"."instances" TO "dashboard_user";
GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "auth"."instances" TO "postgres";
GRANT SELECT ON TABLE "auth"."instances" TO "postgres" WITH GRANT OPTION;


--
-- Name: TABLE "mfa_amr_claims"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "auth"."mfa_amr_claims" TO "postgres";
GRANT SELECT ON TABLE "auth"."mfa_amr_claims" TO "postgres" WITH GRANT OPTION;
GRANT ALL ON TABLE "auth"."mfa_amr_claims" TO "dashboard_user";


--
-- Name: TABLE "mfa_challenges"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "auth"."mfa_challenges" TO "postgres";
GRANT SELECT ON TABLE "auth"."mfa_challenges" TO "postgres" WITH GRANT OPTION;
GRANT ALL ON TABLE "auth"."mfa_challenges" TO "dashboard_user";


--
-- Name: TABLE "mfa_factors"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "auth"."mfa_factors" TO "postgres";
GRANT SELECT ON TABLE "auth"."mfa_factors" TO "postgres" WITH GRANT OPTION;
GRANT ALL ON TABLE "auth"."mfa_factors" TO "dashboard_user";


--
-- Name: TABLE "oauth_authorizations"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT ALL ON TABLE "auth"."oauth_authorizations" TO "postgres";
GRANT ALL ON TABLE "auth"."oauth_authorizations" TO "dashboard_user";


--
-- Name: TABLE "oauth_client_states"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT ALL ON TABLE "auth"."oauth_client_states" TO "postgres";
GRANT ALL ON TABLE "auth"."oauth_client_states" TO "dashboard_user";


--
-- Name: TABLE "oauth_clients"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT ALL ON TABLE "auth"."oauth_clients" TO "postgres";
GRANT ALL ON TABLE "auth"."oauth_clients" TO "dashboard_user";


--
-- Name: TABLE "oauth_consents"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT ALL ON TABLE "auth"."oauth_consents" TO "postgres";
GRANT ALL ON TABLE "auth"."oauth_consents" TO "dashboard_user";


--
-- Name: TABLE "one_time_tokens"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "auth"."one_time_tokens" TO "postgres";
GRANT SELECT ON TABLE "auth"."one_time_tokens" TO "postgres" WITH GRANT OPTION;
GRANT ALL ON TABLE "auth"."one_time_tokens" TO "dashboard_user";


--
-- Name: TABLE "refresh_tokens"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT ALL ON TABLE "auth"."refresh_tokens" TO "dashboard_user";
GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "auth"."refresh_tokens" TO "postgres";
GRANT SELECT ON TABLE "auth"."refresh_tokens" TO "postgres" WITH GRANT OPTION;


--
-- Name: SEQUENCE "refresh_tokens_id_seq"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT ALL ON SEQUENCE "auth"."refresh_tokens_id_seq" TO "dashboard_user";
GRANT ALL ON SEQUENCE "auth"."refresh_tokens_id_seq" TO "postgres";


--
-- Name: TABLE "saml_providers"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "auth"."saml_providers" TO "postgres";
GRANT SELECT ON TABLE "auth"."saml_providers" TO "postgres" WITH GRANT OPTION;
GRANT ALL ON TABLE "auth"."saml_providers" TO "dashboard_user";


--
-- Name: TABLE "saml_relay_states"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "auth"."saml_relay_states" TO "postgres";
GRANT SELECT ON TABLE "auth"."saml_relay_states" TO "postgres" WITH GRANT OPTION;
GRANT ALL ON TABLE "auth"."saml_relay_states" TO "dashboard_user";


--
-- Name: TABLE "schema_migrations"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT SELECT ON TABLE "auth"."schema_migrations" TO "postgres" WITH GRANT OPTION;


--
-- Name: TABLE "sessions"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "auth"."sessions" TO "postgres";
GRANT SELECT ON TABLE "auth"."sessions" TO "postgres" WITH GRANT OPTION;
GRANT ALL ON TABLE "auth"."sessions" TO "dashboard_user";


--
-- Name: TABLE "sso_domains"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "auth"."sso_domains" TO "postgres";
GRANT SELECT ON TABLE "auth"."sso_domains" TO "postgres" WITH GRANT OPTION;
GRANT ALL ON TABLE "auth"."sso_domains" TO "dashboard_user";


--
-- Name: TABLE "sso_providers"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "auth"."sso_providers" TO "postgres";
GRANT SELECT ON TABLE "auth"."sso_providers" TO "postgres" WITH GRANT OPTION;
GRANT ALL ON TABLE "auth"."sso_providers" TO "dashboard_user";


--
-- Name: TABLE "users"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT ALL ON TABLE "auth"."users" TO "dashboard_user";
GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "auth"."users" TO "postgres";
GRANT SELECT ON TABLE "auth"."users" TO "postgres" WITH GRANT OPTION;


--
-- Name: TABLE "webauthn_challenges"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT ALL ON TABLE "auth"."webauthn_challenges" TO "postgres";
GRANT ALL ON TABLE "auth"."webauthn_challenges" TO "dashboard_user";


--
-- Name: TABLE "webauthn_credentials"; Type: ACL; Schema: auth; Owner: supabase_auth_admin
--

GRANT ALL ON TABLE "auth"."webauthn_credentials" TO "postgres";
GRANT ALL ON TABLE "auth"."webauthn_credentials" TO "dashboard_user";


--
-- Name: TABLE "academic_honors"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."academic_honors" TO "anon";
GRANT ALL ON TABLE "public"."academic_honors" TO "authenticated";
GRANT ALL ON TABLE "public"."academic_honors" TO "service_role";


--
-- Name: TABLE "academic_terms"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."academic_terms" TO "anon";
GRANT ALL ON TABLE "public"."academic_terms" TO "authenticated";
GRANT ALL ON TABLE "public"."academic_terms" TO "service_role";


--
-- Name: TABLE "admin_profile"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."admin_profile" TO "anon";
GRANT ALL ON TABLE "public"."admin_profile" TO "authenticated";
GRANT ALL ON TABLE "public"."admin_profile" TO "service_role";


--
-- Name: TABLE "approval_audit_logs"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."approval_audit_logs" TO "anon";
GRANT ALL ON TABLE "public"."approval_audit_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."approval_audit_logs" TO "service_role";


--
-- Name: TABLE "class_offerings"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."class_offerings" TO "anon";
GRANT ALL ON TABLE "public"."class_offerings" TO "authenticated";
GRANT ALL ON TABLE "public"."class_offerings" TO "service_role";


--
-- Name: TABLE "curriculum_versions"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."curriculum_versions" TO "anon";
GRANT ALL ON TABLE "public"."curriculum_versions" TO "authenticated";
GRANT ALL ON TABLE "public"."curriculum_versions" TO "service_role";


--
-- Name: TABLE "enrollments"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."enrollments" TO "anon";
GRANT ALL ON TABLE "public"."enrollments" TO "authenticated";
GRANT ALL ON TABLE "public"."enrollments" TO "service_role";


--
-- Name: TABLE "grade_attendance_entries"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."grade_attendance_entries" TO "anon";
GRANT ALL ON TABLE "public"."grade_attendance_entries" TO "authenticated";
GRANT ALL ON TABLE "public"."grade_attendance_entries" TO "service_role";


--
-- Name: TABLE "grade_audit_logs"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."grade_audit_logs" TO "anon";
GRANT ALL ON TABLE "public"."grade_audit_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."grade_audit_logs" TO "service_role";


--
-- Name: TABLE "grade_components"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."grade_components" TO "anon";
GRANT ALL ON TABLE "public"."grade_components" TO "authenticated";
GRANT ALL ON TABLE "public"."grade_components" TO "service_role";


--
-- Name: TABLE "grade_sheet_settings"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."grade_sheet_settings" TO "anon";
GRANT ALL ON TABLE "public"."grade_sheet_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."grade_sheet_settings" TO "service_role";


--
-- Name: TABLE "grades"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."grades" TO "anon";
GRANT ALL ON TABLE "public"."grades" TO "authenticated";
GRANT ALL ON TABLE "public"."grades" TO "service_role";


--
-- Name: TABLE "irregular_plan_items"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."irregular_plan_items" TO "anon";
GRANT ALL ON TABLE "public"."irregular_plan_items" TO "authenticated";
GRANT ALL ON TABLE "public"."irregular_plan_items" TO "service_role";


--
-- Name: TABLE "irregular_plans"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."irregular_plans" TO "anon";
GRANT ALL ON TABLE "public"."irregular_plans" TO "authenticated";
GRANT ALL ON TABLE "public"."irregular_plans" TO "service_role";


--
-- Name: TABLE "letters_of_intent"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."letters_of_intent" TO "anon";
GRANT ALL ON TABLE "public"."letters_of_intent" TO "authenticated";
GRANT ALL ON TABLE "public"."letters_of_intent" TO "service_role";


--
-- Name: TABLE "media_uploads"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."media_uploads" TO "anon";
GRANT ALL ON TABLE "public"."media_uploads" TO "authenticated";
GRANT ALL ON TABLE "public"."media_uploads" TO "service_role";


--
-- Name: TABLE "notifications"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."notifications" TO "anon";
GRANT ALL ON TABLE "public"."notifications" TO "authenticated";
GRANT ALL ON TABLE "public"."notifications" TO "service_role";


--
-- Name: TABLE "profiles"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."profiles" TO "anon";
GRANT ALL ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";


--
-- Name: TABLE "programs"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."programs" TO "anon";
GRANT ALL ON TABLE "public"."programs" TO "authenticated";
GRANT ALL ON TABLE "public"."programs" TO "service_role";


--
-- Name: TABLE "schedule_entries"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."schedule_entries" TO "anon";
GRANT ALL ON TABLE "public"."schedule_entries" TO "authenticated";
GRANT ALL ON TABLE "public"."schedule_entries" TO "service_role";


--
-- Name: TABLE "sections"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."sections" TO "anon";
GRANT ALL ON TABLE "public"."sections" TO "authenticated";
GRANT ALL ON TABLE "public"."sections" TO "service_role";


--
-- Name: TABLE "subjects"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."subjects" TO "anon";
GRANT ALL ON TABLE "public"."subjects" TO "authenticated";
GRANT ALL ON TABLE "public"."subjects" TO "service_role";


--
-- Name: TABLE "teachers"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."teachers" TO "anon";
GRANT ALL ON TABLE "public"."teachers" TO "authenticated";
GRANT ALL ON TABLE "public"."teachers" TO "service_role";


--
-- Name: TABLE "venues"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."venues" TO "anon";
GRANT ALL ON TABLE "public"."venues" TO "authenticated";
GRANT ALL ON TABLE "public"."venues" TO "service_role";


--
-- Name: TABLE "published_schedule_offerings_view"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."published_schedule_offerings_view" TO "anon";
GRANT ALL ON TABLE "public"."published_schedule_offerings_view" TO "authenticated";
GRANT ALL ON TABLE "public"."published_schedule_offerings_view" TO "service_role";


--
-- Name: TABLE "schedule_conflicts"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."schedule_conflicts" TO "anon";
GRANT ALL ON TABLE "public"."schedule_conflicts" TO "authenticated";
GRANT ALL ON TABLE "public"."schedule_conflicts" TO "service_role";


--
-- Name: TABLE "schedule_generation_logs"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."schedule_generation_logs" TO "anon";
GRANT ALL ON TABLE "public"."schedule_generation_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."schedule_generation_logs" TO "service_role";


--
-- Name: TABLE "schedule_publication_items"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."schedule_publication_items" TO "anon";
GRANT ALL ON TABLE "public"."schedule_publication_items" TO "authenticated";
GRANT ALL ON TABLE "public"."schedule_publication_items" TO "service_role";


--
-- Name: TABLE "schedule_publications"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."schedule_publications" TO "anon";
GRANT ALL ON TABLE "public"."schedule_publications" TO "authenticated";
GRANT ALL ON TABLE "public"."schedule_publications" TO "service_role";


--
-- Name: TABLE "standing_evaluations"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."standing_evaluations" TO "anon";
GRANT ALL ON TABLE "public"."standing_evaluations" TO "authenticated";
GRANT ALL ON TABLE "public"."standing_evaluations" TO "service_role";


--
-- Name: TABLE "student_posted_grades_view"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."student_posted_grades_view" TO "anon";
GRANT ALL ON TABLE "public"."student_posted_grades_view" TO "authenticated";
GRANT ALL ON TABLE "public"."student_posted_grades_view" TO "service_role";


--
-- Name: TABLE "student_subject_completions"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."student_subject_completions" TO "anon";
GRANT ALL ON TABLE "public"."student_subject_completions" TO "authenticated";
GRANT ALL ON TABLE "public"."student_subject_completions" TO "service_role";


--
-- Name: TABLE "students"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."students" TO "anon";
GRANT ALL ON TABLE "public"."students" TO "authenticated";
GRANT ALL ON TABLE "public"."students" TO "service_role";


--
-- Name: TABLE "subject_prerequisites"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."subject_prerequisites" TO "anon";
GRANT ALL ON TABLE "public"."subject_prerequisites" TO "authenticated";
GRANT ALL ON TABLE "public"."subject_prerequisites" TO "service_role";


--
-- Name: TABLE "teacher_availability"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."teacher_availability" TO "anon";
GRANT ALL ON TABLE "public"."teacher_availability" TO "authenticated";
GRANT ALL ON TABLE "public"."teacher_availability" TO "service_role";


--
-- Name: TABLE "teacher_subject_assignments"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."teacher_subject_assignments" TO "anon";
GRANT ALL ON TABLE "public"."teacher_subject_assignments" TO "authenticated";
GRANT ALL ON TABLE "public"."teacher_subject_assignments" TO "service_role";


--
-- Name: TABLE "venue_program_restrictions"; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE "public"."venue_program_restrictions" TO "anon";
GRANT ALL ON TABLE "public"."venue_program_restrictions" TO "authenticated";
GRANT ALL ON TABLE "public"."venue_program_restrictions" TO "service_role";


--
-- Name: TABLE "buckets"; Type: ACL; Schema: storage; Owner: supabase_storage_admin
--

REVOKE ALL ON TABLE "storage"."buckets" FROM "supabase_storage_admin";
GRANT ALL ON TABLE "storage"."buckets" TO "supabase_storage_admin" WITH GRANT OPTION;
GRANT ALL ON TABLE "storage"."buckets" TO "service_role";
GRANT ALL ON TABLE "storage"."buckets" TO "authenticated";
GRANT ALL ON TABLE "storage"."buckets" TO "anon";
GRANT ALL ON TABLE "storage"."buckets" TO "postgres" WITH GRANT OPTION;


--
-- Name: TABLE "buckets_analytics"; Type: ACL; Schema: storage; Owner: supabase_storage_admin
--

GRANT ALL ON TABLE "storage"."buckets_analytics" TO "service_role";
GRANT ALL ON TABLE "storage"."buckets_analytics" TO "authenticated";
GRANT ALL ON TABLE "storage"."buckets_analytics" TO "anon";


--
-- Name: TABLE "buckets_vectors"; Type: ACL; Schema: storage; Owner: supabase_storage_admin
--

GRANT SELECT ON TABLE "storage"."buckets_vectors" TO "service_role";
GRANT SELECT ON TABLE "storage"."buckets_vectors" TO "authenticated";
GRANT SELECT ON TABLE "storage"."buckets_vectors" TO "anon";


--
-- Name: TABLE "objects"; Type: ACL; Schema: storage; Owner: supabase_storage_admin
--

REVOKE ALL ON TABLE "storage"."objects" FROM "supabase_storage_admin";
GRANT ALL ON TABLE "storage"."objects" TO "supabase_storage_admin" WITH GRANT OPTION;
GRANT ALL ON TABLE "storage"."objects" TO "service_role";
GRANT ALL ON TABLE "storage"."objects" TO "authenticated";
GRANT ALL ON TABLE "storage"."objects" TO "anon";
GRANT ALL ON TABLE "storage"."objects" TO "postgres" WITH GRANT OPTION;


--
-- Name: TABLE "s3_multipart_uploads"; Type: ACL; Schema: storage; Owner: supabase_storage_admin
--

GRANT ALL ON TABLE "storage"."s3_multipart_uploads" TO "service_role";
GRANT SELECT ON TABLE "storage"."s3_multipart_uploads" TO "authenticated";
GRANT SELECT ON TABLE "storage"."s3_multipart_uploads" TO "anon";


--
-- Name: TABLE "s3_multipart_uploads_parts"; Type: ACL; Schema: storage; Owner: supabase_storage_admin
--

GRANT ALL ON TABLE "storage"."s3_multipart_uploads_parts" TO "service_role";
GRANT SELECT ON TABLE "storage"."s3_multipart_uploads_parts" TO "authenticated";
GRANT SELECT ON TABLE "storage"."s3_multipart_uploads_parts" TO "anon";


--
-- Name: TABLE "vector_indexes"; Type: ACL; Schema: storage; Owner: supabase_storage_admin
--

GRANT SELECT ON TABLE "storage"."vector_indexes" TO "service_role";
GRANT SELECT ON TABLE "storage"."vector_indexes" TO "authenticated";
GRANT SELECT ON TABLE "storage"."vector_indexes" TO "anon";


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: auth; Owner: supabase_auth_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_auth_admin" IN SCHEMA "auth" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_auth_admin" IN SCHEMA "auth" GRANT ALL ON SEQUENCES TO "dashboard_user";


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: auth; Owner: supabase_auth_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_auth_admin" IN SCHEMA "auth" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_auth_admin" IN SCHEMA "auth" GRANT ALL ON FUNCTIONS TO "dashboard_user";


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: auth; Owner: supabase_auth_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_auth_admin" IN SCHEMA "auth" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_auth_admin" IN SCHEMA "auth" GRANT ALL ON TABLES TO "dashboard_user";


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: postgres
--

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: supabase_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_admin" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_admin" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_admin" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_admin" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: postgres
--

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: supabase_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_admin" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_admin" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_admin" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_admin" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: postgres
--

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: supabase_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_admin" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_admin" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_admin" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_admin" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: storage; Owner: postgres
--

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "storage" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "storage" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "storage" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "storage" GRANT ALL ON SEQUENCES TO "service_role";


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: storage; Owner: postgres
--

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "storage" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "storage" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "storage" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "storage" GRANT ALL ON FUNCTIONS TO "service_role";


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: storage; Owner: postgres
--

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "storage" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "storage" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "storage" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "storage" GRANT ALL ON TABLES TO "service_role";


--
-- PostgreSQL database dump complete
--

\unrestrict RVEgTB78RRel7Ka3gIR9NASOCO9075eoUPKUxLakqlE81C1J0CV1WiDIrzMzDWW

