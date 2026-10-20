import { NextResponse } from "next/server";
import { getVenueScheduleData, VENUE_TYPE_LABEL } from "../../../../../../lib/reports/scheduleData";
import { buildPreviewHtml } from "../../../../../../lib/reports/htmlBuilder";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { getDayEndTime } from "../../../../../../lib/schedulingHours.js";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const venueType = searchParams.get("venueType");
    const termId    = searchParams.get("termId");

    if (!venueType || !termId) {
      return new NextResponse("<p>venueType and termId are required</p>", { status: 400, headers: { "Content-Type": "text/html" } });
    }

    const { data: term } = await supabaseAdmin
      .from("academic_terms")
      .select("id, school_year, semester")
      .eq("id", termId)
      .single();

    const [venues, dayEndTime] = await Promise.all([
      getVenueScheduleData(venueType, termId),
      getDayEndTime(),
    ]);
    const html = buildPreviewHtml({ type: "venue", entities: venues, term, programCode: venueType, dayEndTime });

    return new NextResponse(html, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  } catch (err) {
    console.error("Venue preview error:", err);
    return new NextResponse(`<p>Error: ${err.message}</p>`, { status: 500, headers: { "Content-Type": "text/html" } });
  }
}
