import { NextResponse } from "next/server";
import { ROLES } from "../../../../../../config/roles";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../../lib/auditLog";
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

// Returns the session on success instead of discarding it — the mutating
// handlers below need the actor's id for the audit log, not just a yes/no gate.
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

export async function PATCH(request, { params }) {
  const { session, error: authErr } = await requireSuperAdminSession();
  if (authErr) return authErr;

  const { id } = await params;

  let body;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON body." }, { status: 400 });
  }

  try {
    const program = await updateProgram(id, body);
    await writeAuditLog("program_updated", {
      userId: session.user.id,
      metadata: { program_id: id, code: program.code, name: program.name, changes: body },
    });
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
  const { session, error: authErr } = await requireSuperAdminSession();
  if (authErr) return authErr;

  const { id } = await params;

  try {
    const program = await deleteProgram(id);
    await writeAuditLog("program_deleted", {
      userId: session.user.id,
      metadata: { program_id: id, code: program?.code, name: program?.name },
    });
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
