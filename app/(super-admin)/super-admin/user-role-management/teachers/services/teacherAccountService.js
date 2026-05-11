import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

export async function getTeacherAccounts() {
  const { data: teachers, error } = await supabaseAdmin
    .from("teachers")
    .select("id, employee_no, first_name, middle_name, last_name, employment_type, max_teaching_days, max_load_units, department_tags, is_active, user_id, created_at")
    .order("last_name");
  if (error) throw error;

  const userIds = (teachers ?? []).filter((t) => t.user_id).map((t) => t.user_id);
  let profileMap = {};
  if (userIds.length > 0) {
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("user_id, email, is_active")
      .in("user_id", userIds);
    profileMap = Object.fromEntries((profiles ?? []).map((p) => [p.user_id, p]));
  }

  return (teachers ?? []).map((t) => ({
    ...t,
    email: t.user_id ? (profileMap[t.user_id]?.email ?? null) : null,
    account_active: t.user_id ? (profileMap[t.user_id]?.is_active ?? null) : null,
  }));
}
