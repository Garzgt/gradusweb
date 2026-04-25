"use server";

import { revalidatePath } from "next/cache";
import {
  createAvailabilitySlot,
  deleteAvailabilitySlot,
  clearTeacherTermAvailability,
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
