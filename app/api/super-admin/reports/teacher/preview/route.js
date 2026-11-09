import { NextResponse } from "next/server";
import { getTeacherScheduleDataByIds } from "../../../../../../lib/reports/scheduleData";
import { getSignatories } from "../../../../../../lib/reports/signatoriesService";
import { buildPreviewHtml } from "../../../../../../lib/reports/htmlBuilder";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { getTermScheduleDisplayBounds, getGridHourlyView } from "../../../../../../lib/schedulingHours.js";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const teacherIds = (searchParams.get("teacherIds") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    const termId      = searchParams.get("termId");

    if (teacherIds.length === 0 || !termId) {
      return new NextResponse("<p>teacherIds and termId are required</p>", { status: 400, headers: { "Content-Type": "text/html" } });
    }

    const { data: term } = await supabaseAdmin
      .from("academic_terms")
      .select("id, school_year, semester")
      .eq("id", termId)
      .single();

    const [teachers, displayBounds, signatories, gridHourlyView] = await Promise.all([
      getTeacherScheduleDataByIds(teacherIds, termId),
      // The real window to display — see getTermScheduleDisplayBounds's
      // own comment.
      getTermScheduleDisplayBounds(termId),
      getSignatories().catch(() => []),
      getGridHourlyView(),
    ]);
    const { dayStartTime, dayEndTime } = displayBounds;
    const html = buildPreviewHtml({ type: "teacher", entities: teachers, term, dayEndTime, dayStartTime, signatories, gridHourlyView });

    return new NextResponse(html, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  } catch (err) {
    console.error("Teacher preview error:", err);
    return new NextResponse(`<p>Error: ${err.message}</p>`, { status: 500, headers: { "Content-Type": "text/html" } });
  }
}
