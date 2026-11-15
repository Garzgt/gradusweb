"use server";

import { setHideAccountManagementNav } from "../../../../../lib/navigationSettings";

// No revalidatePath call needed — every (super-admin) page already reads
// cookies() via requireAdminRole/getSession, which forces that whole route
// tree to render dynamically on every request regardless of cache. The
// client still calls router.refresh() after this resolves so the sidebar
// updates immediately without a full reload.
export async function setHideAccountManagementNavAction(hide) {
  return setHideAccountManagementNav(hide);
}
