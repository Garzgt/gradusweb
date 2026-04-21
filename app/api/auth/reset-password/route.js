import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createHash } from "crypto";

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX = 5;
const attempts = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  const entry = attempts.get(ip) ?? { count: 0, windowStart: now };
  if (now - entry.windowStart > RATE_WINDOW_MS) { entry.count = 0; entry.windowStart = now; }
  entry.count += 1;
  attempts.set(ip, entry);
  return entry.count > RATE_MAX;
}

function hashToken(raw) {
  return createHash("sha256").update(raw).digest("hex");
}

export async function POST(request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";

  if (isRateLimited(ip)) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }

  const { token, newPassword } = body ?? {};

  if (!token || typeof token !== "string" || !newPassword || typeof newPassword !== "string") {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (newPassword.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const tokenHash = hashToken(token);
  const now = new Date().toISOString();
  const consumedAt = new Date().toISOString();

  // Atomically claim the token so it can only be consumed once.
  const { data: claimedToken } = await supabase
    .from("password_reset_tokens")
    .update({ used_at: consumedAt })
    .eq("token_hash", tokenHash)
    .is("used_at", null)
    .gt("expires_at", now)
    .select("id, user_id")
    .maybeSingle();

  if (!claimedToken) {
    await supabase.from("admin_audit_logs").insert({
      event: "reset_token_invalid",
      metadata: { ip, reason: "not_found_expired_or_already_used" },
    });
    return NextResponse.json({ error: "Reset link is invalid or has expired." }, { status: 400 });
  }

  const { error: updateError } = await supabase.auth.admin.updateUserById(claimedToken.user_id, {
    password: newPassword,
  });

  if (updateError) {
    // Best-effort rollback: if password update fails, allow this token to be retried.
    await supabase
      .from("password_reset_tokens")
      .update({ used_at: null })
      .eq("id", claimedToken.id)
      .eq("used_at", consumedAt);

    return NextResponse.json({ error: "Failed to update password. Please try again." }, { status: 500 });
  }

  // Invalidate all other pending tokens for this user.
  await supabase
    .from("password_reset_tokens")
    .update({ used_at: consumedAt })
    .eq("user_id", claimedToken.user_id)
    .is("used_at", null);

  await supabase.from("admin_audit_logs").insert({
    event: "reset_token_consumed",
    user_id: claimedToken.user_id,
    metadata: { ip },
  });

  return NextResponse.json({ ok: true });
}
