import { supabaseAdmin } from "./supabaseAdmin";

// Shared write path for admin_audit_logs — the ~20 existing call sites
// scattered across teacher/student/admin account routes and auth routes
// each hand-roll their own `.from("admin_audit_logs").insert({...})`, which
// already works and is left untouched. This is for every NEW page added
// going forward (see the Audit Logs viewer's own plan — "1 by 1 per page"),
// so additions share one consistent shape instead of drifting.
//
// userId should be the ACTOR (who did it), not any entity being acted on —
// matches the convention already established by admin_email_changed /
// admin_account_created, not the few older teacher-flow events that
// omitted it. Never throws — a failed audit write shouldn't fail the real
// action it's attached to; it just logs to the server console instead.
export async function writeAuditLog(event, { userId = null, metadata = {} } = {}) {
  const { error } = await supabaseAdmin
    .from("admin_audit_logs")
    .insert({ event, user_id: userId, metadata });
  if (error) console.error(`[audit] failed to write "${event}":`, error.message);
}
