import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

export async function getHistoryPageData() {
  const { data: activeTerm, error: termError } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, is_active, is_locked, start_date, end_date, is_summer")
    .eq("is_active", true)
    .in("semester", [1, 2])
    .maybeSingle();

  if (termError) throw termError;

  const termId = activeTerm?.id ?? null;

  if (!termId) return { activeTerm: null, generationLogs: [], isPublished: false };

  const [{ data: logs, error: logsError }, { data: publication, error: pubError }] = await Promise.all([
    supabaseAdmin
      .from("schedule_generation_logs")
      .select("id, scope, regeneration_mode, status, started_at, finished_at, summary, notes, created_at")
      .eq("term_id", termId)
      .order("created_at", { ascending: false }),

    // "Published" here means a real schedule_publications row, independent
    // of academic_terms.is_locked (a separate, unrelated control).
    supabaseAdmin
      .from("schedule_publications")
      .select("id")
      .eq("term_id", termId)
      .eq("status", "published")
      .limit(1)
      .maybeSingle(),
  ]);

  if (logsError) throw logsError;
  if (pubError) throw pubError;

  return {
    activeTerm,
    generationLogs: logs ?? [],
    isPublished: !!publication,
  };
}
