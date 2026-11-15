import { NextResponse } from "next/server";
import { ROLES } from "../../../../../../config/roles";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { writeAuditLog } from "../../../../../../lib/auditLog";
import {
  deleteVersion,
  formatVersionError,
  setVersionActiveStatus,
  updateVersion,
} from "../../../../../(super-admin)/super-admin/curriculum/versions/services/versionService";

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

async function getProgramCode(programId) {
  if (!programId) return null;
  const { data } = await supabaseAdmin.from("programs").select("code").eq("id", programId).maybeSingle();
  return data?.code ?? null;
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
    const shouldToggleOnly =
      Object.prototype.hasOwnProperty.call(body, "is_active") &&
      !Object.prototype.hasOwnProperty.call(body, "name") &&
      !Object.prototype.hasOwnProperty.call(body, "program_id") &&
      !Object.prototype.hasOwnProperty.call(body, "effective_from_term_id");

    const version = shouldToggleOnly
      ? await setVersionActiveStatus(id, body.is_active)
      : await updateVersion(id, body);

    const programCode = await getProgramCode(version.program_id);
    await writeAuditLog(
      shouldToggleOnly
        ? (version.is_active ? "curriculum_version_activated" : "curriculum_version_deactivated")
        : "curriculum_version_updated",
      {
        userId: session.user.id,
        metadata: { version_id: id, name: version.name, program_code: programCode, changes: body },
      }
    );

    return NextResponse.json({ version });
  } catch (error) {
    console.error("[api/curriculum/versions/:id][PATCH]", error);
    return NextResponse.json(
      {
        message: formatVersionError(error, "Failed to update curriculum version."),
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
    const version = await deleteVersion(id);
    const programCode = await getProgramCode(version?.program_id);
    await writeAuditLog("curriculum_version_deleted", {
      userId: session.user.id,
      metadata: { version_id: id, name: version?.name, program_code: programCode },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[api/curriculum/versions/:id][DELETE]", error);
    return NextResponse.json(
      {
        message: formatVersionError(error, "Failed to delete curriculum version."),
      },
      { status: getErrorStatus(error) }
    );
  }
}
