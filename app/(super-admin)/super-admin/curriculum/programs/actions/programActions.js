"use server";

import { revalidatePath } from "next/cache";
import { ROLES } from "../../../../../../config/roles";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { writeAuditLog } from "../../../../../../lib/auditLog";
import {
  createProgram,
  deleteProgram,
  formatProgramError,
  updateProgram,
} from "../services/programService";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_IMAGE_SIZE = 2 * 1024 * 1024;

async function assertSuperAdmin() {
  const session = await getSession();

  if (!session || session.role !== ROLES.SUPER_ADMIN) {
    return {
      success: false,
      message: "Only Super Admin can manage programs.",
    };
  }

  return { success: true, session };
}

export async function uploadProgramLogoAction(formData) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  try {
    const file = formData.get("file");
    if (!file || typeof file === "string") {
      return { success: false, message: "No file provided." };
    }
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return { success: false, message: "Only JPEG, PNG, WebP, or GIF images are allowed." };
    }
    if (file.size > MAX_IMAGE_SIZE) {
      return { success: false, message: "Image must be smaller than 2MB." };
    }

    const ext = file.name.split(".").pop().toLowerCase() || "jpg";
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const bytes = await file.arrayBuffer();

    const { data, error } = await supabaseAdmin.storage
      .from("program-logos")
      .upload(fileName, Buffer.from(bytes), {
        contentType: file.type,
        upsert: false,
      });

    if (error) return { success: false, message: error.message };

    const { data: { publicUrl } } = supabaseAdmin.storage
      .from("program-logos")
      .getPublicUrl(data.path);

    return { success: true, url: publicUrl };
  } catch (err) {
    console.error("[uploadProgramLogoAction]", err);
    return { success: false, message: "Failed to upload logo." };
  }
}

export async function createProgramAction(payload) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  try {
    const program = await createProgram(payload);
    await writeAuditLog("program_created", {
      userId: guard.session.user.id,
      metadata: { program_id: program.id, code: program.code, name: program.name },
    });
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
    await writeAuditLog("program_updated", {
      userId: guard.session.user.id,
      metadata: { program_id: id, code: program.code, name: program.name, changes: payload },
    });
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
    const program = await deleteProgram(id);
    await writeAuditLog("program_deleted", {
      userId: guard.session.user.id,
      metadata: { program_id: id, code: program?.code, name: program?.name },
    });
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
