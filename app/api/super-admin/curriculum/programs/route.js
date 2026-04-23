import { NextResponse } from "next/server";
import { ROLES } from "../../../../../config/roles";
import { getSession } from "../../../../../lib/auth/sessionGuard";
import {
  createProgram,
  formatProgramError,
  getPrograms,
} from "../../../../(super-admin)/super-admin/curriculum/programs/services/programService";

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
    const programs = await getPrograms();
    return NextResponse.json({ programs });
  } catch (error) {
    console.error("[api/curriculum/programs][GET]", error);
    return NextResponse.json(
      {
        message: formatProgramError(error, "Failed to load programs."),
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
    const program = await createProgram(body);
    return NextResponse.json({ program }, { status: 201 });
  } catch (error) {
    console.error("[api/curriculum/programs][POST]", error);
    return NextResponse.json(
      {
        message: formatProgramError(error, "Failed to create program."),
      },
      { status: getErrorStatus(error) }
    );
  }
}
