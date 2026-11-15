"use server";

import { revalidatePath } from "next/cache";
import { ROLES } from "../../../../../../config/roles";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { writeAuditLog } from "../../../../../../lib/auditLog";
import {
  createSignatory,
  updateSignatory,
  deleteSignatory,
  moveSignatory,
} from "../../../../../../lib/reports/signatoriesService";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_IMAGE_SIZE = 2 * 1024 * 1024;
const PATH = "/super-admin/reports/print-export";

async function assertSuperAdmin() {
  const session = await getSession();
  if (!session || session.role !== ROLES.SUPER_ADMIN) {
    return { success: false, message: "Only Super Admin can manage signatories." };
  }
  return { success: true, session };
}

export async function uploadSignatorySignatureAction(formData) {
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

    const ext = file.name.split(".").pop().toLowerCase() || "png";
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const bytes = await file.arrayBuffer();

    const { data, error } = await supabaseAdmin.storage
      .from("signatory-signatures")
      .upload(fileName, Buffer.from(bytes), {
        contentType: file.type,
        upsert: false,
      });

    if (error) return { success: false, message: error.message };

    const { data: { publicUrl } } = supabaseAdmin.storage
      .from("signatory-signatures")
      .getPublicUrl(data.path);

    return { success: true, url: publicUrl };
  } catch (err) {
    console.error("[uploadSignatorySignatureAction]", err);
    return { success: false, message: "Failed to upload signature." };
  }
}

export async function createSignatoryAction(payload) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  if (!payload?.name?.trim()) return { success: false, message: "Name is required." };
  if (!payload?.label?.trim()) return { success: false, message: "Label is required." };

  try {
    const signatory = await createSignatory(payload);
    await writeAuditLog("report_signatory_created", {
      userId: guard.session.user.id,
      metadata: { signatory_id: signatory.id, name: signatory.name, label: signatory.label },
    });
    revalidatePath(PATH);
    return { success: true, signatory };
  } catch (error) {
    console.error("[createSignatoryAction]", error);
    return { success: false, message: error.message || "Failed to add signatory." };
  }
}

export async function updateSignatoryAction(id, payload) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  if (payload?.name !== undefined && !payload.name.trim()) {
    return { success: false, message: "Name is required." };
  }
  if (payload?.label !== undefined && !payload.label.trim()) {
    return { success: false, message: "Label is required." };
  }

  try {
    const signatory = await updateSignatory(id, payload);
    await writeAuditLog("report_signatory_updated", {
      userId: guard.session.user.id,
      metadata: { signatory_id: id, name: signatory.name, label: signatory.label },
    });
    revalidatePath(PATH);
    return { success: true, signatory };
  } catch (error) {
    console.error("[updateSignatoryAction]", error);
    return { success: false, message: error.message || "Failed to update signatory." };
  }
}

export async function deleteSignatoryAction(id) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  try {
    const signatory = await deleteSignatory(id);
    await writeAuditLog("report_signatory_deleted", {
      userId: guard.session.user.id,
      metadata: { signatory_id: id, name: signatory?.name, label: signatory?.label },
    });
    revalidatePath(PATH);
    return { success: true };
  } catch (error) {
    console.error("[deleteSignatoryAction]", error);
    return { success: false, message: error.message || "Failed to delete signatory." };
  }
}

export async function moveSignatoryAction(id, direction) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  try {
    const result = await moveSignatory(id, direction);
    if (result?.moved) {
      await writeAuditLog("report_signatory_reordered", {
        userId: guard.session.user.id,
        metadata: { signatory_id: id, name: result.name, direction },
      });
    }
    revalidatePath(PATH);
    return { success: true };
  } catch (error) {
    console.error("[moveSignatoryAction]", error);
    return { success: false, message: error.message || "Failed to reorder signatory." };
  }
}
