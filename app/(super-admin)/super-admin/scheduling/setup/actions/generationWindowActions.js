"use server";
import { revalidatePath } from "next/cache";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../../lib/auditLog";
import { updateGenerationDayStartTime, updateGenerationDayEndTime } from "../../../../../../lib/schedulingHours";

// Absolute-value setters, not delta-based — the UI picks an exact value
// directly from a dropdown now, rather than stepping toward one with
// +30/-30 buttons (see GenerationWindowControl.jsx). Same optimistic-
// update-then-revert-on-failure shape SetupForm.jsx already uses for
// setTeachersFollowWindow: the caller applies the new value immediately
// and reverts to its own previous state on failure, so there's no need
// for this action to echo a "revert to" value back — just success/message.

export async function setGenerationStartTime(newStartTime) {
  const result = await updateGenerationDayStartTime(newStartTime);
  if (result.success) {
    const session = await getSession();
    await writeAuditLog("scheduling_generation_start_time_updated", {
      userId: session?.user?.id ?? null,
      metadata: { new_time: newStartTime },
    });
    revalidatePath("/super-admin/scheduling/setup");
  }
  return result;
}

// Mirrors Manage's own setDayEndTime shape (manageActions.js). A
// successful raise here also pulls Manage's own end time up to match (see
// updateGenerationDayEndTime's own comment), and may pull the Early In,
// Early Out cutoff time down to match too — both are returned on success
// so the Setup page can keep its own state in sync.
export async function setGenerationEndTime(newEndTime) {
  const result = await updateGenerationDayEndTime(newEndTime);
  if (result.success) {
    const session = await getSession();
    await writeAuditLog("scheduling_generation_end_time_updated", {
      userId: session?.user?.id ?? null,
      metadata: { new_time: newEndTime },
    });
    revalidatePath("/super-admin/scheduling/setup");
  }
  return result;
}
