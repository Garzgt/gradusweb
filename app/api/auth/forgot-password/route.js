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

function resolveResetBaseUrl(request) {
  const configured = process.env.APP_BASE_URL?.trim();

  if (!configured) {
    return request.nextUrl.origin;
  }

  try {
    const url = new URL(configured);
    const isLocalHost = url.hostname === "localhost" || url.hostname === "127.0.0.1";

    if (process.env.NODE_ENV === "production" && isLocalHost) {
      return request.nextUrl.origin;
    }

    return url.origin;
  } catch {
    return request.nextUrl.origin;
  }
}

function getBrevoConfig() {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim();
  const senderName = process.env.BREVO_SENDER_NAME?.trim() || "GRADUS Admin Portal";

  const missing = [];
  if (!apiKey) missing.push("BREVO_API_KEY");
  if (!senderEmail) missing.push("BREVO_SENDER_EMAIL");

  if (missing.length > 0) {
    throw new Error(`Missing Brevo env: ${missing.join(", ")}`);
  }

  return { apiKey, senderEmail, senderName };
}

async function sendBrevoEmail(toEmail, resetLink) {
  const brevo = getBrevoConfig();

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-key": brevo.apiKey,
    },
    body: JSON.stringify({
      sender: {
        name: brevo.senderName,
        email: brevo.senderEmail,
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

  return res.json();
}

export async function POST(request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";

  if (isRateLimited(ip)) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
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

  const { data: profile } = await supabase
    .from("profiles")
    .select("user_id, email, app_role, is_active")
    .eq("email", normalizedEmail)
    .maybeSingle();

  if (
    !profile ||
    profile.is_active !== true ||
    !["super_admin", "program_coordinator", "program_coordinator_admin"].includes(profile.app_role)
  ) {
    return NextResponse.json(
      { error: "Email is not registered for an active admin account." },
      { status: 404 }
    );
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

  const resetBaseUrl = resolveResetBaseUrl(request);
  const resetLink = `${resetBaseUrl}/reset-password?token=${rawToken}`;

  let emailDispatchState = "sent";
  try {
    await sendBrevoEmail(normalizedEmail, resetLink);
  } catch (error) {
    emailDispatchState = "failed";

    await supabase.from("admin_audit_logs").insert({
      event: "forgot_password_email_failed",
      user_id: userId,
      metadata: {
        email: normalizedEmail,
        ip,
        reason: error instanceof Error ? error.message : "unknown",
      },
    });
  }

  await supabase
    .from("admin_audit_logs")
    .insert({
      event: "forgot_password_request",
      user_id: userId,
      metadata: {
        email: normalizedEmail,
        ip,
        email_dispatch: emailDispatchState,
      },
    });

  return NextResponse.json({ ok: true });
}
