import { supabaseAdmin } from "../supabaseAdmin";

// profiles.is_owner marks the one super-admin account allowed to manage
// other admin accounts (see system-settings's Users tab and
// app/api/super-admin/user-role-management/admins/route.js) — every super
// admin otherwise has identical access to the rest of the app, this is the
// only thing it gates. Used both to decide whether the Settings page even
// renders the Users tab, and to hard-gate the admins API route itself —
// the page-level hide is not a security boundary on its own.
export async function isUserOwner(userId) {
  if (!userId) return false;
  const { data } = await supabaseAdmin
    .from("profiles")
    .select("is_owner")
    .eq("user_id", userId)
    .maybeSingle();
  return data?.is_owner === true;
}
