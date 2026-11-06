"use server";

import { revalidatePath } from "next/cache";
import {
  createAvailabilitySlot,
  deleteAvailabilitySlot,
  clearTeacherTermAvailability,
  createAvailabilityBreak,
  deleteAvailabilityBreak,
  clearTeacherTermBreaks,
  updateTeacherEarlyDayCutoffEnabled,
  bulkUpdateTeachersEarlyDayCutoffEnabled,
} from "../services/availabilityService";

const PATH = "/super-admin/teachers/availability";

export async function createAvailabilitySlotAction(payload) {
  const result = await createAvailabilitySlot(payload);
  if (result.success) revalidatePath(PATH);
  return result;
}

export async function deleteAvailabilitySlotAction(id) {
  const result = await deleteAvailabilitySlot(id);
  if (result.success) revalidatePath(PATH);
  return result;
}

export async function clearTeacherTermAvailabilityAction(teacherId, termId) {
  const result = await clearTeacherTermAvailability(teacherId, termId);
  if (result.success) revalidatePath(PATH);
  return result;
}

export async function createAvailabilityBreakAction(payload) {
  const result = await createAvailabilityBreak(payload);
  if (result.success) revalidatePath(PATH);
  return result;
}

export async function deleteAvailabilityBreakAction(id) {
  const result = await deleteAvailabilityBreak(id);
  if (result.success) revalidatePath(PATH);
  return result;
}

export async function clearTeacherTermBreaksAction(teacherId, termId) {
  const result = await clearTeacherTermBreaks(teacherId, termId);
  if (result.success) revalidatePath(PATH);
  return result;
}

export async function updateTeacherEarlyDayCutoffEnabledAction(teacherId, value) {
  const result = await updateTeacherEarlyDayCutoffEnabled(teacherId, value);
  if (result.success) revalidatePath(PATH);
  return result;
}

export async function bulkUpdateTeachersEarlyDayCutoffEnabledAction(teacherIds, value) {
  const result = await bulkUpdateTeachersEarlyDayCutoffEnabled(teacherIds, value);
  if (result.success) revalidatePath(PATH);
  return result;
}
