import { NextResponse } from "next/server";
import { ROLES } from "../../../../../config/roles";
import { getSession } from "../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../lib/auditLog";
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

export async function GET() {
  const { error: authErr } = await requireSuperAdminSession();
  if (authErr) return authErr;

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
  const { session, error: authErr } = await requireSuperAdminSession();
  if (authErr) return authErr;

  let body;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON body." }, { status: 400 });
  }

  try {
    const program = await createProgram(body);
    await writeAuditLog("program_created", {
      userId: session.user.id,
      metadata: { program_id: program.id, code: program.code, name: program.name },
    });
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
