import { NextResponse } from "next/server";
import { getVenueScheduleData, VENUE_TYPE_LABEL } from "../../../../../lib/reports/scheduleData";
import { buildVenueScheduleWorkbook } from "../../../../../lib/reports/excelBuilder";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";
import { getDayEndTime } from "../../../../../lib/schedulingHours.js";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const venueType = searchParams.get("venueType");
    const termId    = searchParams.get("termId");

    if (!venueType || !termId) {
      return NextResponse.json({ error: "venueType and termId are required" }, { status: 400 });
    }

    const { data: term, error: tErr } = await supabaseAdmin
      .from("academic_terms")
      .select("id, school_year, semester")
      .eq("id", termId)
      .single();
    if (tErr) throw tErr;

    const typeLabel = VENUE_TYPE_LABEL[venueType] ?? venueType;
    const [venues, dayEndTime] = await Promise.all([
      getVenueScheduleData(venueType, termId),
      getDayEndTime(),
    ]);
    const workbook  = await buildVenueScheduleWorkbook(venues, term, typeLabel, dayEndTime);
    const buffer    = await workbook.xlsx.writeBuffer();

    const slug     = venueType.replace(/[^A-Za-z0-9]/g, "_");
    const sySlug   = (term?.school_year ?? "").replace(/[^A-Za-z0-9]/g, "");
    const filename = `venue-schedule-${slug}-${sySlug}.xlsx`;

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
