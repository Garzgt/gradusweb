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

export function getSupabaseClientSafe() {
  try {
    return getSupabaseClient();
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[supabaseClient] Browser client unavailable:", error?.message ?? error);
    }
    return null;
  }
}

export const supabaseClient =
  typeof window === "undefined" ? null : getSupabaseClientSafe();
