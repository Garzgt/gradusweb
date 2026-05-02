import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";
import { runScheduleGeneration } from "../../../../../lib/scheduling/engine";

const ALLOWED_STRATEGIES = new Set([
  "auto_best",
  "auto_best_priority",
  "day_cap_tightest_first",
  "session_density_first",
  "bottleneck_rescue",
  "venue_pressure_constraints",
  "year_desc_constraints",
  "constraints_only",
  "constraints_reverse_subjects",
  "year_asc_constraints",
  "year_asc_reverse_subjects",
  "year_desc_reverse_subjects",
  "long_block_priority",
  "long_block_rescue",
  "venue_pressure_blocks",
  "day_cap_blocks",
]);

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
    const payloadStrategy = body.strategy;
    const payloadBigRocksAbTest = Boolean(body.bigRocksAbTest);
    const payloadForceLectureOnlyFlexible = Boolean(body.forceLectureOnlyFlexible);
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
    const strategyCandidate =
      typeof payloadStrategy === "string" && payloadStrategy.trim().length > 0
        ? payloadStrategy.trim()
        : null;
    const strategy =
      strategyCandidate && ALLOWED_STRATEGIES.has(strategyCandidate)
        ? strategyCandidate
        : "auto_best";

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

    // Run the engine
    const summary = await runScheduleGeneration({
      logId,
      termId,
      scope            : preCheck.scope,
      regenerationMode : preCheck.regeneration_mode,
      programId        : preCheck.program_id  || null,
      sectionId,
      strategy,
      bigRocksAbTest: payloadBigRocksAbTest,
      sectionDayCapRules: payloadSectionDayCapRules,
      forceLectureOnlyFlexible: payloadForceLectureOnlyFlexible,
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

    if (isCancelled) {
      return NextResponse.json({ ok: true, cancelled: true });
    }

    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
