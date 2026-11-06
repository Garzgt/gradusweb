import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";

export async function getSystemStats() {
  const [
    teachersRes,
    programsRes,
    versionsRes,
    subjectsRes,
    termRes,
    conflictsRes,
    sectionsRes,
    assignmentsRes,
  ] = await Promise.all([
    supabaseAdmin.from("teachers").select("*", { count: "exact", head: true }),
    supabaseAdmin.from("programs").select("*", { count: "exact", head: true }),
    supabaseAdmin.from("curriculum_versions").select("*", { count: "exact", head: true }).eq("is_active", true),
    supabaseAdmin.from("subjects").select("*", { count: "exact", head: true }).eq("is_active", true),
    supabaseAdmin.from("academic_terms").select("id, school_year, semester, is_locked, is_summer").eq("is_active", true).maybeSingle(),
    supabaseAdmin.from("schedule_conflicts").select("*", { count: "exact", head: true }).eq("is_resolved", false),
    supabaseAdmin.from("sections").select("*", { count: "exact", head: true }),
    supabaseAdmin.from("teacher_subject_assignments").select("*", { count: "exact", head: true }),
  ]);

  return {
    teacherCount:    teachersRes.count    ?? 0,
    programCount:    programsRes.count    ?? 0,
    versionCount:    versionsRes.count    ?? 0,
    subjectCount:    subjectsRes.count    ?? 0,
    activeTerm:      termRes.data         ?? null,
    conflictCount:   conflictsRes.count   ?? 0,
    sectionCount:    sectionsRes.count    ?? 0,
    assignmentCount: assignmentsRes.count ?? 0,
  };
}
