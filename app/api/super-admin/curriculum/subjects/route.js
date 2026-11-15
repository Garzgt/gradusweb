import { NextResponse } from "next/server";
import { ROLES } from "../../../../../config/roles";
import { getSession } from "../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../lib/auditLog";
import {
  createSubject,
  formatSubjectError,
  getCurriculumSubjectsPageData,
  parseSubjectSearchParams,
} from "../../../../(super-admin)/super-admin/curriculum/subjects/services/subjectService";

function getErrorStatus(error) {
  if (error?.statusCode) return error.statusCode;

  if (error?.code === "23503" || error?.code === "23505" || error?.code === "23514") {
    return 400;
  }

  return 500;
}

// Returns the session on success instead of discarding it — POST below
// needs the actor's id for the audit log, not just a yes/no gate.
async function requireSuperAdminSession() {
  const session = await getSession();

  if (!session) {
    return { error: NextResponse.json({ message: "Unauthorized." }, { status: 401 }) };
  }

  if (session.role !== ROLES.SUPER_ADMIN) {
    return { error: NextResponse.json({ message: "Forbidden." }, { status: 403 }) };
  }

  return { session };
}

export async function GET(request) {
  const { error: authErr } = await requireSuperAdminSession();
  if (authErr) return authErr;

  try {
    const filters = parseSubjectSearchParams(request.nextUrl.searchParams);
    const data = await getCurriculumSubjectsPageData(filters);
    return NextResponse.json(data);
  } catch (error) {
    console.error("[api/curriculum/subjects][GET]", error);
    return NextResponse.json(
      {
        message: formatSubjectError(error, "Failed to load curriculum subjects."),
      },
      { status: getErrorStatus(error) }
    );
  }
}

export async function POST(request) {
  const { session, error: authErr } = await requireSuperAdminSession();
  if (authErr) return authErr;

  let body;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON body." }, { status: 400 });
  }

  try {
    const subject = await createSubject(body);
    await writeAuditLog("subject_created", {
      userId: session.user.id,
      metadata: { subject_id: subject.id, subject_code: subject.subject_code, title: subject.title },
    });
    return NextResponse.json({ subject }, { status: 201 });
  } catch (error) {
    console.error("[api/curriculum/subjects][POST]", error);
    return NextResponse.json(
      {
        message: formatSubjectError(error, "Failed to create curriculum subject."),
      },
      { status: getErrorStatus(error) }
    );
  }
}
