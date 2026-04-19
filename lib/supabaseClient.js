import { createClient } from "@supabase/supabase-js";
import { getSupabaseClientEnv } from "../config/supabase";

let browserClient;

export function getSupabaseClient() {
  if (browserClient) {
    return browserClient;
  }

  const { url, anonKey } = getSupabaseClientEnv();

  browserClient = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  return browserClient;
}

export const supabaseClient = getSupabaseClient();
