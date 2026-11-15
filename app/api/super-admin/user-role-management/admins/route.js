import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";
import { getSession } from "../../../../../lib/auth/sessionGuard";
import { isUserOwner } from "../../../../../lib/auth/ownerGuard";
import { ADMIN_ROLES } from "../../../../../config/roles";
import { randomBytes } from "crypto";
import { issueSetPasswordLink, resolveBaseUrl } from "../../../../../lib/auth/setPasswordLink";
import { purgeAccount } from "../../../../../lib/auth/purgeAccount";

const EMAIL_REGEX = /^[a-z0-9._%+-]+@(pampangastateu\.edu\.ph|gmail\.com)$/i;

// Explicit here rather than assumed from the route's own path — proxy.js's
// matcher only covers /super-admin/:path* PAGE routes, not /api/super-admin/*,
// so an API route under this tree gets no auth for free. Every handler below
// calls this first.
async function requireOwnerSession() {
  const session = await getSession();
  if (!session || !ADMIN_ROLES.includes(session.role)) {
    return { error: NextResponse.json({ error: "Not authenticated." }, { status: 401 }) };
  }
  if (!(await isUserOwner(session.user.id))) {
    return { error: NextResponse.json({ error: "Only the account owner can manage admin accounts." }, { status: 403 }) };
  }
  return { session };
}

// ── GET — list every super-admin account ────────────────────────────────────
export async function GET() {
  const { error } = await requireOwnerSession();
  if (error) return error;

  const { data: admins, error: fetchErr } = await supabaseAdmin
    .from("profiles")
    .select("user_id, email, full_name, is_active, is_owner, created_at")
    .eq("app_role", "super_admin")
    .order("created_at");

  if (fetchErr) return NextResponse.json({ error: fetchErr.message }, { status: 500 });
  return NextResponse.json({ admins: admins ?? [] });
}

// ── POST — create a new super-admin account ─────────────────────────────────
export async function POST(request) {
  const { session, error: authErr } = await requireOwnerSession();
  if (authErr) return authErr;

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }

  const { full_name, email } = body ?? {};
  if (!full_name?.trim()) return NextResponse.json({ error: "Full name is required." }, { status: 400 });
  if (!email?.trim()) return NextResponse.json({ error: "Email is required." }, { status: 400 });
  if (!EMAIL_REGEX.test(email.trim())) return NextResponse.json({ error: "Email must be a @pampangastateu.edu.ph or @gmail.com address." }, { status: 400 });

  const normalizedEmail = email.trim().toLowerCase();
  const name = full_name.trim();
  const baseUrl = resolveBaseUrl(request);
  const tempPwd = randomBytes(16).toString("hex");

  // app_metadata.role is the actual field lib/auth/sessionGuard.js checks
  // (user_metadata.role is only a fallback) — unlike the teacher-creation
  // flow this was modeled on, which only ever needs user_metadata since
  // teachers never go through requireAdminRole at all. Omitting this would
  // create an account that looks correct everywhere but can't log in.
  const { data: authData, error: createErr } = await supabaseAdmin.auth.admin.createUser({
    email: normalizedEmail,
    password: tempPwd,
    email_confirm: true,
    app_metadata: { role: "super_admin" },
    user_metadata: { full_name: name },
  });

  if (createErr) {
    const isConflict = createErr.message?.toLowerCase().includes("already") || createErr.status === 422;
    return NextResponse.json(
      { error: isConflict ? "An account with this email already exists." : createErr.message },
      { status: isConflict ? 409 : 500 }
    );
  }

  const userId = authData.user.id;

  const { error: profileErr } = await supabaseAdmin.from("profiles").upsert({
    user_id: userId,
    email: normalizedEmail,
    full_name: name,
    app_role: "super_admin",
    is_active: true,
    is_owner: false,
  }, { onConflict: "user_id" });

  if (profileErr) {
    await supabaseAdmin.auth.admin.deleteUser(userId);
    return NextResponse.json({ error: profileErr.message }, { status: 500 });
  }

  const emailSent = await issueSetPasswordLink(userId, normalizedEmail, name, baseUrl, "admin_account_email_failed", { created_user_id: userId });

  await supabaseAdmin.from("admin_audit_logs").insert({
    event: "admin_account_created",
    user_id: session.user.id,
    metadata: { created_user_id: userId, email: normalizedEmail, email_sent: emailSent },
  });

  return NextResponse.json({
    ok: true,
    admin: { user_id: userId, email: normalizedEmail, full_name: name, is_active: true, is_owner: false },
    emailSent,
  });
}

