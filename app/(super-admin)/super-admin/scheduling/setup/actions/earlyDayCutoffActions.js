"use server";
import { revalidatePath } from "next/cache";
import { getEarlyDayCutoffTime, updateEarlyDayCutoffEnabled, updateEarlyDayCutoffTime } from "../../../../../../lib/schedulingHours";

function toMins(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}
function addMins(timeStr, mins) {
  const total = toMins(timeStr) + mins;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export async function setEarlyDayCutoffEnabled(value) {
  const result = await updateEarlyDayCutoffEnabled(value);
  if (result.success) revalidatePath("/super-admin/scheduling/setup");
  return result;
}

export async function adjustEarlyDayCutoffTime(deltaMinutes) {
  const current = await getEarlyDayCutoffTime();
  const requested = addMins(current, deltaMinutes);
  const result = await updateEarlyDayCutoffTime(requested);
  if (result.success) revalidatePath("/super-admin/scheduling/setup");
  return { ...result, earlyDayCutoffTime: result.success ? result.earlyDayCutoffTime : current };
}
