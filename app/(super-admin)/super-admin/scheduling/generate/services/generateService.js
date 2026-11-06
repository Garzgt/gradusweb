import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

export const SEMESTER_LABEL = { 1: "1st Semester", 2: "2nd Semester" };

function normalizeLog(log) {
  if (!log) return null;
  const statusMap = { completed: "done", cancelled: "failed" };
  const scopeMap  = { whole_term: "full", program: "per_program", single_section: "per_section", multiple_sections: "per_section", year_level: "per_program" };
  const modeMap   = { full_regeneration: "full", generate_unscheduled: "scoped", replace_section: "targeted" };
  return {
    ...log,
    status:            statusMap[log.status]           ?? log.status,
    scope:             scopeMap[log.scope]             ?? log.scope,
    regeneration_mode: modeMap[log.regeneration_mode] ?? log.regeneration_mode,
  };
}

export async function getGeneratePageData({ programId, sectionId } = {}) {
  const { data: activeTerm, error: termError } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, is_active, is_locked, is_summer")
    .eq("is_active", true)
    .in("semester", [1, 2])
    .maybeSingle();

  if (termError) throw termError;

  const termId = activeTerm?.id ?? null;

  const [logsRes, programRes, sectionRes] = await Promise.all([
    termId
      ? supabaseAdmin
          .from("schedule_generation_logs")
          .select("id, scope, regeneration_mode, status, started_at, finished_at, summary, notes, created_at")
          .eq("term_id", termId)
          .order("created_at", { ascending: false })
          .limit(5)
      : Promise.resolve({ data: [], error: null }),

    programId
      ? supabaseAdmin
          .from("programs")
          .select("id, code, name")
          .eq("id", programId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),

    sectionId
      ? supabaseAdmin
          .from("sections")
          .select("id, section_code, year_level, programs(code, name)")
          .eq("id", sectionId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  return {
    activeTerm:      activeTerm ?? null,
    recentLogs:      (logsRes.data ?? []).map(normalizeLog),
    selectedProgram: programRes.data ?? null,
    selectedSection: sectionRes.data ?? null,
  };
}
