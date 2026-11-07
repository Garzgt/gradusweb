"use server";
import { revalidatePath } from "next/cache";
import { updateEarlyDayCutoffTime } from "../../../../../../lib/schedulingHours";

// Absolute-value setter, not delta-based — the UI picks an exact value
// directly from a dropdown now, rather than stepping toward one with
// +30/-30 buttons (see EarlyStartEarlyEndControl.jsx). Same shape as
// setGenerationStartTime/setGenerationEndTime in generationWindowActions.js.
export async function setEarlyDayCutoffTime(newTime) {
  const result = await updateEarlyDayCutoffTime(newTime);
  if (result.success) revalidatePath("/super-admin/scheduling/setup");
  return result;
}
