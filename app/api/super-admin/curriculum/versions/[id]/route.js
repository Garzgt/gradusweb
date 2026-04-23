import { NextResponse } from "next/server";
import { ROLES } from "../../../../../../config/roles";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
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
      !Object.prototype.hasOwnProperty.call(body, "name") &&
      !Object.prototype.hasOwnProperty.call(body, "program_id") &&
      !Object.prototype.hasOwnProperty.call(body, "effective_from_term_id");

    const version = shouldToggleOnly
      ? await setVersionActiveStatus(id, body.is_active)
      : await updateVersion(id, body);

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
  const denied = await ensureSuperAdmin();
  if (denied) return denied;

  const { id } = await params;

  try {
    await deleteVersion(id);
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
