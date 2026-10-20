import { NextResponse } from "next/server";
import { getTeacherScheduleData } from "../../../../../../lib/reports/scheduleData";
import { buildPreviewHtml } from "../../../../../../lib/reports/htmlBuilder";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { getDayEndTime } from "../../../../../../lib/schedulingHours.js";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const programId = searchParams.get("programId");
    const termId    = searchParams.get("termId");

    if (!programId || !termId) {
      return new NextResponse("<p>programId and termId are required</p>", { status: 400, headers: { "Content-Type": "text/html" } });
    }

    const [{ data: term }, { data: program }] = await Promise.all([
      supabaseAdmin.from("academic_terms").select("id, school_year, semester").eq("id", termId).single(),
      supabaseAdmin.from("programs").select("id, code, name").eq("id", programId).single(),
    ]);

    const [teachers, dayEndTime] = await Promise.all([
      getTeacherScheduleData(programId, termId),
      getDayEndTime(),
    ]);
    const html = buildPreviewHtml({ type: "teacher", entities: teachers, term, programCode: program?.code, dayEndTime });

    return new NextResponse(html, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  } catch (err) {
    console.error("Teacher preview error:", err);
    return new NextResponse(`<p>Error: ${err.message}</p>`, { status: 500, headers: { "Content-Type": "text/html" } });
  }
}
