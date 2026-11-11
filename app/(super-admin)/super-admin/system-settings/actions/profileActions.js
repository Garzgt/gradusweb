"use server";

import { createClient } from "@supabase/supabase-js";
import { getSession } from "../../../../../lib/auth/sessionGuard";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";

export async function updateNameAction(name) {
  const session = await getSession();
  if (!session) return { success: false, message: "Not authenticated." };

  const trimmed = name?.trim();
  if (!trimmed) return { success: false, message: "Name cannot be empty." };

  const { error } = await supabaseAdmin.auth.admin.updateUserById(session.user.id, {
    user_metadata: { ...session.user.user_metadata, name: trimmed },
  });

  if (error) return { success: false, message: error.message };
  return { success: true, message: "Name updated successfully." };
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

  // Verify current password using anon client
  const anonClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const { error: signInError } = await anonClient.auth.signInWithPassword({
    email: session.user.email,
    password: currentPassword,
  });

  if (signInError)
    return { success: false, message: "Current password is incorrect." };

  const { error } = await supabaseAdmin.auth.admin.updateUserById(session.user.id, {
    password: newPassword,
  });

  if (error) return { success: false, message: error.message };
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

  // Verify current password using anon client — same re-auth precaution as
  // updatePasswordAction, since this is a credential-equivalent change.
  const anonClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const { error: signInError } = await anonClient.auth.signInWithPassword({
    email: session.user.email,
    password: currentPassword,
  });

  if (signInError)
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
