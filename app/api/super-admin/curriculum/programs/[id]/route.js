import { NextResponse } from "next/server";
import { ROLES } from "../../../../../../config/roles";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import {
  deleteProgram,
  formatProgramError,
  updateProgram,
} from "../../../../../(super-admin)/super-admin/curriculum/programs/services/programService";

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

export async function PATCH(request, { params }) {
  const denied = await ensureSuperAdmin();
  if (denied) return denied;

  const { id } = await params;

  let body;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON body." }, { status: 400 });
  }

  try {
    const program = await updateProgram(id, body);
    return NextResponse.json({ program });
  } catch (error) {
    console.error("[api/curriculum/programs/:id][PATCH]", error);
    return NextResponse.json(
      {
        message: formatProgramError(error, "Failed to update program."),
      },
      { status: getErrorStatus(error) }
    );
  }
}

export async function DELETE(_request, { params }) {
  const denied = await ensureSuperAdmin();
  if (denied) return denied;

  const { id } = await params;

  try {
    await deleteProgram(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[api/curriculum/programs/:id][DELETE]", error);
    return NextResponse.json(
      {
        message: formatProgramError(error, "Failed to delete program."),
      },
      { status: getErrorStatus(error) }
    );
  }
}
