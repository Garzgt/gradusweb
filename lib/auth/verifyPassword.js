import { createClient } from "@supabase/supabase-js";

// Re-auth check shared by profileActions.js's updatePasswordAction/
// updateEmailAction — a throwaway anon client's signInWithPassword is a
// pure verification call, never persisted, so it can't collide with or
// disturb the caller's own session (which stays on supabaseAdmin's
// service-role client throughout).
export async function verifyCurrentPassword(email, password) {
  const anonClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const { error } = await anonClient.auth.signInWithPassword({ email, password });
  return !error;
}
