"use server";

import { revalidatePath } from "next/cache";
import { ROLES } from "../../../../../../config/roles";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import {
  createProgram,
  deleteProgram,
  formatProgramError,
  updateProgram,
} from "../services/programService";

async function assertSuperAdmin() {
  const session = await getSession();

  if (!session || session.role !== ROLES.SUPER_ADMIN) {
    return {
      success: false,
      message: "Only Super Admin can manage programs.",
    };
  }

  return { success: true };
}

export async function createProgramAction(payload) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  try {
    const program = await createProgram(payload);
    revalidatePath("/super-admin/curriculum/programs");
    return { success: true, program };
  } catch (error) {
    console.error("[createProgramAction]", error);
    return {
      success: false,
      message: formatProgramError(error, "Failed to create program."),
    };
  }
}

export async function updateProgramAction(id, payload) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  try {
    const program = await updateProgram(id, payload);
    revalidatePath("/super-admin/curriculum/programs");
    return { success: true, program };
  } catch (error) {
    console.error("[updateProgramAction]", error);
    return {
      success: false,
      message: formatProgramError(error, "Failed to update program."),
    };
  }
}

export async function deleteProgramAction(id) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  try {
    await deleteProgram(id);
    revalidatePath("/super-admin/curriculum/programs");
    return { success: true };
  } catch (error) {
    console.error("[deleteProgramAction]", error);
    return {
      success: false,
      message: formatProgramError(error, "Failed to delete program."),
    };
  }
}
