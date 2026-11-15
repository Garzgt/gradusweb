"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../../lib/auditLog";
import {
  createTeacher,
  updateTeacher,
  deleteTeacher,
  toggleTeacherActive,
} from "../services/teacherService";

function teacherName(t) {
  return [t?.first_name, t?.last_name].filter(Boolean).join(" ") || t?.employee_no || null;
}

export async function createTeacherAction(payload) {
  try {
    const teacher = await createTeacher(payload);
    const session = await getSession();
    await writeAuditLog("teacher_record_created", {
      userId: session?.user?.id ?? null,
      metadata: { teacher_id: teacher.id, name: teacherName(teacher), employee_no: teacher.employee_no },
    });
    revalidatePath("/super-admin/teachers/list");
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message ?? "Failed to create teacher." };
  }
}

export async function updateTeacherAction(id, payload) {
  try {
    const teacher = await updateTeacher(id, payload);
    const session = await getSession();
    await writeAuditLog("teacher_record_updated", {
      userId: session?.user?.id ?? null,
      metadata: { teacher_id: id, name: teacherName(teacher), employee_no: teacher.employee_no },
    });
    revalidatePath("/super-admin/teachers/list");
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message ?? "Failed to update teacher." };
  }
}

export async function deleteTeacherAction(id) {
  try {
    const teacher = await deleteTeacher(id);
    const session = await getSession();
    await writeAuditLog("teacher_record_deleted", {
      userId: session?.user?.id ?? null,
      metadata: { teacher_id: id, name: teacherName(teacher), employee_no: teacher?.employee_no },
    });
    revalidatePath("/super-admin/teachers/list");
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message ?? "Failed to delete teacher." };
  }
}

export async function toggleTeacherActiveAction(id, isActive) {
  try {
    const teacher = await toggleTeacherActive(id, isActive);
    const session = await getSession();
    await writeAuditLog(isActive ? "teacher_record_activated" : "teacher_record_deactivated", {
      userId: session?.user?.id ?? null,
      metadata: { teacher_id: id, name: teacherName(teacher), employee_no: teacher?.employee_no },
    });
    revalidatePath("/super-admin/teachers/list");
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message ?? "Failed to update teacher status." };
  }
}
