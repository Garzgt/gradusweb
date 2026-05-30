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

export async function updatePasswordAction(currentPassword, newPassword, confirmPassword) {
  const session = await getSession();
  if (!session) return { success: false, message: "Not authenticated." };

  if (!currentPassword)
    return { success: false, message: "Current password is required." };

  if (!newPassword || newPassword.length < 8)
    return { success: false, message: "New password must be at least 8 characters." };

  if (newPassword !== confirmPassword)
    return { success: false, message: "Passwords do not match." };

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
