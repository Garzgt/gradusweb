import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { getWeeklyClassDayCaps } from "./weeklyClassDaysService";
import { getGenerationDayEndTime, getGenerationDayStartTime, getIgnoreTeacherWindow, getEarlyDayCutoffTime, getForceLectureSingleDay, getHourlyStartsOnly } from "../../../../../../lib/schedulingHours";

export const SEMESTER_LABEL = { 1: "1st Semester", 2: "2nd Semester" };

function normalizeLogStatus(log) {
  if (!log) return null;
  const statusMap = { completed: "done", cancelled: "failed" };
  return { ...log, status: statusMap[log.status] ?? log.status };
}

export async function getSetupPageData() {
  const { data: activeTerm, error: termError } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, start_date, end_date, is_active, is_locked, is_summer")
    .eq("is_active", true)
    .in("semester", [1, 2])
    .maybeSingle();

  if (termError) throw termError;

  const termId = activeTerm?.id ?? null;

  const [
    sectionsRes,
    cvRes,
    teachersRes,
    assignmentsRes,
    availabilityRes,
    venuesRes,
    subjectsRes,
    programsRes,
    sectionsListRes,
    latestLogRes,
  ] = await Promise.all([
    supabaseAdmin
      .from("sections")
      .select("*", { count: "exact", head: true })
      .eq("is_active", true)
      .eq(...(termId ? ["term_id", termId] : ["is_active", true])),

    supabaseAdmin
      .from("curriculum_versions")
      .select("*", { count: "exact", head: true })
      .eq("is_active", true),

    supabaseAdmin
      .from("teachers")
      .select("*", { count: "exact", head: true })
      .eq("is_active", true),

    termId
      ? supabaseAdmin
          .from("teacher_subject_assignments")
          .select("*", { count: "exact", head: true })
          .eq("term_id", termId)
      : Promise.resolve({ count: 0, error: null }),

    termId
      ? supabaseAdmin
          .from("teacher_availability")
          .select("*", { count: "exact", head: true })
          .eq("term_id", termId)
      : Promise.resolve({ count: 0, error: null }),

    supabaseAdmin
      .from("venues")
      .select("*", { count: "exact", head: true })
      .eq("is_active", true),

    supabaseAdmin
      .from("subjects")
      .select("*", { count: "exact", head: true })
      .eq("is_active", true),

    supabaseAdmin
      .from("programs")
      .select("id, code, name")
      .order("code"),

    termId
      ? supabaseAdmin
          .from("sections")
          .select("id, section_code, year_level, semester, program_id, blocked_days, programs(code)")
          .eq("term_id", termId)
          .eq("is_active", true)
          .order("section_code")
      : Promise.resolve({ data: [], error: null }),

    termId
      ? supabaseAdmin
          .from("schedule_generation_logs")
          .select("id, scope, regeneration_mode, status, started_at, finished_at, summary, notes")
          .eq("term_id", termId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  const [
    initialWeeklyDays,
    initialGenerationEndTime,
    initialGenerationStartTime,
    initialIgnoreTeacherWindow,
    initialEarlyDayCutoffTime,
    initialForceLectureSingleDay,
    initialHourlyStartsOnly,
  ] = await Promise.all([
    getWeeklyClassDayCaps(termId),
    getGenerationDayEndTime(),
    getGenerationDayStartTime(),
    getIgnoreTeacherWindow(),
    getEarlyDayCutoffTime(),
    getForceLectureSingleDay(),
    getHourlyStartsOnly(),
  ]);

  return {
    activeTerm: activeTerm ?? null,
    readiness: {
      sectionCount: sectionsRes.count ?? 0,
      curriculumVersionCount: cvRes.count ?? 0,
      teacherCount: teachersRes.count ?? 0,
      teacherAssignmentCount: assignmentsRes.count ?? 0,
      teacherAvailabilityCount: availabilityRes.count ?? 0,
      venueCount: venuesRes.count ?? 0,
      subjectCount: subjectsRes.count ?? 0,
    },
    programs: programsRes.data ?? [],
    sections: sectionsListRes.data ?? [],
    latestLog: normalizeLogStatus(latestLogRes.data ?? null),
    initialWeeklyDays,
    initialGenerationEndTime,
    initialGenerationStartTime,
    initialIgnoreTeacherWindow,
    initialEarlyDayCutoffTime,
    initialForceLectureSingleDay,
    initialHourlyStartsOnly,
  };
}
