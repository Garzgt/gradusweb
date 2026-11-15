"use server";
import { revalidatePath } from "next/cache";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../../lib/auditLog";
import { updateHourlyStartsOnly } from "../../../../../../lib/schedulingHours";

export async function setHourlyStartsOnly(value) {
  const result = await updateHourlyStartsOnly(value);
  if (result.success) {
    const session = await getSession();
    await writeAuditLog(value ? "scheduling_hourly_starts_only_enabled" : "scheduling_hourly_starts_only_disabled", {
      userId: session?.user?.id ?? null,
      metadata: {},
    });
    revalidatePath("/super-admin/scheduling/setup");
  }
  return result;
}
