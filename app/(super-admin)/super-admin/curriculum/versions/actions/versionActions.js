"use server";

import { revalidatePath } from "next/cache";
import { ROLES } from "../../../../../../config/roles";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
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

  return { success: true };
}

export async function createVersionAction(payload) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  try {
    await createVersion(payload);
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
    await updateVersion(id, payload);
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
    await setVersionActiveStatus(id, isActive);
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
    await deleteVersion(id);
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
