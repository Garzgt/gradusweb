"use server";
import { revalidatePath } from "next/cache";
import { createAssignment, deleteAssignment, updateAssignment, getSectionsForCoverage, updateTeacherLoadLimits, createOtherTask, deleteOtherTask } from "../services/assignmentService";

export async function getSectionsForCoverageAction(termId) {
  return getSectionsForCoverage(termId);
}

export async function createAssignmentAction(payload) {
  const result = await createAssignment(payload);
  if (result.success) revalidatePath("/super-admin/teachers/subject-assignments");
  return result;
}

export async function createMultipleAssignmentsAction(teacher_id, subject_ids, term_id) {
  let successCount = 0;
  let skipCount = 0;
  const errors = [];

  for (const subject_id of subject_ids) {
    const result = await createAssignment({ teacher_id, subject_id, term_id });
    if (result.success) {
      successCount++;
    } else if (result.message?.includes("already assigned")) {
      skipCount++;
    } else {
      errors.push(result.message);
    }
  }

  revalidatePath("/super-admin/teachers/subject-assignments");

  if (errors.length > 0 && successCount === 0) {
    return { success: false, message: errors[0] || "Failed to assign subjects." };
  }

  const parts = [];
  if (successCount > 0) parts.push(`${successCount} subject${successCount > 1 ? "s" : ""} assigned`);
  if (skipCount > 0) parts.push(`${skipCount} already assigned`);

  return { success: true, count: successCount, message: parts.join(", ") + "." };
}

export async function deleteAssignmentAction(id) {
  const result = await deleteAssignment(id);
  if (result.success) revalidatePath("/super-admin/teachers/subject-assignments");
  return result;
}

export async function updateAssignmentAction(id, payload) {
  const result = await updateAssignment(id, payload);
  if (result.success) revalidatePath("/super-admin/teachers/subject-assignments");
  return result;
}

export async function updateTeacherLoadLimitsAction(teacherId, payload) {
  const result = await updateTeacherLoadLimits(teacherId, payload);
  if (result.success) revalidatePath("/super-admin/teachers/subject-assignments");
  return result;
}

export async function createOtherTaskAction(payload) {
  const result = await createOtherTask(payload);
  if (result.success) revalidatePath("/super-admin/teachers/subject-assignments");
  return result;
}

export async function deleteOtherTaskAction(id) {
  const result = await deleteOtherTask(id);
  if (result.success) revalidatePath("/super-admin/teachers/subject-assignments");
  return result;
}
