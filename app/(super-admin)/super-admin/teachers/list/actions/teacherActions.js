"use server";

import { revalidatePath } from "next/cache";
import {
  createTeacher,
  updateTeacher,
  deleteTeacher,
  toggleTeacherActive,
} from "../services/teacherService";

export async function createTeacherAction(payload) {
  try {
    await createTeacher(payload);
    revalidatePath("/super-admin/teachers/list");
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message ?? "Failed to create teacher." };
  }
}

export async function updateTeacherAction(id, payload) {
  try {
    await updateTeacher(id, payload);
    revalidatePath("/super-admin/teachers/list");
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message ?? "Failed to update teacher." };
  }
}

export async function deleteTeacherAction(id) {
  try {
    await deleteTeacher(id);
    revalidatePath("/super-admin/teachers/list");
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message ?? "Failed to delete teacher." };
  }
}

export async function toggleTeacherActiveAction(id, isActive) {
  try {
    await toggleTeacherActive(id, isActive);
    revalidatePath("/super-admin/teachers/list");
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message ?? "Failed to update teacher status." };
  }
}
