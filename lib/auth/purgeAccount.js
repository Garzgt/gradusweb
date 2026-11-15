import { supabaseAdmin } from "../supabaseAdmin";

// Shared by every "hard delete a login account" flow (teacher accounts,
// admin accounts) — originally lived only in
// user-role-management/teachers/route.js as purgeOrphanedAccount, extracted
// here once a second caller (admins/route.js) needed the identical FK
// cleanup, rather than copy-pasting ~90 already-debugged lines a second
// time. A raw DELETE on profiles/auth.users fails with a Postgres FK
// violation once an account has any real history — this clears every
// non-cascading FK onto profiles.user_id / auth.users.id first, then
// hard-deletes for real.
//
// Split by nullability, checked directly against GradusTableStructure.sql,
// not guessed: the nullable ones are cleared to NULL, which preserves the
// actual data (a grade, an honor, a resolved conflict, a published
// schedule) and only drops the "who did this" attribution. The NOT NULL
// ones are pure log/notification tables with no real data of their own, so
// those rows are deleted outright. A super admin's own user_id can appear
// in several of these just as plausibly as a teacher's (e.g.
// academic_terms.created_by, schedule_publications.published_by,
// schedule_conflicts.resolved_by), so the same full list applies to both.
const NULLABLE_FK_COLUMNS = [
  ["academic_terms", "created_by"],
  ["teacher_subject_assignments", "assigned_by"],
  ["schedule_generation_logs", "started_by"],
  ["schedule_publications", "published_by"],
  ["schedule_conflicts", "resolved_by"],
  ["grade_sheet_settings", "locked_by"],
  ["grade_attendance_entries", "created_by"],
  ["grade_components", "posted_by"],
  ["grades", "posted_by"],
  ["academic_honors", "awarded_by"],
];
const LOG_ONLY_TABLES = [
  ["grade_audit_logs", "actor_id"],
  ["notifications", "recipient_user_id"],
  ["media_uploads", "owner_user_id"],
  ["classlist_import_logs", "imported_by"],
  ["grade_export_logs", "exported_by"],
  ["password_reset_tokens", "user_id"],
  ["admin_audit_logs", "user_id"],
];

// eventPrefix builds the audit event names (`${eventPrefix}_purge_failed` /
// `${eventPrefix}_purged`) — callers pass their own (e.g.
// "orphaned_admin_account") so existing event names already in use stay
// exactly as they were. metadata is merged into every audit row this
// function writes, on top of target_user_id/purged_user_id/reason.
// eventPrefix is optional — teacher account flows pass null since teacher
// account management belongs to the separate Desktop/Mobile apps and is
// deliberately not part of this web app's audit trail.
// logSuccess defaults to true; the admin account flow passes false to keep
// logging `${eventPrefix}_purge_failed` (a real failure is still worth
// knowing about) while suppressing the routine `${eventPrefix}_purged` row.
export async function purgeAccount(userId, { eventPrefix, metadata = {}, logSuccess = true }) {
  const failures = [];

  for (const [table, column] of NULLABLE_FK_COLUMNS) {
    const { error } = await supabaseAdmin.from(table).update({ [column]: null }).eq(column, userId);
    if (error) failures.push(`${table}.${column}: ${error.message}`);
  }

  for (const [table, column] of LOG_ONLY_TABLES) {
    const { error } = await supabaseAdmin.from(table).delete().eq(column, userId);
    if (error) failures.push(`${table}.${column}: ${error.message}`);
  }

  if (failures.length > 0) {
    if (eventPrefix) {
      await supabaseAdmin.from("admin_audit_logs").insert({
        event: `${eventPrefix}_purge_failed`,
        metadata: { ...metadata, target_user_id: userId, reason: failures.join(" | ") },
      });
    }
    return { success: false };
  }

  const { error: profileErr } = await supabaseAdmin.from("profiles").delete().eq("user_id", userId);
  if (profileErr) {
    if (eventPrefix) {
      await supabaseAdmin.from("admin_audit_logs").insert({
        event: `${eventPrefix}_purge_failed`,
        metadata: { ...metadata, target_user_id: userId, reason: `profiles: ${profileErr.message}` },
      });
    }
    return { success: false };
  }

  const { error: deleteErr } = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (deleteErr) {
    if (eventPrefix) {
      await supabaseAdmin.from("admin_audit_logs").insert({
        event: `${eventPrefix}_purge_failed`,
        metadata: { ...metadata, target_user_id: userId, reason: `auth.deleteUser: ${deleteErr.message}` },
      });
    }
    return { success: false };
  }

  if (eventPrefix && logSuccess) {
    await supabaseAdmin.from("admin_audit_logs").insert({
      event: `${eventPrefix}_purged`,
      metadata: { ...metadata, purged_user_id: userId },
    });
  }
  return { success: true };
}
