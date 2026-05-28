import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

export async function getStudentAccounts() {
  const [studentsResult, programsResult] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, student_number, email, first_name, middle_name, last_name, current_year_level, is_active, user_id, import_source, created_at, program_id, programs(code, name)")
      .order("last_name"),
    supabaseAdmin
      .from("programs")
      .select("id, code, name")
      .order("code", { ascending: true }),
  ]);

  if (studentsResult.error) throw new Error(studentsResult.error.message);

  const userIds = (studentsResult.data ?? []).filter((s) => s.user_id).map((s) => s.user_id);
  let profileMap = {};
  if (userIds.length > 0) {
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("user_id, email, is_active")
      .in("user_id", userIds);
    profileMap = Object.fromEntries((profiles ?? []).map((p) => [p.user_id, p]));
  }

  return {
    students: (studentsResult.data ?? []).map((s) => ({
      ...s,
      program_code: s.programs?.code ?? null,
      program_name: s.programs?.name ?? null,
      email: s.email ?? (s.user_id ? (profileMap[s.user_id]?.email ?? null) : null),
      account_active: s.user_id ? (profileMap[s.user_id]?.is_active ?? null) : null,
    })),
    programs: programsResult.data ?? [],
  };
}
