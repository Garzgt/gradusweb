import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";

// Fetch-once-filter-client-side, same shape as
// user-role-management/teachers/components/TeacherAccountList.jsx's own
// initialTeachers pattern — 500 is generous headroom for a currently-small,
// freshly-started audit trail. Revisit with real server-side pagination
// only if this table grows enough for that to matter later.
const FETCH_LIMIT = 500;

export async function getAuditLogs() {
  const { data: rows, error } = await supabaseAdmin
    .from("admin_audit_logs")
    .select("id, event, user_id, metadata, created_at")
    .order("created_at", { ascending: false })
    .limit(FETCH_LIMIT);

  if (error) {
    console.error("getAuditLogs failed:", error.message);
    return { logs: [] };
  }

  // Collect-ids-then-batch-fetch, same pattern
  // user-role-management/teachers/route.js's own GET handler already uses
  // for resolving teacher -> profile email. admin_audit_logs.user_id has no
  // FK to profiles (only to auth.users), so this can't be a single
  // Postgrest embed — it's a second query.
  const userIds = [...new Set((rows ?? []).map((r) => r.user_id).filter(Boolean))];
  let profileMap = {};
  if (userIds.length > 0) {
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("user_id, email, full_name")
      .in("user_id", userIds);
    profileMap = Object.fromEntries((profiles ?? []).map((p) => [p.user_id, p]));
  }

  // A row's actor profile can be legitimately gone — purgeAccount.js hard-
  // deletes profiles, and a deleted user can still be the TARGET recorded
  // in another row's metadata (e.g. admin_account_deleted's
  // target_user_id) even after their own profile and own audit rows (as an
  // actor) are gone. Falls back to metadata.email, which most existing
  // events already capture, before giving up entirely.
  const logs = (rows ?? []).map((row) => {
    const profile = row.user_id ? profileMap[row.user_id] : null;
    return {
      ...row,
      actor_email: profile?.email ?? row.metadata?.email ?? null,
      actor_name: profile?.full_name ?? null,
    };
  });

  return { logs };
}
