"use server";

import { getSession } from "../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../lib/auditLog";
import { setHideAccountManagementNav } from "../../../../../lib/navigationSettings";

// No revalidatePath call needed — every (super-admin) page already reads
// cookies() via requireAdminRole/getSession, which forces that whole route
// tree to render dynamically on every request regardless of cache. The
// client still calls router.refresh() after this resolves so the sidebar
// updates immediately without a full reload.
export async function setHideAccountManagementNavAction(hide) {
  const result = await setHideAccountManagementNav(hide);
  if (result.success) {
    const session = await getSession();
    await writeAuditLog(hide ? "nav_account_management_hidden" : "nav_account_management_shown", {
      userId: session?.user?.id ?? null,
      metadata: {},
    });
  }
  return result;
}
