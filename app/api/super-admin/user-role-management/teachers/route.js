import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";
import { randomBytes } from "crypto";
import { issueSetPasswordLink as issueSetPasswordLinkShared, resolveBaseUrl } from "../../../../../lib/auth/setPasswordLink";
import { purgeAccount } from "../../../../../lib/auth/purgeAccount";

const EMAIL_REGEX = /^[a-z0-9._%+-]+@(pampangastateu\.edu\.ph|gmail\.com)$/i;

// Thin teacher-specific wrapper over the shared lib/auth/setPasswordLink.js
// helper — fixes the audit event name/metadata shape this file has always
// used, so none of the three call sites below had to change.
async function issueSetPasswordLink(userId, teacherId, email, name, baseUrl) {
  return issueSetPasswordLinkShared(userId, email, name, baseUrl, "teacher_account_email_failed", { teacher_id: teacherId });
}

// "Delete Account" (see DELETE handler below) can't hard-delete directly —
// a whole web of tables carry non-cascading FKs onto profiles.user_id /
// auth.users.id once an account has any real history, so a raw DELETE on
// profiles/auth.users fails with a Postgres FK violation. lib/auth/purgeAccount.js
// (shared with the newer admins/route.js) clears those FKs first, then
// hard-deletes for real — DELETE calls it immediately so the email is free
// for ANY teacher to reuse right away, not just this same teacher on some
// future re-link. It's also called again from the "link" action below as a
// fallback safety net, in case a past purge failed partway and left an
// orphaned deactivated+banned row behind. eventPrefix keeps the exact same
// "orphaned_teacher_account_*" event names this file has always written.
async function purgeOrphanedAccount(oldUserId, teacherId) {
  await purgeAccount(oldUserId, { eventPrefix: "orphaned_teacher_account", metadata: { teacher_id: teacherId } });
}

// ── GET — list all teachers with account info ──────────────────────────────
export async function GET() {
  try {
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

    const result = (teachers ?? []).map((t) => ({
      ...t,
      email: t.user_id ? (profileMap[t.user_id]?.email ?? null) : null,
      account_active: t.user_id ? (profileMap[t.user_id]?.is_active ?? null) : null,
    }));

    return NextResponse.json({ teachers: result });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// ── POST — create new teacher record + account ─────────────────────────────
export async function POST(request) {
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }

  const { first_name, last_name, middle_name, employee_no, email, employment_type, max_teaching_days, max_load_units, department_tags } = body ?? {};

  if (!first_name?.trim()) return NextResponse.json({ error: "First name is required." }, { status: 400 });
  if (!last_name?.trim()) return NextResponse.json({ error: "Last name is required." }, { status: 400 });
  if (!email?.trim()) return NextResponse.json({ error: "Email is required." }, { status: 400 });
  if (!EMAIL_REGEX.test(email.trim())) return NextResponse.json({ error: "Email must be a @pampangastateu.edu.ph or @gmail.com address." }, { status: 400 });

  const normalizedEmail = email.trim().toLowerCase();
  const teacherName = `${first_name.trim()} ${last_name.trim()}`;
  const baseUrl = resolveBaseUrl(request);
  const tempPwd = randomBytes(16).toString("hex");

  const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
    email: normalizedEmail,
    password: tempPwd,
    email_confirm: true,
    user_metadata: { full_name: teacherName, app_role: "teacher" },
  });

  if (authError) {
    const isConflict = authError.message?.toLowerCase().includes("already") || authError.status === 422;
    return NextResponse.json(
      { error: isConflict ? "An account with this email already exists." : authError.message },
      { status: isConflict ? 409 : 500 }
    );
  }

  const userId = authData.user.id;

  const { error: profileError } = await supabaseAdmin.from("profiles").upsert({
    user_id: userId,
    email: normalizedEmail,
    full_name: teacherName,
    app_role: "teacher",
    is_active: true,
  }, { onConflict: "user_id" });

  if (profileError) {
    await supabaseAdmin.auth.admin.deleteUser(userId);
    return NextResponse.json({ error: profileError.message }, { status: 500 });
  }

  const { data: teacher, error: teacherError } = await supabaseAdmin
    .from("teachers")
    .insert({
      user_id: userId,
      first_name: first_name.trim(),
      middle_name: middle_name?.trim() || null,
      last_name: last_name.trim(),
      employee_no: employee_no?.trim() || null,
      employment_type: employment_type ?? "full_time",
      max_teaching_days: Number(max_teaching_days) || 6,
      max_load_units: Number(max_load_units) || 24,
      department_tags: Array.isArray(department_tags) ? department_tags : [],
    })
    .select()
    .single();

  if (teacherError) {
    await supabaseAdmin.auth.admin.deleteUser(userId);
    return NextResponse.json({ error: teacherError.message }, { status: 500 });
  }

  const emailSent = await issueSetPasswordLink(userId, teacher.id, normalizedEmail, teacherName, baseUrl);

  await supabaseAdmin.from("admin_audit_logs").insert({
    event: "teacher_account_created",
    metadata: { teacher_id: teacher.id, email: normalizedEmail, email_sent: emailSent },
  });

  return NextResponse.json({
    ok: true,
    teacher: { ...teacher, email: normalizedEmail, account_active: true },
    emailSent,
  });
}

