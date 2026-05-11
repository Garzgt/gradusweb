import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

export async function getStudentAccounts() {
  const { data: students, error } = await supabaseAdmin
    .from("students")
    .select("id, student_number, email, first_name, middle_name, last_name, current_year_level, is_active, user_id, import_source, created_at, program_id, programs(code, name)")
    .order("last_name");

  if (error) throw new Error(error.message);

  const userIds = (students ?? []).filter((s) => s.user_id).map((s) => s.user_id);
  let profileMap = {};
  if (userIds.length > 0) {
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("user_id, email, is_active")
      .in("user_id", userIds);
    profileMap = Object.fromEntries((profiles ?? []).map((p) => [p.user_id, p]));
  }

  return (students ?? []).map((s) => ({
    ...s,
    program_code: s.programs?.code ?? null,
    program_name: s.programs?.name ?? null,
    email: s.email ?? (s.user_id ? (profileMap[s.user_id]?.email ?? null) : null),
    account_active: s.user_id ? (profileMap[s.user_id]?.is_active ?? null) : null,
  }));
}
