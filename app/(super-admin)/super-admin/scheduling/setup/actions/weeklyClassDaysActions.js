"use server";
import { revalidatePath } from "next/cache";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../../lib/auditLog";
import { saveWeeklyClassDayCaps } from "../services/weeklyClassDaysService";

export async function saveWeeklyClassDayCapsAction(termId, weeklyDays) {
  const result = await saveWeeklyClassDayCaps(termId, weeklyDays);
  if (result.success) {
    const session = await getSession();
    const configuredCells = Object.values(weeklyDays || {}).reduce(
      (sum, yearMap) => sum + Object.keys(yearMap || {}).length,
      0
    );
    await writeAuditLog("weekly_class_days_updated", {
      userId: session?.user?.id ?? null,
      metadata: { term_id: termId, configured_cells: configuredCells },
    });
    revalidatePath("/super-admin/scheduling/setup");
  }
  return result;
}
