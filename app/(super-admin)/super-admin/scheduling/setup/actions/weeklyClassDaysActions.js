"use server";
import { revalidatePath } from "next/cache";
import { saveWeeklyClassDayCaps } from "../services/weeklyClassDaysService";

export async function saveWeeklyClassDayCapsAction(termId, weeklyDays) {
  const result = await saveWeeklyClassDayCaps(termId, weeklyDays);
  if (result.success) revalidatePath("/super-admin/scheduling/setup");
  return result;
}
