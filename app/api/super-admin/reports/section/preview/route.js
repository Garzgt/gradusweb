import { NextResponse } from "next/server";
import { getSectionScheduleData } from "../../../../../../lib/reports/scheduleData";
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

    const [sections, dayEndTime] = await Promise.all([
      getSectionScheduleData(programId, termId),
      getDayEndTime(),
    ]);
    const html = buildPreviewHtml({ type: "section", entities: sections, term, programCode: program?.code, dayEndTime });

    return new NextResponse(html, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  } catch (err) {
    console.error("Section preview error:", err);
    return new NextResponse(`<p>Error: ${err.message}</p>`, { status: 500, headers: { "Content-Type": "text/html" } });
  }
}
