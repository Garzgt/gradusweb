import { NextResponse } from "next/server";
import { getSectionScheduleDataByIds } from "../../../../../lib/reports/scheduleData";
import { getSignatories } from "../../../../../lib/reports/signatoriesService";
import { buildSectionScheduleWorkbook } from "../../../../../lib/reports/excelBuilder";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";
import { getTermScheduleDisplayBounds, getGridHourlyView } from "../../../../../lib/schedulingHours.js";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const sectionIds = (searchParams.get("sectionIds") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    const termId      = searchParams.get("termId");

    if (sectionIds.length === 0 || !termId) {
      return NextResponse.json({ error: "sectionIds and termId are required" }, { status: 400 });
    }

    const { data: term, error: tErr } = await supabaseAdmin
      .from("academic_terms")
      .select("id, school_year, semester")
      .eq("id", termId)
      .single();
    if (tErr) throw tErr;

    const [sections, displayBounds, signatories, gridHourlyView] = await Promise.all([
      getSectionScheduleDataByIds(sectionIds, termId),
      // The real window to display — see getTermScheduleDisplayBounds's
      // own comment.
      getTermScheduleDisplayBounds(termId),
      getSignatories().catch(() => []),
      getGridHourlyView(),
    ]);
    const { dayStartTime, dayEndTime } = displayBounds;
    if (sections.length === 0) {
      return NextResponse.json({ error: "None of the selected sections could be found for this term." }, { status: 404 });
    }
    const workbook  = await buildSectionScheduleWorkbook(sections, term, dayEndTime, signatories, dayStartTime, gridHourlyView);
    const buffer    = await workbook.xlsx.writeBuffer();

    const sySlug   = (term?.school_year ?? "").replace(/[^A-Za-z0-9]/g, "");
    const filename = sections.length === 1
      ? `section-schedule-${sections[0].section_code.replace(/[^A-Za-z0-9]/g, "")}-${sySlug}.xlsx`
      : `section-schedule-${sections.length}sections-${sySlug}.xlsx`;

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    console.error("Section schedule export error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
