import { NextResponse } from "next/server";
import { getTeacherScheduleDataByIds } from "../../../../../lib/reports/scheduleData";
import { getSignatories } from "../../../../../lib/reports/signatoriesService";
import { buildTeacherScheduleWorkbook } from "../../../../../lib/reports/excelBuilder";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";
import { getTermScheduleDisplayBounds, getGridHourlyView } from "../../../../../lib/schedulingHours.js";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const teacherIds = (searchParams.get("teacherIds") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    const termId      = searchParams.get("termId");

    if (teacherIds.length === 0 || !termId) {
      return NextResponse.json({ error: "teacherIds and termId are required" }, { status: 400 });
    }

    const { data: term, error: tErr } = await supabaseAdmin
      .from("academic_terms")
      .select("id, school_year, semester")
      .eq("id", termId)
      .single();
    if (tErr) throw tErr;

    const [teachers, displayBounds, signatories, gridHourlyView] = await Promise.all([
      getTeacherScheduleDataByIds(teacherIds, termId),
      // The real window to display — reconstructed from the whole term's
      // actual schedule_entries, not the live Generation Start/End Time
      // config and not just these teachers' own narrower range. See
      // getTermScheduleDisplayBounds's own comment.
      getTermScheduleDisplayBounds(termId),
      getSignatories().catch(() => []),
      getGridHourlyView(),
    ]);
    const { dayStartTime, dayEndTime } = displayBounds;
    if (teachers.length === 0) {
      return NextResponse.json({ error: "None of the selected teachers could be found." }, { status: 404 });
    }
    const workbook = await buildTeacherScheduleWorkbook(teachers, term, dayEndTime, signatories, dayStartTime, gridHourlyView);
    const buffer   = await workbook.xlsx.writeBuffer();

    const sySlug   = (term?.school_year ?? "").replace(/[^A-Za-z0-9]/g, "");
    const filename = teachers.length === 1
      ? `teacher-schedule-${teachers[0].last_name.replace(/[^A-Za-z0-9]/g, "")}-${sySlug}.xlsx`
      : `teacher-schedule-${teachers.length}teachers-${sySlug}.xlsx`;

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    console.error("Teacher schedule export error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
