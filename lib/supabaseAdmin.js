import { createClient } from "@supabase/supabase-js";
import { getSupabaseAdminEnv } from "../config/supabase";

let adminClient;

export function getSupabaseAdmin() {
  if (adminClient) {
    return adminClient;
  }

  const { url, serviceRoleKey } = getSupabaseAdminEnv();

  adminClient = createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return adminClient;
}

export const supabaseAdmin = getSupabaseAdmin();
