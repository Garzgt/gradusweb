import { NextResponse } from "next/server";
import { ROLES } from "../../../../../config/roles";
import { getSession } from "../../../../../lib/auth/sessionGuard";
import {
  createVersion,
  formatVersionError,
  getCurriculumVersionsPageData,
} from "../../../../(super-admin)/super-admin/curriculum/versions/services/versionService";

function getErrorStatus(error) {
  if (error?.statusCode) return error.statusCode;
  if (error?.code === "23505" || error?.code === "23514") return 400;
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

export async function GET() {
  const denied = await ensureSuperAdmin();
  if (denied) return denied;

  try {
    const data = await getCurriculumVersionsPageData();
    return NextResponse.json(data);
  } catch (error) {
    console.error("[api/curriculum/versions][GET]", error);
    return NextResponse.json(
      {
        message: formatVersionError(error, "Failed to load curriculum versions."),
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
    const version = await createVersion(body);
    return NextResponse.json({ version }, { status: 201 });
  } catch (error) {
    console.error("[api/curriculum/versions][POST]", error);
    return NextResponse.json(
      {
        message: formatVersionError(error, "Failed to create curriculum version."),
      },
      { status: getErrorStatus(error) }
    );
  }
}
