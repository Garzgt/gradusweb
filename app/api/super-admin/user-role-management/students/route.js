import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";

// ── GET — list all students with program + account info ────────────────────
export async function GET() {
  try {
    const { data: students, error } = await supabaseAdmin
      .from("students")
      .select("id, student_number, email, first_name, middle_name, last_name, current_year_level, is_active, user_id, import_source, created_at, program_id, programs(code, name)")
      .order("last_name");

    if (error) throw error;

    const userIds = (students ?? []).filter((s) => s.user_id).map((s) => s.user_id);
    let profileMap = {};
    if (userIds.length > 0) {
      const { data: profiles } = await supabaseAdmin
        .from("profiles")
        .select("user_id, email, is_active")
        .in("user_id", userIds);
      profileMap = Object.fromEntries((profiles ?? []).map((p) => [p.user_id, p]));
    }

    const result = (students ?? []).map((s) => ({
      ...s,
      program_code: s.programs?.code ?? null,
      program_name: s.programs?.name ?? null,
      email: s.email ?? (s.user_id ? (profileMap[s.user_id]?.email ?? null) : null),
      account_active: s.user_id ? (profileMap[s.user_id]?.is_active ?? null) : null,
    }));

    return NextResponse.json({ students: result });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// ── PATCH — toggle active status ───────────────────────────────────────────
export async function PATCH(request) {
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }

  const { action, student_id } = body ?? {};
  if (!student_id) return NextResponse.json({ error: "student_id is required." }, { status: 400 });

  if (action === "toggle") {
    const { is_active } = body;
    if (typeof is_active !== "boolean") return NextResponse.json({ error: "is_active is required." }, { status: 400 });

    const { data: student, error: fetchErr } = await supabaseAdmin
      .from("students")
      .select("id, user_id")
      .eq("id", student_id)
      .maybeSingle();

    if (fetchErr || !student) return NextResponse.json({ error: "Student not found." }, { status: 404 });

    await supabaseAdmin
      .from("students")
      .update({ is_active, updated_at: new Date().toISOString() })
      .eq("id", student_id);

    if (student.user_id) {
      await supabaseAdmin
        .from("profiles")
        .update({ is_active, updated_at: new Date().toISOString() })
        .eq("user_id", student.user_id);
    }

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}

// ── DELETE — remove login account, keep student record ─────────────────────
export async function DELETE(request) {
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }

  const { student_id } = body ?? {};
  if (!student_id) return NextResponse.json({ error: "student_id is required." }, { status: 400 });

  const { data: student, error: fetchErr } = await supabaseAdmin
    .from("students")
    .select("id, user_id")
    .eq("id", student_id)
    .maybeSingle();

  if (fetchErr || !student) return NextResponse.json({ error: "Student not found." }, { status: 404 });
  if (!student.user_id) return NextResponse.json({ error: "Student has no linked account." }, { status: 400 });

  const userId = student.user_id;

  // 1. Unlink student first (removes FK dependency on profiles)
  await supabaseAdmin
    .from("students")
    .update({ user_id: null, updated_at: new Date().toISOString() })
    .eq("id", student_id);

  // 2. Invalidate any pending reset tokens
  await supabaseAdmin
    .from("password_reset_tokens")
    .update({ used_at: new Date().toISOString() })
    .eq("user_id", userId)
    .is("used_at", null);

  // 3. Delete profile row
  await supabaseAdmin.from("profiles").delete().eq("user_id", userId);

  // 4. Delete auth user
  const { error: deleteErr } = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (deleteErr) {
    return NextResponse.json({ error: deleteErr.message }, { status: 500 });
  }

  await supabaseAdmin.from("admin_audit_logs").insert({
    event: "student_account_deleted",
    metadata: { student_id, user_id: userId },
  });

  return NextResponse.json({ ok: true });
}
