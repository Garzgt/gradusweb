import { NextResponse } from "next/server";
import { getVenueScheduleDataByIds } from "../../../../../../lib/reports/scheduleData";
import { getSignatories } from "../../../../../../lib/reports/signatoriesService";
import { buildPreviewHtml } from "../../../../../../lib/reports/htmlBuilder";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { getTermScheduleDisplayBounds, getGridHourlyView } from "../../../../../../lib/schedulingHours.js";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const venueIds = (searchParams.get("venueIds") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    const termId    = searchParams.get("termId");

    if (venueIds.length === 0 || !termId) {
      return new NextResponse("<p>venueIds and termId are required</p>", { status: 400, headers: { "Content-Type": "text/html" } });
    }

    const { data: term } = await supabaseAdmin
      .from("academic_terms")
      .select("id, school_year, semester")
      .eq("id", termId)
      .single();

    const [venues, displayBounds, signatories, gridHourlyView] = await Promise.all([
      getVenueScheduleDataByIds(venueIds, termId),
      // The real window to display — see getTermScheduleDisplayBounds's
      // own comment.
      getTermScheduleDisplayBounds(termId),
      getSignatories().catch(() => []),
      getGridHourlyView(),
    ]);
    const { dayStartTime, dayEndTime } = displayBounds;
    const html = buildPreviewHtml({ type: "venue", entities: venues, term, dayEndTime, dayStartTime, signatories, gridHourlyView });

    return new NextResponse(html, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  } catch (err) {
    console.error("Venue preview error:", err);
    return new NextResponse(`<p>Error: ${err.message}</p>`, { status: 500, headers: { "Content-Type": "text/html" } });
  }
}
