import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

export async function getHistoryPageData() {
  const { data: activeTerm, error: termError } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, is_active, is_locked, start_date, end_date")
    .eq("is_active", true)
    .in("semester", [1, 2])
    .maybeSingle();

  if (termError) throw termError;

  const termId = activeTerm?.id ?? null;

  if (!termId) return { activeTerm: null, generationLogs: [] };

  const { data: logs, error: logsError } = await supabaseAdmin
    .from("schedule_generation_logs")
    .select("id, scope, regeneration_mode, status, started_at, finished_at, summary, notes, created_at")
    .eq("term_id", termId)
    .order("created_at", { ascending: false });

  if (logsError) throw logsError;

  return {
    activeTerm,
    generationLogs: logs ?? [],
  };
}
