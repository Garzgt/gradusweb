import { NextResponse } from "next/server";
import { ROLES } from "../../../../../config/roles";
import { getSession } from "../../../../../lib/auth/sessionGuard";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";
import { writeAuditLog } from "../../../../../lib/auditLog";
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

async function getProgramCode(programId) {
  if (!programId) return null;
  const { data } = await supabaseAdmin.from("programs").select("code").eq("id", programId).maybeSingle();
  return data?.code ?? null;
}

export async function GET() {
  const { error: authErr } = await requireSuperAdminSession();
  if (authErr) return authErr;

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
  const { session, error: authErr } = await requireSuperAdminSession();
  if (authErr) return authErr;

  let body;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON body." }, { status: 400 });
  }

  try {
    const version = await createVersion(body);
    const programCode = await getProgramCode(version.program_id);
    await writeAuditLog("curriculum_version_created", {
      userId: session.user.id,
      metadata: { version_id: version.id, name: version.name, program_code: programCode },
    });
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
