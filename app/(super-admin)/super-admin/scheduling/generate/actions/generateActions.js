"use server";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

/* ── DB enum value maps ── */
const SCOPE_TO_DB = {
  full:        "whole_term",
  per_program: "program",
  per_section: "single_section",
};

// full_regeneration is only valid for whole_term scope.
// For per_section / per_program, "full" means replace_section.
function resolveModeToDb(mode, scope) {
  if (mode === "full" && scope !== "full") return "replace_section";
  const map = {
    full:     "full_regeneration",
    scoped:   "generate_unscheduled",
    targeted: "replace_section",
  };
  return map[mode] ?? mode;
}

/* Normalize a log row from DB enum values to UI-friendly values */
function normalizeLog(log) {
  if (!log) return null;
  const statusMap  = { completed: "done", cancelled: "failed" };
  const scopeMap   = { whole_term: "full", program: "per_program", single_section: "per_section", multiple_sections: "per_section", year_level: "per_program" };
  const modeMap    = { full_regeneration: "full", generate_unscheduled: "scoped", replace_section: "targeted" };
  return {
    ...log,
    status:            statusMap[log.status]            ?? log.status,
    scope:             scopeMap[log.scope]              ?? log.scope,
    regeneration_mode: modeMap[log.regeneration_mode]  ?? log.regeneration_mode,
  };
}

export async function startGeneration({ scope, mode, programId, sectionId, notes }) {
  const { data: term, error: termError } = await supabaseAdmin
    .from("academic_terms")
    .select("id")
    .eq("is_active", true)
    .in("semester", [1, 2])
    .maybeSingle();

  if (termError) throw termError;
  if (!term) throw new Error("No active academic term found.");

  const dbScope = SCOPE_TO_DB[scope] ?? scope;
  const dbMode  = resolveModeToDb(mode, scope);

  if (scope === "per_section" && !sectionId) {
    throw new Error("Select a section before starting generation.");
  }

  const insertData = {
    term_id:           term.id,
    scope:             dbScope,
    regeneration_mode: dbMode,
    status:            "pending",
    notes:             notes || null,
  };

  if (scope === "per_program" && programId) {
    insertData.program_id = programId;
  }

  const { data: log, error: logError } = await supabaseAdmin
    .from("schedule_generation_logs")
    .insert(insertData)
    .select("id")
    .single();

  if (logError) throw logError;

  return { logId: log.id, termId: term.id };
}

export async function getJobStatus(logId) {
  const { data, error } = await supabaseAdmin
    .from("schedule_generation_logs")
    .select("id, scope, regeneration_mode, status, strategy, started_at, finished_at, summary, notes, created_at")
    .eq("id", logId)
    .maybeSingle();

  if (error) throw error;
  return normalizeLog(data);
}

export async function cancelGeneration(logId) {
  const { error } = await supabaseAdmin
    .from("schedule_generation_logs")
    .update({
      status:      "cancelled",
      finished_at: new Date().toISOString(),
      summary:     { error: "Cancelled by user" },
    })
    .eq("id", logId)
    .in("status", ["pending", "running"]);

  if (error) throw error;
}