// ── PATCH — deactivate / reactivate an admin account ────────────────────────
export async function PATCH(request) {
  const { session, error: authErr } = await requireOwnerSession();
  if (authErr) return authErr;

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }

  const { action, user_id } = body ?? {};
  if (!user_id) return NextResponse.json({ error: "user_id is required." }, { status: 400 });
  if (action !== "deactivate" && action !== "reactivate") {
    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  }

  const { data: target, error: fetchErr } = await supabaseAdmin
    .from("profiles")
    .select("user_id, is_owner, is_active, app_role")
    .eq("user_id", user_id)
    .maybeSingle();

  if (fetchErr || !target) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  if (target.app_role !== "super_admin") return NextResponse.json({ error: "Not an admin account." }, { status: 400 });

  // The owner account can never be deactivated through this UI — not even
  // by itself — since that's the one account with no one else able to
  // reactivate it afterward.
  if (target.is_owner || target.user_id === session.user.id) {
    return NextResponse.json({ error: "The owner account cannot be deactivated." }, { status: 403 });
  }

  const isActive = action === "reactivate";

  // profiles.is_active alone does nothing to actual access — sessionGuard.js
  // never checks it — so the ban/unban call is what really revokes or
  // restores login, same mechanism the teacher-deletion flow already uses.
  const { error: banErr } = await supabaseAdmin.auth.admin.updateUserById(user_id, {
    ban_duration: isActive ? "none" : "876000h",
  });
  if (banErr) return NextResponse.json({ error: banErr.message }, { status: 500 });

  const { error: updateErr } = await supabaseAdmin
    .from("profiles")
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq("user_id", user_id);
  if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 500 });

  await supabaseAdmin.from("admin_audit_logs").insert({
    event: isActive ? "admin_account_reactivated" : "admin_account_deactivated",
    user_id: session.user.id,
    metadata: { target_user_id: user_id },
  });

  return NextResponse.json({ ok: true });
}

// ── DELETE — permanently remove an admin account ────────────────────────────
// Unlike PATCH's deactivate (reversible — the account still exists, just
// banned), this is the hard delete: ban first so access is revoked even if
// the purge below fails partway, then immediately purge for real via the
// shared lib/auth/purgeAccount.js (clears every non-cascading FK onto this
// user_id first, so it doesn't hit the Postgres FK violation a raw delete
// would, then deletes profiles and the auth user). Same two-step shape as
// the teacher-account DELETE handler, same reasoning: no separate
// "unlink" step is needed here, since profiles IS the only domain record
// an admin account has — there's no equivalent of a teachers row to keep.
export async function DELETE(request) {
  const { session, error: authErr } = await requireOwnerSession();
  if (authErr) return authErr;

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }

  const { user_id } = body ?? {};
  if (!user_id) return NextResponse.json({ error: "user_id is required." }, { status: 400 });

  const { data: target, error: fetchErr } = await supabaseAdmin
    .from("profiles")
    .select("user_id, is_owner, app_role")
    .eq("user_id", user_id)
    .maybeSingle();

  if (fetchErr || !target) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  if (target.app_role !== "super_admin") return NextResponse.json({ error: "Not an admin account." }, { status: 400 });
  if (target.is_owner || target.user_id === session.user.id) {
    return NextResponse.json({ error: "The owner account cannot be deleted." }, { status: 403 });
  }

  const { error: banErr } = await supabaseAdmin.auth.admin.updateUserById(user_id, { ban_duration: "876000h" });
  if (banErr) return NextResponse.json({ error: banErr.message }, { status: 500 });

  const { error: deactivateErr } = await supabaseAdmin
    .from("profiles")
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq("user_id", user_id);
  if (deactivateErr) return NextResponse.json({ error: deactivateErr.message }, { status: 500 });

  await supabaseAdmin.from("admin_audit_logs").insert({
    event: "admin_account_deleted",
    user_id: session.user.id,
    metadata: { target_user_id: user_id },
  });

  await purgeAccount(user_id, { eventPrefix: "orphaned_admin_account", metadata: { deleted_by: session.user.id } });

  return NextResponse.json({ ok: true });
}
