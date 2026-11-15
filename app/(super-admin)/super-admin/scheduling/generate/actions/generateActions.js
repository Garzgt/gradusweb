"use server";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../../lib/auditLog";

/* Normalize a log row from DB enum values to UI-friendly values. The
   non-"full" scope/mode values (program, single_section, multiple_sections,
   year_level, generate_unscheduled, replace_section) can still appear in
   OLDER rows from before generation was locked to full schedule / full
   regeneration — kept here so Recent Runs still renders their history
   correctly, even though nothing can produce them going forward. */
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

// Generation is always a full-schedule, full-regeneration run — the earlier
// per-program/per-section scopes and the scoped/targeted regeneration modes
// were removed from the Setup page's UI on request, and this is the
// matching backend guarantee: no caller can request anything narrower than
// "whole_term" / "full_regeneration" no matter what gets passed in.
export async function startGeneration({ notes } = {}) {
  const { data: term, error: termError } = await supabaseAdmin
    .from("academic_terms")
    .select("id")
    .eq("is_active", true)
    .in("semester", [1, 2])
    .maybeSingle();

  if (termError) throw termError;
  if (!term) throw new Error("No active academic term found.");

  const { data: log, error: logError } = await supabaseAdmin
    .from("schedule_generation_logs")
    .insert({
      term_id:           term.id,
      scope:             "whole_term",
      regeneration_mode: "full_regeneration",
      status:            "pending",
      notes:             notes || null,
    })
    .select("id")
    .single();

  if (logError) throw logError;

  const session = await getSession();
  await writeAuditLog("schedule_generation_started", {
    userId: session?.user?.id ?? null,
    metadata: { log_id: log.id, term_id: term.id },
  });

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
  // .select() so a no-op (status already past pending/running) is
  // distinguishable from a real cancellation — only the latter is logged.
  const { data, error } = await supabaseAdmin
    .from("schedule_generation_logs")
    .update({
      status:      "cancelled",
      finished_at: new Date().toISOString(),
      summary:     { error: "Cancelled by user" },
    })
    .eq("id", logId)
    .in("status", ["pending", "running"])
    .select("id");

  if (error) throw error;

  if (data?.length) {
    const session = await getSession();
    await writeAuditLog("schedule_generation_cancelled", {
      userId: session?.user?.id ?? null,
      metadata: { log_id: logId },
    });
  }
}
