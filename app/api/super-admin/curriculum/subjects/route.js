import { NextResponse } from "next/server";
import { ROLES } from "../../../../../config/roles";
import { getSession } from "../../../../../lib/auth/sessionGuard";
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

async function ensureSuperAdmin() {
  const session = await getSession();

  if (!session) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }

  if (session.role !== ROLES.SUPER_ADMIN) {
    return NextResponse.json({ message: "Forbidden." }, { status: 403 });
  }

  return null;
}

export async function GET(request) {
  const denied = await ensureSuperAdmin();
  if (denied) return denied;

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
  const denied = await ensureSuperAdmin();
  if (denied) return denied;

  let body;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON body." }, { status: 400 });
  }

  try {
    const subject = await createSubject(body);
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
