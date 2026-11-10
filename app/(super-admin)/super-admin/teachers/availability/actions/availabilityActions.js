"use server";

import { revalidatePath } from "next/cache";
import {
  createAvailabilitySlot,
  deleteAvailabilitySlot,
  clearTeacherTermAvailability,
  createAvailabilityBreak,
  moveAvailabilityBreak,
  deleteAvailabilityBreak,
  clearAvailabilityBreaksForDay,
  clearTeacherTermBreaks,
  bulkClearTeacherTermBreaks,
  updateTeacherEarlyDayCutoffEnabled,
  bulkUpdateTeachersEarlyDayCutoffEnabled,
  updateTeacherBreakOverrideEnabled,
  bulkUpdateTeachersBreakOverrideEnabled,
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

// Used by the Teacher Schedule modal's drag feature in Manage (not this
// Availability page's own UI, which only ever adds/deletes breaks) — see
// moveAvailabilityBreak's own comment. revalidatePath still applies so this
// page reflects the change too if an admin happens to have it open.
export async function moveAvailabilityBreakAction(id, payload) {
  const result = await moveAvailabilityBreak(id, payload);
  if (result.success) revalidatePath(PATH);
  return result;
}

export async function deleteAvailabilityBreakAction(id) {
  const result = await deleteAvailabilityBreak(id);
  if (result.success) revalidatePath(PATH);
  return result;
}

// Used by the Teacher Schedule modal's day-header "–" button in Manage (not
// this Availability page's own UI) — see clearAvailabilityBreaksForDay's own
// comment.
export async function clearAvailabilityBreaksForDayAction(availabilityId) {
  const result = await clearAvailabilityBreaksForDay(availabilityId);
  if (result.success) revalidatePath(PATH);
  return result;
}

export async function clearTeacherTermBreaksAction(teacherId, termId) {
  const result = await clearTeacherTermBreaks(teacherId, termId);
  if (result.success) revalidatePath(PATH);
  return result;
}

export async function bulkClearTeacherTermBreaksAction(teacherIds, termId) {
  const result = await bulkClearTeacherTermBreaks(teacherIds, termId);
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

export async function updateTeacherBreakOverrideEnabledAction(teacherId, value) {
  const result = await updateTeacherBreakOverrideEnabled(teacherId, value);
  if (result.success) revalidatePath(PATH);
  return result;
}

export async function bulkUpdateTeachersBreakOverrideEnabledAction(teacherIds, value) {
  const result = await bulkUpdateTeachersBreakOverrideEnabled(teacherIds, value);
  if (result.success) revalidatePath(PATH);
  return result;
}
