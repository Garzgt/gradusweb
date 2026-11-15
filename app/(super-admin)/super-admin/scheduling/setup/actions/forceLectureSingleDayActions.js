"use server";
import { revalidatePath } from "next/cache";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../../lib/auditLog";
import { updateForceLectureSingleDay } from "../../../../../../lib/schedulingHours";

export async function setForceLectureSingleDay(value) {
  const result = await updateForceLectureSingleDay(value);
  if (result.success) {
    const session = await getSession();
    await writeAuditLog(value ? "scheduling_force_lecture_single_day_enabled" : "scheduling_force_lecture_single_day_disabled", {
      userId: session?.user?.id ?? null,
      metadata: {},
    });
    revalidatePath("/super-admin/scheduling/setup");
  }
  return result;
}
