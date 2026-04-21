import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { randomBytes, createHash } from "crypto";

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX = 3;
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

async function sendBrevoEmail(toEmail, resetLink) {
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-key": process.env.BREVO_API_KEY,
    },
    body: JSON.stringify({
      sender: {
        name: process.env.BREVO_SENDER_NAME,
        email: process.env.BREVO_SENDER_EMAIL,
      },
      to: [{ email: toEmail }],
      subject: "GRADUS Admin — Password Reset Request",
      htmlContent: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto">
          <div style="background:#6B0017;padding:24px 32px">
            <h1 style="color:#fff;margin:0;font-size:22px">GRADUS Admin Portal</h1>
          </div>
          <div style="padding:32px;background:#F7F4EF">
            <p style="color:#1F232B;font-size:15px">You requested a password reset for your admin account.</p>
            <p style="color:#1F232B;font-size:15px">Click the button below to set a new password. This link expires in <strong>15 minutes</strong>.</p>
            <div style="text-align:center;margin:32px 0">
              <a href="${resetLink}" style="background:#6B0017;color:#fff;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:700;font-size:15px">
                Reset Password
              </a>
            </div>
            <p style="color:#4B5563;font-size:13px">If you did not request a password reset, ignore this email. Your password will not change.</p>
            <hr style="border:none;border-top:1px solid #D8D2C8;margin:24px 0"/>
            <p style="color:#4B5563;font-size:12px">
              Need help? Contact your system administrator.<br/>
              GRADUS Academic Governance System
            </p>
          </div>
        </div>
      `,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Brevo error: ${errText}`);
  }
}

export async function POST(request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";

  if (isRateLimited(ip)) {
    return NextResponse.json({ ok: true }); // generic — don't expose rate limit to client
  }

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }

  const { email } = body ?? {};
  if (!email || typeof email !== "string") {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  // Always return generic success — do not reveal whether email exists.
  // Querying profiles is more robust than listUsers() when auth admin listing is degraded.
  const { data: profile } = await supabase
    .from("profiles")
    .select("user_id, email, app_role, is_active")
    .eq("email", normalizedEmail)
    .single();

  if (
    !profile ||
    profile.is_active !== true ||
    !["super_admin", "program_coordinator", "program_coordinator_admin"].includes(profile.app_role)
  ) {
    return NextResponse.json({ ok: true });
  }

  const userId = profile.user_id;

  // Invalidate any existing unused tokens for this user
  await supabase
    .from("password_reset_tokens")
    .update({ used_at: new Date().toISOString() })
    .eq("user_id", userId)
    .is("used_at", null);

  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  await supabase.from("password_reset_tokens").insert({
    user_id: userId,
    token_hash: tokenHash,
    expires_at: expiresAt,
  });

  const resetLink = `${process.env.APP_BASE_URL}/reset-password?token=${rawToken}`;

  try {
    await sendBrevoEmail(normalizedEmail, resetLink);
  } catch {
    // Do not expose email send failure to client
  }

  await supabase
    .from("admin_audit_logs")
    .insert({ event: "forgot_password_request", user_id: userId, metadata: { email: normalizedEmail, ip } });

  return NextResponse.json({ ok: true });
}
