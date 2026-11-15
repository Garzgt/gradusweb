"use server";

import { revalidatePath } from "next/cache";
import { ROLES } from "../../../../../../config/roles";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../../lib/auditLog";
import {
  checkSubjectCodeAvailability,
  createSubject,
  deleteSubject,
  formatSubjectError,
  setSubjectActiveStatus,
  updateSubject,
} from "../services/subjectService";

async function assertSuperAdmin() {
  const session = await getSession();

  if (!session || session.role !== ROLES.SUPER_ADMIN) {
    return {
      success: false,
      message: "Only Super Admin can manage curriculum subjects.",
    };
  }

  return { success: true, session };
}

function revalidateSubjectsRoute() {
  revalidatePath("/super-admin/curriculum/subjects");
}

export async function checkSubjectCodeAvailabilityAction(payload) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  try {
    const result = await checkSubjectCodeAvailability({
      curriculumVersionId: payload?.curriculumVersionId,
      subjectCode: payload?.subjectCode,
      excludeSubjectId: payload?.excludeSubjectId,
    });

    return {
      success: true,
      available: result.available,
      normalizedSubjectCode: result.normalizedSubjectCode,
    };
  } catch (error) {
    console.error("[checkSubjectCodeAvailabilityAction]", error);
    return {
      success: false,
      message: formatSubjectError(error, "Unable to validate subject code."),
    };
  }
}

export async function createSubjectAction(payload) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  try {
    const subject = await createSubject(payload);
    await writeAuditLog("subject_created", {
      userId: guard.session.user.id,
      metadata: { subject_id: subject.id, subject_code: subject.subject_code, title: subject.title },
    });
    revalidateSubjectsRoute();
    return { success: true };
  } catch (error) {
    console.error("[createSubjectAction]", error);
    return {
      success: false,
      message: formatSubjectError(error, "Failed to create subject."),
    };
  }
}

export async function updateSubjectAction(id, payload) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  try {
    const subject = await updateSubject(id, payload);
    await writeAuditLog("subject_updated", {
      userId: guard.session.user.id,
      metadata: { subject_id: id, subject_code: subject.subject_code, title: subject.title },
    });
    revalidateSubjectsRoute();
    return { success: true };
  } catch (error) {
    console.error("[updateSubjectAction]", error);
    return {
      success: false,
      message: formatSubjectError(error, "Failed to update subject."),
    };
  }
}

export async function setSubjectActiveStatusAction(id, isActive) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  try {
    const subject = await setSubjectActiveStatus(id, isActive);
    await writeAuditLog(subject.is_active ? "subject_activated" : "subject_deactivated", {
      userId: guard.session.user.id,
      metadata: { subject_id: id, subject_code: subject.subject_code, title: subject.title },
    });
    revalidateSubjectsRoute();
    return { success: true };
  } catch (error) {
    console.error("[setSubjectActiveStatusAction]", error);
    return {
      success: false,
      message: formatSubjectError(error, "Failed to update subject status."),
    };
  }
}

export async function deleteSubjectAction(id) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  try {
    const subject = await deleteSubject(id);
    await writeAuditLog("subject_deleted", {
      userId: guard.session.user.id,
      metadata: { subject_id: id, subject_code: subject?.subject_code, title: subject?.title },
    });
    revalidateSubjectsRoute();
    return { success: true };
  } catch (error) {
    console.error("[deleteSubjectAction]", error);
    return {
      success: false,
      message: formatSubjectError(error, "Failed to delete subject."),
    };
  }
}