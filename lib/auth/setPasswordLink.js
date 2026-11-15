import { supabaseAdmin } from "../supabaseAdmin";
import { randomBytes, createHash } from "crypto";

// Shared by every "create a login account and email them a set-password
// link" flow (teacher accounts, admin accounts) — originally lived only in
// user-role-management/teachers/route.js; extracted here once a second
// caller (admins/route.js) needed the identical mechanism, rather than
// copy-pasting the Brevo call and token logic a second time.

const RESET_EXPIRY_HOURS = 72;

function hashToken(raw) {
  return createHash("sha256").update(raw).digest("hex");
}

function buildEmailHtml(name, email, link) {
  return `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto">
      <div style="background:linear-gradient(135deg,#1c3356 0%,#2a4d7f 100%);padding:28px 32px;border-radius:10px 10px 0 0">
        <h1 style="color:#fff;margin:0;font-size:22px;font-weight:800;letter-spacing:-0.3px">GRADUS</h1>
        <p style="color:rgba(255,255,255,0.65);margin:4px 0 0;font-size:13px">Academic Governance System</p>
      </div>
      <div style="padding:32px;background:#F7F4EF;border-radius:0 0 10px 10px">
        <p style="color:#1F232B;font-size:15px;margin:0 0 8px">Hi <strong>${name}</strong>,</p>
        <p style="color:#4B5563;font-size:14px;margin:0 0 24px;line-height:1.6">
          Your GRADUS account has been created. Click the button below to set your password and get started.
        </p>
        <div style="background:#fff;border:1px solid #e5e7eb;border-radius:8px;padding:16px 18px;margin-bottom:24px">
          <p style="margin:0 0 4px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#9aabbc">Your Login Email</p>
          <p style="margin:0;font-size:14px;font-weight:600;color:#1c3356;font-family:monospace">${email}</p>
        </div>
        <div style="text-align:center;margin:0 0 24px">
          <a href="${link}" style="display:inline-block;background:linear-gradient(135deg,#1c3356 0%,#2a4d7f 100%);color:#fff;padding:14px 32px;border-radius:8px;text-decoration:none;font-weight:700;font-size:15px">
            Set Your Password
          </a>
        </div>
        <p style="color:#6B7280;font-size:13px;margin:0 0 8px">This link expires in <strong>72 hours</strong>. Do not share it with anyone.</p>
        <hr style="border:none;border-top:1px solid #D8D2C8;margin:20px 0"/>
        <p style="color:#9CA3AF;font-size:12px;margin:0">
          Need help? Contact your system administrator.<br/>
          GRADUS Academic Governance System
        </p>
      </div>
    </div>
  `;
}

async function sendSetPasswordEmail(toEmail, name, link) {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim();
  const senderName = process.env.BREVO_SENDER_NAME?.trim() || "Gradus Support";
  if (!apiKey || !senderEmail) throw new Error("Missing Brevo env vars");

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "Content-Type": "application/json", "api-key": apiKey },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: toEmail, name }],
      subject: "Set Up Your GRADUS Account",
      htmlContent: buildEmailHtml(name, toEmail, link),
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Brevo error: ${errText}`);
  }
}

// Creates the token, emails the link, and audits a failure if the email
// didn't go out — never throws on email failure, since the account itself
// is already created by the time this runs; the caller decides what
// "emailSent: false" means for its own audit event. emailFailedEvent is
// optional — teacher account flows pass null since teacher account
// management belongs to the separate Desktop/Mobile apps and is
// deliberately not part of this web app's audit trail (admin account
// flows still pass a real event name and keep logging as before).
export async function issueSetPasswordLink(userId, email, name, baseUrl, emailFailedEvent, emailFailedMetadata = {}) {
  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + RESET_EXPIRY_HOURS * 60 * 60 * 1000).toISOString();

  await supabaseAdmin.from("password_reset_tokens").insert({
    user_id: userId,
    token_hash: tokenHash,
    expires_at: expiresAt,
  });

  const link = `${baseUrl}/reset-password?token=${rawToken}`;
  let emailSent = true;
  try {
    await sendSetPasswordEmail(email, name, link);
  } catch (err) {
    emailSent = false;
    if (emailFailedEvent) {
      await supabaseAdmin.from("admin_audit_logs").insert({
        event: emailFailedEvent,
        metadata: { ...emailFailedMetadata, email, reason: err.message },
      });
    }
  }
  return emailSent;
}

export function resolveBaseUrl(request) {
  const configured = process.env.APP_BASE_URL?.trim();
  if (!configured) return request.nextUrl.origin;
  try {
    const url = new URL(configured);
    const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (process.env.NODE_ENV === "production" && isLocal) return request.nextUrl.origin;
    return url.origin;
  } catch {
    return request.nextUrl.origin;
  }
}
