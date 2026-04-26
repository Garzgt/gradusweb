import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";

export async function GET() {
  return NextResponse.json({ message: "Use POST to run generation" }, { status: 405 });
}

export async function POST(request) {
  let logId;
  try {
    const body = await request.json();
    logId = body.logId;
    const termId = body.termId;

    if (!logId || !termId) {
      return NextResponse.json({ error: "logId and termId are required" }, { status: 400 });
    }

    // Check if already cancelled before we do any work
    const { data: preCheck } = await supabaseAdmin
      .from("schedule_generation_logs")
      .select("status")
      .eq("id", logId)
      .maybeSingle();

    if (!preCheck || preCheck.status === "failed" || preCheck.status === "cancelled") {
      return NextResponse.json({ ok: true, skipped: true });
    }

    // Mark as running
    await supabaseAdmin
      .from("schedule_generation_logs")
      .update({ status: "running", started_at: new Date().toISOString() })
      .eq("id", logId);

    const startTime = Date.now();

    // Gather counts for the summary (engine is stub — collect real data but don't create entries yet)
    const [sectionsRes, assignmentsRes] = await Promise.all([
      supabaseAdmin
        .from("sections")
        .select("*", { count: "exact", head: true })
        .eq("term_id", termId)
        .eq("is_active", true),
      supabaseAdmin
        .from("teacher_subject_assignments")
        .select("*", { count: "exact", head: true })
        .eq("term_id", termId),
    ]);

    // Check if cancelled during our work
    const { data: midCheck } = await supabaseAdmin
      .from("schedule_generation_logs")
      .select("status")
      .eq("id", logId)
      .maybeSingle();

    if (midCheck?.status === "cancelled" || midCheck?.status === "failed") {
      return NextResponse.json({ ok: true, cancelled: true });
    }

    const duration = Date.now() - startTime;

    const summary = {
      scheduled_count: 0,
      unscheduled_count: assignmentsRes.count ?? 0,
      conflict_count: 0,
      conflict_by_severity: { "1": 0, "2": 0, "3": 0 },
      sections_covered: 0,
      sections_total: sectionsRes.count ?? 0,
      duration_ms: duration,
      error: null,
    };

    await supabaseAdmin
      .from("schedule_generation_logs")
      .update({
        status:      "completed",
        finished_at: new Date().toISOString(),
        summary,
      })
      .eq("id", logId);

    return NextResponse.json({ ok: true, summary });
  } catch (err) {
    if (logId) {
      await supabaseAdmin
        .from("schedule_generation_logs")
        .update({
          status: "failed",
          finished_at: new Date().toISOString(),
          summary: { error: err.message ?? "Internal error" },
        })
        .eq("id", logId)
        .catch(() => {});
    }
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
