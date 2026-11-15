"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../../lib/auditLog";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import {
  createAvailabilitySlot,
  deleteAvailabilitySlot,
  clearTeacherTermAvailability,
  createAvailabilityBreak,
  moveAvailabilityBreak,
  deleteAvailabilityBreak,
  clearTeacherTermBreaks,
  bulkClearTeacherTermBreaks,
  updateTeacherEarlyDayCutoffEnabled,
  bulkUpdateTeachersEarlyDayCutoffEnabled,
  updateTeacherBreakOverrideEnabled,
  bulkUpdateTeachersBreakOverrideEnabled,
} from "../services/availabilityService";

const PATH = "/super-admin/teachers/availability";

async function getTeacherName(teacherId) {
  if (!teacherId) return null;
  const { data } = await supabaseAdmin.from("teachers").select("first_name, last_name").eq("id", teacherId).maybeSingle();
  if (!data) return null;
  return [data.first_name, data.last_name].filter(Boolean).join(" ") || null;
}

async function logAvailabilityEvent(event, metadata) {
  const session = await getSession();
  await writeAuditLog(event, { userId: session?.user?.id ?? null, metadata });
}

export async function createAvailabilitySlotAction(payload) {
  const result = await createAvailabilitySlot(payload);
  if (result.success) {
    const name = await getTeacherName(payload.teacher_id);
    await logAvailabilityEvent("teacher_availability_slot_created", {
      teacher_id: payload.teacher_id,
      teacher_name: name,
      day_of_week: Number(payload.day_of_week),
    });
    revalidatePath(PATH);
  }
  return result;
}

export async function deleteAvailabilitySlotAction(id) {
  const result = await deleteAvailabilitySlot(id);
  if (result.success) {
    const name = await getTeacherName(result.teacherId);
    await logAvailabilityEvent("teacher_availability_slot_deleted", {
      teacher_id: result.teacherId,
      teacher_name: name,
      day_of_week: result.dayOfWeek,
    });
    revalidatePath(PATH);
  }
  return result;
}

export async function clearTeacherTermAvailabilityAction(teacherId, termId) {
  const result = await clearTeacherTermAvailability(teacherId, termId);
  if (result.success) {
    const name = await getTeacherName(teacherId);
    await logAvailabilityEvent("teacher_availability_cleared", { teacher_id: teacherId, teacher_name: name });
    revalidatePath(PATH);
  }
  return result;
}

export async function createAvailabilityBreakAction(payload) {
  const result = await createAvailabilityBreak(payload);
  if (result.success && !result.alreadyExists) {
    const name = await getTeacherName(result.teacherId);
    await logAvailabilityEvent("teacher_break_created", {
      teacher_id: result.teacherId,
      teacher_name: name,
      day_of_week: result.dayOfWeek,
    });
    revalidatePath(PATH);
  } else if (result.success) {
    revalidatePath(PATH);
  }
  return result;
}

// Used by the Teacher Schedule modal's drag feature in Manage (not this
// Availability page's own UI, which only ever adds/deletes breaks) — see
// moveAvailabilityBreak's own comment. revalidatePath still applies so this
// page reflects the change too if an admin happens to have it open. Logged
// regardless of which page triggered it, since the real data change is the
// same either way.
export async function moveAvailabilityBreakAction(id, payload) {
  const result = await moveAvailabilityBreak(id, payload);
  if (result.success) {
    const name = await getTeacherName(result.teacherId);
    await logAvailabilityEvent("teacher_break_moved", {
      teacher_id: result.teacherId,
      teacher_name: name,
      day_of_week: result.dayOfWeek,
    });
    revalidatePath(PATH);
  }
  return result;
}

export async function deleteAvailabilityBreakAction(id) {
  const result = await deleteAvailabilityBreak(id);
  if (result.success) {
    const name = await getTeacherName(result.teacherId);
    await logAvailabilityEvent("teacher_break_deleted", {
      teacher_id: result.teacherId,
      teacher_name: name,
      day_of_week: result.dayOfWeek,
    });
    revalidatePath(PATH);
  }
  return result;
}

export async function clearTeacherTermBreaksAction(teacherId, termId) {
  const result = await clearTeacherTermBreaks(teacherId, termId);
  if (result.success) {
    const name = await getTeacherName(teacherId);
    await logAvailabilityEvent("teacher_breaks_cleared", { teacher_id: teacherId, teacher_name: name });
    revalidatePath(PATH);
  }
  return result;
}

export async function bulkClearTeacherTermBreaksAction(teacherIds, termId) {
  const result = await bulkClearTeacherTermBreaks(teacherIds, termId);
  if (result.success) {
    await logAvailabilityEvent("teacher_breaks_bulk_cleared", { teacher_count: teacherIds?.length ?? 0 });
    revalidatePath(PATH);
  }
  return result;
}

export async function updateTeacherEarlyDayCutoffEnabledAction(teacherId, value) {
  const result = await updateTeacherEarlyDayCutoffEnabled(teacherId, value);
  if (result.success) {
    const name = await getTeacherName(teacherId);
    await logAvailabilityEvent(value ? "teacher_early_day_cutoff_enabled" : "teacher_early_day_cutoff_disabled", {
      teacher_id: teacherId,
      teacher_name: name,
    });
    revalidatePath(PATH);
  }
  return result;
}

export async function bulkUpdateTeachersEarlyDayCutoffEnabledAction(teacherIds, value) {
  const result = await bulkUpdateTeachersEarlyDayCutoffEnabled(teacherIds, value);
  if (result.success) {
    await logAvailabilityEvent(value ? "teacher_early_day_cutoff_bulk_enabled" : "teacher_early_day_cutoff_bulk_disabled", {
      teacher_count: teacherIds?.length ?? 0,
    });
    revalidatePath(PATH);
  }
  return result;
}

export async function updateTeacherBreakOverrideEnabledAction(teacherId, value) {
  const result = await updateTeacherBreakOverrideEnabled(teacherId, value);
  if (result.success) {
    const name = await getTeacherName(teacherId);
    await logAvailabilityEvent(value ? "teacher_break_override_enabled" : "teacher_break_override_disabled", {
      teacher_id: teacherId,
      teacher_name: name,
    });
    revalidatePath(PATH);
  }
  return result;
}

export async function bulkUpdateTeachersBreakOverrideEnabledAction(teacherIds, value) {
  const result = await bulkUpdateTeachersBreakOverrideEnabled(teacherIds, value);
  if (result.success) {
    await logAvailabilityEvent(value ? "teacher_break_override_bulk_enabled" : "teacher_break_override_bulk_disabled", {
      teacher_count: teacherIds?.length ?? 0,
    });
    revalidatePath(PATH);
  }
  return result;
}
