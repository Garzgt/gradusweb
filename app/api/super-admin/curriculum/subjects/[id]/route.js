import { NextResponse } from "next/server";
import { ROLES } from "../../../../../../config/roles";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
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
    const shouldToggleOnly =
      Object.prototype.hasOwnProperty.call(body, "is_active") &&
      !Object.prototype.hasOwnProperty.call(body, "subject_code") &&
      !Object.prototype.hasOwnProperty.call(body, "title") &&
      !Object.prototype.hasOwnProperty.call(body, "curriculum_version_id");

    const subject = shouldToggleOnly
      ? await setSubjectActiveStatus(id, body.is_active)
      : await updateSubject(id, body);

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
  const denied = await ensureSuperAdmin();
  if (denied) return denied;

  const { id } = await params;

  try {
    await deleteSubject(id);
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