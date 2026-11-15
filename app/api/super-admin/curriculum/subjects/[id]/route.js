import { NextResponse } from "next/server";
import { ROLES } from "../../../../../../config/roles";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../../lib/auditLog";
import {
  deleteSubject,
  formatSubjectError,
  setSubjectActiveStatus,
  updateSubject,
} from "../../../../../(super-admin)/super-admin/curriculum/subjects/services/subjectService";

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
    const shouldToggleOnly =
      Object.prototype.hasOwnProperty.call(body, "is_active") &&
      !Object.prototype.hasOwnProperty.call(body, "subject_code") &&
      !Object.prototype.hasOwnProperty.call(body, "title") &&
      !Object.prototype.hasOwnProperty.call(body, "curriculum_version_id");

    const subject = shouldToggleOnly
      ? await setSubjectActiveStatus(id, body.is_active)
      : await updateSubject(id, body);

    await writeAuditLog(
      shouldToggleOnly
        ? (subject.is_active ? "subject_activated" : "subject_deactivated")
        : "subject_updated",
      {
        userId: session.user.id,
        metadata: { subject_id: id, subject_code: subject.subject_code, title: subject.title },
      }
    );

    return NextResponse.json({ subject });
  } catch (error) {
    console.error("[api/curriculum/subjects/:id][PATCH]", error);
    return NextResponse.json(
      {
        message: formatSubjectError(error, "Failed to update curriculum subject."),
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
    const subject = await deleteSubject(id);
    await writeAuditLog("subject_deleted", {
      userId: session.user.id,
      metadata: { subject_id: id, subject_code: subject?.subject_code, title: subject?.title },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[api/curriculum/subjects/:id][DELETE]", error);
    return NextResponse.json(
      {
        message: formatSubjectError(error, "Failed to delete curriculum subject."),
      },
      { status: getErrorStatus(error) }
    );
  }
}