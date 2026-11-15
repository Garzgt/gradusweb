"use server";
import { revalidatePath } from "next/cache";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../../lib/auditLog";
import { updateIgnoreTeacherWindow } from "../../../../../../lib/schedulingHours";

export async function setTeachersFollowWindow(value) {
  const result = await updateIgnoreTeacherWindow(value);
  if (result.success) {
    const session = await getSession();
    // value true means teachers now follow the generation start/end window
    // instead of their own configured availability (ignore_teacher_window
    // in the DB) — same boolean, UI names it from the opposite perspective.
    await writeAuditLog(value ? "scheduling_teachers_follow_window_enabled" : "scheduling_teachers_follow_window_disabled", {
      userId: session?.user?.id ?? null,
      metadata: {},
    });
    revalidatePath("/super-admin/scheduling/setup");
  }
  return result;
}