// ── PATCH — link existing teacher to account OR toggle active status ────────
export async function PATCH(request) {
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }

  const { action, teacher_id } = body ?? {};
  if (!teacher_id) return NextResponse.json({ error: "teacher_id is required." }, { status: 400 });

  // Link existing teacher to a new login account
  if (action === "link") {
    const { email } = body;
    if (!email?.trim()) return NextResponse.json({ error: "Email is required." }, { status: 400 });
    if (!EMAIL_REGEX.test(email.trim())) return NextResponse.json({ error: "Email must be a @pampangastateu.edu.ph or @gmail.com address." }, { status: 400 });

    const normalizedEmail = email.trim().toLowerCase();
    const baseUrl = resolveBaseUrl(request);

    const { data: teacher, error: fetchErr } = await supabaseAdmin
      .from("teachers")
      .select("id, first_name, last_name, user_id")
      .eq("id", teacher_id)
      .maybeSingle();

    if (fetchErr || !teacher) return NextResponse.json({ error: "Teacher not found." }, { status: 404 });
    if (teacher.user_id) return NextResponse.json({ error: "Teacher already has a linked account." }, { status: 409 });

    const teacherName = `${teacher.first_name} ${teacher.last_name}`;
    const tempPwd = randomBytes(16).toString("hex");

    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: normalizedEmail,
      password: tempPwd,
      email_confirm: true,
      user_metadata: { full_name: teacherName, app_role: "teacher" },
    });

    if (authError) {
      const isConflict = authError.message?.toLowerCase().includes("already") || authError.status === 422;
      if (isConflict) {
        // The email may belong to a previously deleted (deactivated+banned)
        // teacher account that's no longer linked to any teacher record —
        // offer to reactivate it instead of a dead-end "already exists" error.
        const { data: existingProfile } = await supabaseAdmin
          .from("profiles")
          .select("user_id, full_name, is_active, app_role")
          .ilike("email", normalizedEmail)
          .maybeSingle();

        if (existingProfile && existingProfile.app_role === "teacher" && !existingProfile.is_active) {
          const { data: linkedTeacher } = await supabaseAdmin
            .from("teachers")
            .select("id")
            .eq("user_id", existingProfile.user_id)
            .maybeSingle();

          if (!linkedTeacher) {
            return NextResponse.json(
              {
                error: `This email belongs to a deactivated teacher account (${existingProfile.full_name}).`,
                conflict: "reactivatable",
                existing_user_id: existingProfile.user_id,
                existing_name: existingProfile.full_name,
              },
              { status: 409 }
            );
          }
        }

        return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
      }
      return NextResponse.json({ error: authError.message }, { status: 500 });
    }

    const userId = authData.user.id;

    const { error: profileError } = await supabaseAdmin.from("profiles").upsert({
      user_id: userId,
      email: normalizedEmail,
      full_name: teacherName,
      app_role: "teacher",
      is_active: true,
    }, { onConflict: "user_id" });

    if (profileError) {
      await supabaseAdmin.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: profileError.message }, { status: 500 });
    }

    const { error: updateErr } = await supabaseAdmin
      .from("teachers")
      .update({ user_id: userId, updated_at: new Date().toISOString() })
      .eq("id", teacher_id);

    if (updateErr) {
      await supabaseAdmin.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    const emailSent = await issueSetPasswordLink(userId, teacher_id, normalizedEmail, teacherName, baseUrl);

    await supabaseAdmin.from("admin_audit_logs").insert({
      event: "teacher_account_linked",
      metadata: { teacher_id, email: normalizedEmail, email_sent: emailSent },
    });

    // Fallback safety net: DELETE already purges a teacher's old account
    // immediately, but if that purge failed partway, a deactivated+banned
    // orphan can still be sitting around. This teacher just got a brand-new
    // account, so find the old one via the delete event's own audit log and
    // retry the purge now that it's safe to.
    const { data: deleteEvents } = await supabaseAdmin
      .from("admin_audit_logs")
      .select("metadata")
      .eq("event", "teacher_account_deleted")
      .contains("metadata", { teacher_id })
      .order("created_at", { ascending: false })
      .limit(1);

    const oldUserId = deleteEvents?.[0]?.metadata?.user_id;
    if (oldUserId && oldUserId !== userId) {
      const { data: stillLinked } = await supabaseAdmin
        .from("teachers")
        .select("id")
        .eq("user_id", oldUserId)
        .maybeSingle();
      if (!stillLinked) {
        await purgeOrphanedAccount(oldUserId, teacher_id);
      }
    }

    return NextResponse.json({ ok: true, user_id: userId, email: normalizedEmail, account_active: true, emailSent });
  }

  // Reactivate a previously deleted (deactivated + banned) account and
  // re-link it to a teacher record, instead of trying (and failing) to
  // create a brand new account with the same, still-owned email.
  if (action === "reactivate") {
    const { user_id } = body;
    if (!user_id) return NextResponse.json({ error: "user_id is required." }, { status: 400 });

    const baseUrl = resolveBaseUrl(request);

    const { data: teacher, error: fetchErr } = await supabaseAdmin
      .from("teachers")
      .select("id, first_name, last_name, user_id")
      .eq("id", teacher_id)
      .maybeSingle();

    if (fetchErr || !teacher) return NextResponse.json({ error: "Teacher not found." }, { status: 404 });
    if (teacher.user_id) return NextResponse.json({ error: "Teacher already has a linked account." }, { status: 409 });

    const { data: existingProfile, error: profileFetchErr } = await supabaseAdmin
      .from("profiles")
      .select("user_id, email, app_role, is_active")
      .eq("user_id", user_id)
      .maybeSingle();

    if (profileFetchErr || !existingProfile) return NextResponse.json({ error: "Account not found." }, { status: 404 });
    if (existingProfile.app_role !== "teacher") return NextResponse.json({ error: "Account is not a teacher account." }, { status: 400 });
    if (existingProfile.is_active) return NextResponse.json({ error: "Account is already active." }, { status: 409 });

    const { data: linkedTeacher } = await supabaseAdmin
      .from("teachers")
      .select("id")
      .eq("user_id", user_id)
      .maybeSingle();
    if (linkedTeacher) return NextResponse.json({ error: "Account is already linked to another teacher." }, { status: 409 });

    const teacherName = `${teacher.first_name} ${teacher.last_name}`;

    // Also refresh auth.users' own user_metadata.full_name here, not just
    // profiles.full_name below — the Supabase Dashboard's Auth "Display
    // name" column reads directly from that metadata, not from profiles,
    // so without this it keeps showing whichever teacher the account was
    // originally created for even after being reactivated for someone else.
    const { error: unbanErr } = await supabaseAdmin.auth.admin.updateUserById(user_id, {
      ban_duration: "none",
      user_metadata: { full_name: teacherName, app_role: "teacher" },
    });
    if (unbanErr) return NextResponse.json({ error: unbanErr.message }, { status: 500 });

    const { error: reactivateErr } = await supabaseAdmin
      .from("profiles")
      .update({ is_active: true, full_name: teacherName, updated_at: new Date().toISOString() })
      .eq("user_id", user_id);
    if (reactivateErr) return NextResponse.json({ error: reactivateErr.message }, { status: 500 });

    const { error: relinkErr } = await supabaseAdmin
      .from("teachers")
      .update({ user_id, updated_at: new Date().toISOString() })
      .eq("id", teacher_id);
    if (relinkErr) return NextResponse.json({ error: relinkErr.message }, { status: 500 });

    const emailSent = await issueSetPasswordLink(user_id, teacher_id, existingProfile.email, teacherName, baseUrl);

    await supabaseAdmin.from("admin_audit_logs").insert({
      event: "teacher_account_reactivated",
      metadata: { teacher_id, user_id, email: existingProfile.email, email_sent: emailSent },
    });

    return NextResponse.json({ ok: true, user_id, email: existingProfile.email, account_active: true, emailSent });
  }

  // Change the login email on an already-linked account
  if (action === "change_email") {
    const { email } = body;
    if (!email?.trim()) return NextResponse.json({ error: "Email is required." }, { status: 400 });
    if (!EMAIL_REGEX.test(email.trim())) return NextResponse.json({ error: "Email must be a @pampangastateu.edu.ph or @gmail.com address." }, { status: 400 });

    const normalizedEmail = email.trim().toLowerCase();

    const { data: teacher, error: fetchErr } = await supabaseAdmin
      .from("teachers")
      .select("id, user_id")
      .eq("id", teacher_id)
      .maybeSingle();

    if (fetchErr || !teacher) return NextResponse.json({ error: "Teacher not found." }, { status: 404 });
    if (!teacher.user_id) return NextResponse.json({ error: "Teacher has no linked account." }, { status: 400 });

    const { data: currentProfile } = await supabaseAdmin
      .from("profiles")
      .select("email")
      .eq("user_id", teacher.user_id)
      .maybeSingle();
    const oldEmail = currentProfile?.email ?? null;

    if (oldEmail === normalizedEmail) {
      return NextResponse.json({ error: "That is already this teacher's email." }, { status: 400 });
    }

    // Check for a conflict up front — updateUserById doesn't return a
    // distinguishable error for "email already in use" (unlike createUser,
    // it's a generic 500 "unexpected_failure"), so relying on parsing that
    // error would leak a raw internal message instead of a clean one.
    const { data: conflictingProfile } = await supabaseAdmin
      .from("profiles")
      .select("user_id")
      .ilike("email", normalizedEmail)
      .maybeSingle();
    if (conflictingProfile && conflictingProfile.user_id !== teacher.user_id) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const { error: authErr } = await supabaseAdmin.auth.admin.updateUserById(teacher.user_id, {
      email: normalizedEmail,
      email_confirm: true,
    });

    if (authErr) {
      return NextResponse.json({ error: authErr.message }, { status: 500 });
    }

    const { error: profileErr } = await supabaseAdmin
      .from("profiles")
      .update({ email: normalizedEmail, updated_at: new Date().toISOString() })
      .eq("user_id", teacher.user_id);

    if (profileErr) {
      // Best-effort revert so auth.users and profiles don't drift apart.
      if (oldEmail) {
        await supabaseAdmin.auth.admin.updateUserById(teacher.user_id, { email: oldEmail, email_confirm: true });
      }
      return NextResponse.json({ error: profileErr.message }, { status: 500 });
    }

    await supabaseAdmin.from("admin_audit_logs").insert({
      event: "teacher_account_email_changed",
      metadata: { teacher_id, user_id: teacher.user_id, old_email: oldEmail, new_email: normalizedEmail },
    });

    return NextResponse.json({ ok: true, email: normalizedEmail });
  }

  // Toggle teacher + profile active status
  if (action === "toggle") {
    const { is_active } = body;
    if (typeof is_active !== "boolean") return NextResponse.json({ error: "is_active is required." }, { status: 400 });

    const { data: teacher, error: fetchErr } = await supabaseAdmin
      .from("teachers")
      .select("id, user_id")
      .eq("id", teacher_id)
      .maybeSingle();

    if (fetchErr || !teacher) return NextResponse.json({ error: "Teacher not found." }, { status: 404 });

    await supabaseAdmin
      .from("teachers")
      .update({ is_active, updated_at: new Date().toISOString() })
      .eq("id", teacher_id);

    if (teacher.user_id) {
      await supabaseAdmin
        .from("profiles")
        .update({ is_active, updated_at: new Date().toISOString() })
        .eq("user_id", teacher.user_id);
    }

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}

