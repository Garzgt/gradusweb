"use server";
import { revalidatePath } from "next/cache";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../../lib/auditLog";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { createAssignment, deleteAssignment, updateAssignment, getSectionsForCoverage, updateTeacherLoadLimits, createOtherTask, deleteOtherTask } from "../services/assignmentService";

const PATH = "/super-admin/teachers/subject-assignments";

async function getTeacherName(teacherId) {
  if (!teacherId) return null;
  const { data } = await supabaseAdmin.from("teachers").select("first_name, last_name").eq("id", teacherId).maybeSingle();
  if (!data) return null;
  return [data.first_name, data.last_name].filter(Boolean).join(" ") || null;
}

async function getSubjectCode(subjectId) {
  if (!subjectId) return null;
  const { data } = await supabaseAdmin.from("subjects").select("subject_code").eq("id", subjectId).maybeSingle();
  return data?.subject_code ?? null;
}

async function logAssignmentEvent(event, metadata) {
  const session = await getSession();
  await writeAuditLog(event, { userId: session?.user?.id ?? null, metadata });
}

export async function getSectionsForCoverageAction(termId) {
  return getSectionsForCoverage(termId);
}

export async function createAssignmentAction(payload) {
  const result = await createAssignment(payload);
  if (result.success) {
    const [teacherName, subjectCode] = await Promise.all([
      getTeacherName(payload.teacher_id),
      getSubjectCode(payload.subject_id),
    ]);
    await logAssignmentEvent("teacher_subject_assignment_created", {
      teacher_id: payload.teacher_id,
      teacher_name: teacherName,
      subject_code: subjectCode,
    });
    revalidatePath(PATH);
  }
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

  if (successCount > 0) {
    const teacherName = await getTeacherName(teacher_id);
    await logAssignmentEvent("teacher_subject_assignments_bulk_created", {
      teacher_id,
      teacher_name: teacherName,
      assigned_count: successCount,
    });
  }

  revalidatePath(PATH);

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
  if (result.success) {
    const [teacherName, subjectCode] = await Promise.all([
      getTeacherName(result.teacherId),
      getSubjectCode(result.subjectId),
    ]);
    await logAssignmentEvent("teacher_subject_assignment_deleted", {
      teacher_id: result.teacherId,
      teacher_name: teacherName,
      subject_code: subjectCode,
    });
    revalidatePath(PATH);
  }
  return result;
}

export async function updateAssignmentAction(id, payload) {
  const result = await updateAssignment(id, payload);
  if (result.success && (result.teacherId || result.subjectId)) {
    const [teacherName, subjectCode] = await Promise.all([
      getTeacherName(result.teacherId),
      getSubjectCode(result.subjectId),
    ]);
    await logAssignmentEvent("teacher_subject_assignment_updated", {
      teacher_id: result.teacherId,
      teacher_name: teacherName,
      subject_code: subjectCode,
      changes: payload,
    });
    revalidatePath(PATH);
  } else if (result.success) {
    revalidatePath(PATH);
  }
  return result;
}

export async function updateTeacherLoadLimitsAction(teacherId, payload) {
  const result = await updateTeacherLoadLimits(teacherId, payload);
  if (result.success) {
    const teacherName = await getTeacherName(teacherId);
    await logAssignmentEvent("teacher_load_limits_updated", {
      teacher_id: teacherId,
      teacher_name: teacherName,
      changes: payload,
    });
    revalidatePath(PATH);
  }
  return result;
}

export async function createOtherTaskAction(payload) {
  const result = await createOtherTask(payload);
  if (result.success) {
    const teacherName = await getTeacherName(payload.teacher_id);
    await logAssignmentEvent("teacher_other_task_created", {
      teacher_id: payload.teacher_id,
      teacher_name: teacherName,
      task_name: payload.task_name,
      hours_per_week: payload.hours_per_week,
    });
    revalidatePath(PATH);
  }
  return result;
}

export async function deleteOtherTaskAction(id) {
  const result = await deleteOtherTask(id);
  if (result.success) {
    const teacherName = await getTeacherName(result.teacherId);
    await logAssignmentEvent("teacher_other_task_deleted", {
      teacher_id: result.teacherId,
      teacher_name: teacherName,
      task_name: result.taskName,
    });
    revalidatePath(PATH);
  }
  return result;
}
