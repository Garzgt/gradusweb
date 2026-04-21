import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";

export async function getSession() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("gradus_access_token")?.value;

  if (!accessToken) return null;

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const { data, error } = await supabase.auth.getUser(accessToken);
  if (error || !data?.user) return null;

  const user = data.user;
  const role = user.app_metadata?.role || user.user_metadata?.role;

  return { user, role, accessToken };
}
