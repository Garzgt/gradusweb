import { NextResponse } from "next/server";
import { getVenueScheduleDataByIds } from "../../../../../lib/reports/scheduleData";
import { getSignatories } from "../../../../../lib/reports/signatoriesService";
import { buildVenueScheduleWorkbook } from "../../../../../lib/reports/excelBuilder";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";
import { getTermScheduleDisplayBounds, getGridHourlyView } from "../../../../../lib/schedulingHours.js";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const venueIds = (searchParams.get("venueIds") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    const termId    = searchParams.get("termId");

    if (venueIds.length === 0 || !termId) {
      return NextResponse.json({ error: "venueIds and termId are required" }, { status: 400 });
    }

    const { data: term, error: tErr } = await supabaseAdmin
      .from("academic_terms")
      .select("id, school_year, semester")
      .eq("id", termId)
      .single();
    if (tErr) throw tErr;

    const [venues, displayBounds, signatories, gridHourlyView] = await Promise.all([
      getVenueScheduleDataByIds(venueIds, termId),
      // The real window to display — see getTermScheduleDisplayBounds's
      // own comment.
      getTermScheduleDisplayBounds(termId),
      getSignatories().catch(() => []),
      getGridHourlyView(),
    ]);
    const { dayStartTime, dayEndTime } = displayBounds;
    if (venues.length === 0) {
      return NextResponse.json({ error: "None of the selected rooms could be found." }, { status: 404 });
    }
    const workbook  = await buildVenueScheduleWorkbook(venues, term, dayEndTime, signatories, dayStartTime, gridHourlyView);
    const buffer    = await workbook.xlsx.writeBuffer();

    const sySlug   = (term?.school_year ?? "").replace(/[^A-Za-z0-9]/g, "");
    const filename = venues.length === 1
      ? `venue-schedule-${venues[0].name.replace(/[^A-Za-z0-9]/g, "")}-${sySlug}.xlsx`
      : `venue-schedule-${venues.length}rooms-${sySlug}.xlsx`;

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    console.error("Venue schedule export error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
