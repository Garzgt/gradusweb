"use server";

import { getSession } from "../../../../../lib/auth/sessionGuard";
import { verifyCurrentPassword } from "../../../../../lib/auth/verifyPassword";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";
import { writeAuditLog } from "../../../../../lib/auditLog";

export async function updateNameAction(name) {
  const session = await getSession();
  if (!session) return { success: false, message: "Not authenticated." };

  const trimmed = name?.trim();
  if (!trimmed) return { success: false, message: "Name cannot be empty." };

  // profiles.full_name is the name every other part of the app actually
  // reads (the Users list, the Audit Logs actor name) — this used to only
  // write user_metadata.name, a field nothing else looked at, so a changed
  // name never showed up anywhere. Both are kept in sync now: profiles as
  // the source of truth, user_metadata.full_name under the same key the
  // account-creation flow already uses (admins/route.js), not the old
  // mismatched "name" key.
  const { data: currentProfile } = await supabaseAdmin
    .from("profiles")
    .select("full_name")
    .eq("user_id", session.user.id)
    .maybeSingle();
  const oldName = currentProfile?.full_name ?? null;

  const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(session.user.id, {
    user_metadata: { ...session.user.user_metadata, full_name: trimmed },
  });
  if (authError) return { success: false, message: authError.message };

  const { error: profileError } = await supabaseAdmin
    .from("profiles")
    .update({ full_name: trimmed, updated_at: new Date().toISOString() })
    .eq("user_id", session.user.id);
  if (profileError) return { success: false, message: profileError.message };

  await writeAuditLog("admin_name_changed", {
    userId: session.user.id,
    metadata: { old_name: oldName, new_name: trimmed },
  });

  return { success: true, message: "Name updated successfully.", name: trimmed };
}

// Same baseline a fresh password must clear client-side (ProfileForm's own
// live checklist) — kept here too since the client check is UX only, not a
// security boundary.
function passwordValidationError(password) {
  if (!password || password.length < 8) return "New password must be at least 8 characters.";
  if (!/[A-Za-z]/.test(password)) return "New password must include at least one letter.";
  if (!/[0-9]/.test(password)) return "New password must include at least one number.";
  return null;
}

export async function updatePasswordAction(currentPassword, newPassword, confirmPassword) {
  const session = await getSession();
  if (!session) return { success: false, message: "Not authenticated." };

  if (!currentPassword)
    return { success: false, message: "Current password is required." };

  const validationError = passwordValidationError(newPassword);
  if (validationError) return { success: false, message: validationError };

  if (newPassword !== confirmPassword)
    return { success: false, message: "Passwords do not match." };

  if (newPassword === currentPassword)
    return { success: false, message: "New password must be different from your current password." };

  if (!(await verifyCurrentPassword(session.user.email, currentPassword)))
    return { success: false, message: "Current password is incorrect." };

  const { error } = await supabaseAdmin.auth.admin.updateUserById(session.user.id, {
    password: newPassword,
  });

  if (error) return { success: false, message: error.message };

  // Never log the password itself, old or new — only the fact that a change
  // happened, which is what a security audit trail actually needs here.
  await writeAuditLog("admin_password_changed", { userId: session.user.id, metadata: {} });

  return { success: true, message: "Password updated successfully." };
}

export async function updateEmailAction(currentPassword, newEmail) {
  const session = await getSession();
  if (!session) return { success: false, message: "Not authenticated." };

  if (!currentPassword)
    return { success: false, message: "Current password is required." };

  const trimmedEmail = newEmail?.trim().toLowerCase();
  if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail))
    return { success: false, message: "Enter a valid email address." };

  if (trimmedEmail === session.user.email?.toLowerCase())
    return { success: false, message: "That is already your current email." };

  // Same re-auth precaution as updatePasswordAction, since this is a
  // credential-equivalent change.
  if (!(await verifyCurrentPassword(session.user.email, currentPassword)))
    return { success: false, message: "Current password is incorrect." };

  // Check for a conflict up front — updateUserById doesn't return a
  // distinguishable error for "email already in use" (unlike createUser,
  // it's a generic 500 "unexpected_failure"), same gotcha already hit and
  // fixed for the teacher change-email flow (user-role-management/teachers).
  const { data: conflictingProfile } = await supabaseAdmin
    .from("profiles")
    .select("user_id")
    .ilike("email", trimmedEmail)
    .maybeSingle();
  if (conflictingProfile && conflictingProfile.user_id !== session.user.id)
    return { success: false, message: "An account with this email already exists." };

  const oldEmail = session.user.email;

  const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(session.user.id, {
    email: trimmedEmail,
    email_confirm: true,
  });
  if (authError) return { success: false, message: authError.message };

  const { error: profileError } = await supabaseAdmin
    .from("profiles")
    .update({ email: trimmedEmail, updated_at: new Date().toISOString() })
    .eq("user_id", session.user.id);

  if (profileError) {
    // Best-effort revert so auth.users and profiles don't drift apart.
    if (oldEmail) {
      await supabaseAdmin.auth.admin.updateUserById(session.user.id, { email: oldEmail, email_confirm: true });
    }
    return { success: false, message: profileError.message };
  }

  await supabaseAdmin.from("admin_audit_logs").insert({
    event: "admin_email_changed",
    user_id: session.user.id,
    metadata: { old_email: oldEmail, new_email: trimmedEmail },
  });

  return { success: true, message: "Email updated successfully." };
}
