import { NextResponse } from "next/server";
import { getTeacherScheduleData } from "../../../../../lib/reports/scheduleData";
import { buildTeacherScheduleWorkbook } from "../../../../../lib/reports/excelBuilder";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";
import { getDayEndTime } from "../../../../../lib/schedulingHours.js";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const programId = searchParams.get("programId");
    const termId    = searchParams.get("termId");

    if (!programId || !termId) {
      return NextResponse.json({ error: "programId and termId are required" }, { status: 400 });
    }

    const { data: term, error: tErr } = await supabaseAdmin
      .from("academic_terms")
      .select("id, school_year, semester")
      .eq("id", termId)
      .single();
    if (tErr) throw tErr;

    const { data: program, error: pErr } = await supabaseAdmin
      .from("programs")
      .select("id, code, name")
      .eq("id", programId)
      .single();
    if (pErr) throw pErr;

    const [teachers, dayEndTime] = await Promise.all([
      getTeacherScheduleData(programId, termId),
      getDayEndTime(),
    ]);
    const workbook = await buildTeacherScheduleWorkbook(teachers, term, program?.code ?? "", dayEndTime);
    const buffer   = await workbook.xlsx.writeBuffer();

    const slug     = (program?.code ?? programId).replace(/[^A-Za-z0-9]/g, "");
    const sySlug   = (term?.school_year ?? "").replace(/[^A-Za-z0-9]/g, "");
    const filename = `teacher-schedule-${slug}-${sySlug}.xlsx`;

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
