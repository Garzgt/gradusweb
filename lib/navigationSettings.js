import { supabaseAdmin } from "./supabaseAdmin";

// Single-row table (navigation_settings) holding shared sidebar-visibility
// toggles — not per-admin, per the owner's explicit choice: hiding "Account
// Management" (teacher/student accounts, which really belong to the
// separate Desktop/Mobile apps, not this web app's current scheduling
// focus) should apply to every admin, not just whoever flips the switch.
// Read from app/(super-admin)/layout.jsx (to decide what the sidebar
// renders) and from the Settings > System Info toggle itself.

export async function getHideAccountManagementNav() {
  const { data, error } = await supabaseAdmin
    .from("navigation_settings")
    .select("hide_account_management")
    .limit(1)
    .maybeSingle();
  // Degrade to "shown" (current/original behavior) rather than breaking
  // the whole layout — most likely cause is the table not existing yet
  // (before its migration has been run).
  if (error) {
    console.error("getHideAccountManagementNav failed:", error.message);
    return false;
  }
  return data?.hide_account_management ?? false;
}

// Upserts against the single existing row (there's no natural unique key
// to upsert on besides the row's own id, so this looks it up first) rather
// than assuming one always exists, in case the seed row from the migration
// was never inserted.
export async function setHideAccountManagementNav(hide) {
  const { data: existing } = await supabaseAdmin
    .from("navigation_settings")
    .select("id")
    .limit(1)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabaseAdmin
      .from("navigation_settings")
      .update({ hide_account_management: hide, updated_at: new Date().toISOString() })
      .eq("id", existing.id);
    if (error) return { success: false, message: error.message };
  } else {
    const { error } = await supabaseAdmin
      .from("navigation_settings")
      .insert({ hide_account_management: hide });
    if (error) return { success: false, message: error.message };
  }
  return { success: true };
}