// ── DELETE — revoke login account, keep teacher record ──────────────────────
// Deactivates + bans first (so access is revoked even if the purge below
// fails partway), then immediately hard-deletes the account for real via
// purgeOrphanedAccount — which clears every non-cascading FK first, so it
// doesn't hit the Postgres FK violation a raw delete would. Doing this at
// delete time, not deferred to some future re-link, is what makes the
// teacher's old email immediately reusable by ANY other teacher.
export async function DELETE(request) {
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }

  const { teacher_id } = body ?? {};
  if (!teacher_id) return NextResponse.json({ error: "teacher_id is required." }, { status: 400 });

  const { data: teacher, error: fetchErr } = await supabaseAdmin
    .from("teachers")
    .select("id, user_id")
    .eq("id", teacher_id)
    .maybeSingle();

  if (fetchErr || !teacher) return NextResponse.json({ error: "Teacher not found." }, { status: 404 });
  if (!teacher.user_id) return NextResponse.json({ error: "Teacher has no linked account." }, { status: 400 });

  const userId = teacher.user_id;

  // 1. Unlink teacher (frees the teacher record to be linked to a new account later)
  const { error: unlinkErr } = await supabaseAdmin
    .from("teachers")
    .update({ user_id: null, updated_at: new Date().toISOString() })
    .eq("id", teacher_id);
  if (unlinkErr) return NextResponse.json({ error: unlinkErr.message }, { status: 500 });

  // 2. Invalidate pending reset tokens
  await supabaseAdmin
    .from("password_reset_tokens")
    .update({ used_at: new Date().toISOString() })
    .eq("user_id", userId)
    .is("used_at", null);

  // 3. Deactivate the profile (blocks app-level access checks)
  const { error: profileErr } = await supabaseAdmin
    .from("profiles")
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq("user_id", userId);
  if (profileErr) return NextResponse.json({ error: profileErr.message }, { status: 500 });

  // 4. Ban the auth account so sign-in is rejected at the auth layer too
  const { error: banErr } = await supabaseAdmin.auth.admin.updateUserById(userId, {
    ban_duration: "876000h",
  });
  if (banErr) {
    return NextResponse.json({ error: banErr.message }, { status: 500 });
  }

  await supabaseAdmin.from("admin_audit_logs").insert({
    event: "teacher_account_deleted",
    metadata: { teacher_id, user_id: userId },
  });

  // Purge for real right now, so the email is free for any other teacher to
  // use immediately (link or change-email) instead of staying locked to this
  // dead row until some future re-link. If it fails partway, it's logged as
  // orphaned_teacher_account_purge_failed and the deactivate+ban above still
  // blocks the account as a fallback.
  await purgeOrphanedAccount(userId, teacher_id);

  return NextResponse.json({ ok: true });
}
