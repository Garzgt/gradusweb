import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";
import { getSession } from "../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../lib/auditLog";
import { runScheduleGeneration } from "../../../../../lib/scheduling/engine";
import { getGenerationDayEndTime, getGenerationDayStartTime, getIgnoreTeacherWindow, getEarlyDayCutoffTime, getForceLectureSingleDay, getHourlyStartsOnly } from "../../../../../lib/schedulingHours";

// Fluid Compute is confirmed enabled on this project (Vercel dashboard,
// 2026-11-06) — 300s is the real platform ceiling on Hobby with it on, and
// it's not raisable further without upgrading plans, so this matches that
// ceiling exactly rather than leaving unused margin on the table. Normal
// generation runs 18-80s in practice (see PROJECT_NOTES.md), so this is
// pure headroom for a genuinely pathological run, not something routine
// runs should ever get close to.
export const maxDuration = 300;


export async function GET() {
  return NextResponse.json({ message: "Use POST to run generation" }, { status: 405 });
}

export async function POST(request) {
  let logId;
  try {
    const body = await request.json();
    logId = body.logId;
    const payloadTermId = body.termId;
    const payloadSectionId = body.sectionId;
    const payloadSectionDayCapRules = Array.isArray(body.sectionDayCapRules)
      ? body.sectionDayCapRules
      : [];

    if (!logId) {
      return NextResponse.json({ error: "logId is required" }, { status: 400 });
    }

    // Pre-flight: bail early if already cancelled / failed
    const { data: preCheck, error: preCheckError } = await supabaseAdmin
      .from("schedule_generation_logs")
      .select("status, scope, regeneration_mode, program_id, term_id")
      .eq("id", logId)
      .maybeSingle();

    if (preCheckError) throw preCheckError;

    if (!preCheck || preCheck.status === "failed" || preCheck.status === "cancelled") {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const termId = preCheck.term_id || payloadTermId;
    if (!termId) {
      return NextResponse.json({ error: "Missing term for generation run" }, { status: 400 });
    }

    if (preCheck.term_id && payloadTermId && preCheck.term_id !== payloadTermId) {
      return NextResponse.json({ error: "Term mismatch for generation run" }, { status: 400 });
    }

    const sectionId =
      preCheck.scope === "single_section"
        ? payloadSectionId || null
        : null;
    const strategy = "flex_rescue";

    if (preCheck.scope === "single_section" && !sectionId) {
      return NextResponse.json(
        { error: "sectionId is required for single_section generation" },
        { status: 400 }
      );
    }

    // Mark as running
    await supabaseAdmin
      .from("schedule_generation_logs")
      .update({ status: "running", started_at: new Date().toISOString() })
      .eq("id", logId);

    // Fetched here, server-side, rather than trusted from the request body —
    // same trust boundary as scope/regeneration_mode just above, which are
    // also re-read from the DB rather than the client payload.
    const [scheduleEnd, scheduleStart, ignoreTeacherWindow, earlyDayCutoffTime, forceLectureSingleDay, hourlyStartsOnly] = await Promise.all([
      getGenerationDayEndTime(),
      getGenerationDayStartTime(),
      getIgnoreTeacherWindow(),
      getEarlyDayCutoffTime(),
      getForceLectureSingleDay(),
      getHourlyStartsOnly(),
    ]);

    // Run the engine
    const summary = await runScheduleGeneration({
      logId,
      termId,
      scope            : preCheck.scope,
      regenerationMode : preCheck.regeneration_mode,
      programId        : preCheck.program_id  || null,
      sectionId,
      strategy,
      scheduleEnd,
      scheduleStart,
      ignoreTeacherWindow,
      earlyDayCutoffTime,
      forceLectureSingleDay,
      hourlyStartsOnly,
      sectionDayCapRules: payloadSectionDayCapRules,
    });

    // Check if cancelled during generation
    const { data: midCheck } = await supabaseAdmin
      .from("schedule_generation_logs")
      .select("status")
      .eq("id", logId)
      .maybeSingle();

    if (midCheck?.status === "cancelled") {
      return NextResponse.json({ ok: true, cancelled: true });
    }

    await supabaseAdmin
      .from("schedule_generation_logs")
      .update({
        status      : "completed",
        finished_at : new Date().toISOString(),
        summary,
        strategy,
      })
      .eq("id", logId);

    const session = await getSession();
    await writeAuditLog("schedule_generation_completed", {
      userId: session?.user?.id ?? null,
      metadata: {
        log_id: logId,
        term_id: termId,
        entries_created: summary?.entries_created,
        unscheduled_count: summary?.unscheduled_count,
      },
    });

    return NextResponse.json({ ok: true, summary });

  } catch (err) {
    const isCancelled = err?.code === "GENERATION_CANCELLED";

    if (logId) {
      try {
        await supabaseAdmin
          .from("schedule_generation_logs")
          .update({
            status      : isCancelled ? "cancelled" : "failed",
            finished_at : new Date().toISOString(),
            summary     : { error: err.message ?? "Internal error" },
          })
          .eq("id", logId);
      } catch {
        // best-effort log update; preserve original error response
      }
    }

    // The user-initiated cancel path (generateActions.js's cancelGeneration)
    // already logs schedule_generation_cancelled at the moment of the click
    // — logging it again here, once the in-flight run notices and unwinds,
    // would duplicate the same event for one action.
    if (!isCancelled) {
      const session = await getSession();
      await writeAuditLog("schedule_generation_failed", {
        userId: session?.user?.id ?? null,
        metadata: { log_id: logId, reason: err.message ?? "Internal error" },
      });
    }

    if (isCancelled) {
      return NextResponse.json({ ok: true, cancelled: true });
    }

    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
