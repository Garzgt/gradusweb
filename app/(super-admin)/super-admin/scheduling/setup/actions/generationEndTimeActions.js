"use server";
import { revalidatePath } from "next/cache";
import { getGenerationDayEndTime, updateGenerationDayEndTime } from "../../../../../../lib/schedulingHours";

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

// Mirrors Manage's own adjustDayEndTime (manageActions.js) exactly — same
// step-by-delta shape, just against the generation boundary instead of
// Manage's display window. A successful raise here also pulls Manage's own
// end time up to match (see updateGenerationDayEndTime's own comment), so
// the returned dayEndTime reflects whatever Manage's setting now actually
// is, not just the generation value.
export async function adjustGenerationEndTime(deltaMinutes) {
  const current = await getGenerationDayEndTime();
  const newEndTime = addMins(current, deltaMinutes);
  const result = await updateGenerationDayEndTime(newEndTime);
  if (result.success) revalidatePath("/super-admin/scheduling/setup");
  return {
    ...result,
    generationEndTime: result.success ? newEndTime : current,
    dayEndTime: result.success ? result.dayEndTime : undefined,
  };
}
