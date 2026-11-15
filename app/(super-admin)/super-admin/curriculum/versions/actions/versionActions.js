"use server";

import { revalidatePath } from "next/cache";
import { ROLES } from "../../../../../../config/roles";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { writeAuditLog } from "../../../../../../lib/auditLog";
import {
  createVersion,
  deleteVersion,
  formatVersionError,
  setVersionActiveStatus,
  updateVersion,
} from "../services/versionService";

async function assertSuperAdmin() {
  const session = await getSession();

  if (!session || session.role !== ROLES.SUPER_ADMIN) {
    return {
      success: false,
      message: "Only Super Admin can manage curriculum versions.",
    };
  }

  return { success: true, session };
}

// Versions only carry program_id, not the program's code — fetched
// separately so the audit sentence can read "for BSIT" instead of a raw id.
async function getProgramCode(programId) {
  if (!programId) return null;
  const { data } = await supabaseAdmin.from("programs").select("code").eq("id", programId).maybeSingle();
  return data?.code ?? null;
}

export async function createVersionAction(payload) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  try {
    const version = await createVersion(payload);
    const programCode = await getProgramCode(version.program_id);
    await writeAuditLog("curriculum_version_created", {
      userId: guard.session.user.id,
      metadata: { version_id: version.id, name: version.name, program_code: programCode },
    });
    revalidatePath("/super-admin/curriculum/versions");
    return { success: true };
  } catch (error) {
    console.error("[createVersionAction]", error);
    return {
      success: false,
      message: formatVersionError(error, "Failed to create curriculum version."),
    };
  }
}

export async function updateVersionAction(id, payload) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  try {
    const version = await updateVersion(id, payload);
    const programCode = await getProgramCode(version.program_id);
    await writeAuditLog("curriculum_version_updated", {
      userId: guard.session.user.id,
      metadata: { version_id: id, name: version.name, program_code: programCode, changes: payload },
    });
    revalidatePath("/super-admin/curriculum/versions");
    return { success: true };
  } catch (error) {
    console.error("[updateVersionAction]", error);
    return {
      success: false,
      message: formatVersionError(error, "Failed to update curriculum version."),
    };
  }
}

export async function setVersionActiveStatusAction(id, isActive) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  try {
    const version = await setVersionActiveStatus(id, isActive);
    const programCode = await getProgramCode(version.program_id);
    await writeAuditLog(version.is_active ? "curriculum_version_activated" : "curriculum_version_deactivated", {
      userId: guard.session.user.id,
      metadata: { version_id: id, name: version.name, program_code: programCode },
    });
    revalidatePath("/super-admin/curriculum/versions");
    return { success: true };
  } catch (error) {
    console.error("[setVersionActiveStatusAction]", error);
    return {
      success: false,
      message: formatVersionError(error, "Failed to update version status."),
    };
  }
}

export async function deleteVersionAction(id) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  try {
    const version = await deleteVersion(id);
    const programCode = await getProgramCode(version?.program_id);
    await writeAuditLog("curriculum_version_deleted", {
      userId: guard.session.user.id,
      metadata: { version_id: id, name: version?.name, program_code: programCode },
    });
    revalidatePath("/super-admin/curriculum/versions");
    return { success: true };
  } catch (error) {
    console.error("[deleteVersionAction]", error);
    return {
      success: false,
      message: formatVersionError(error, "Failed to delete curriculum version."),
    };
  }
}
