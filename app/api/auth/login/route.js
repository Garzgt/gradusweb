import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { ADMIN_ROLES, ROLE_REDIRECTS } from "../../../../config/roles";

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX = 5;
const attempts = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  const entry = attempts.get(ip) ?? { count: 0, windowStart: now };

  if (now - entry.windowStart > RATE_WINDOW_MS) {
    entry.count = 0;
    entry.windowStart = now;
  }

  entry.count += 1;
  attempts.set(ip, entry);
  return entry.count > RATE_MAX;
}

async function verifyCaptcha(token) {
  const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `secret=${process.env.RECAPTCHA_SECRET_KEY}&response=${encodeURIComponent(token)}`,
  });
  const data = await res.json();
  return data.success === true;
}

export async function POST(request) {
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  const isHttps = forwardedProto === "https" || request.nextUrl.protocol === "https:";
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";

  if (isRateLimited(ip)) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const { email, password, captchaToken, rememberMe } = body ?? {};

  if (!email || typeof email !== "string" || !password || typeof password !== "string" || !captchaToken) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const captchaOk = await verifyCaptcha(captchaToken);
  if (!captchaOk) {
    return NextResponse.json(
      { error: "Invalid credentials or verification failed. Please try again." },
      { status: 401 }
    );
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data?.session) {
    return NextResponse.json(
      { error: "Invalid credentials or verification failed. Please try again." },
      { status: 401 }
    );
  }

  const user = data.user;
  const role = user.app_metadata?.role ?? user.user_metadata?.role;

  if (!role || !ADMIN_ROLES.includes(role)) {
    return NextResponse.json(
      { error: "Invalid credentials or verification failed. Please try again." },
      { status: 401 }
    );
  }

  const redirectTo = ROLE_REDIRECTS[role] ?? "/admin";
  const shouldRemember = rememberMe === true || rememberMe === "true";

  const cookieBase = {
    httpOnly: true,
    secure: isHttps,
    sameSite: "strict",
    path: "/",
  };

  const persistentLifetime = shouldRemember ? { maxAge: 7 * 24 * 60 * 60 } : {};

  const response = NextResponse.json({ redirectTo });

  response.cookies.set("gradus_access_token", data.session.access_token, {
    ...cookieBase,
    ...persistentLifetime,
  });
  response.cookies.set("gradus_refresh_token", data.session.refresh_token, {
    ...cookieBase,
    ...persistentLifetime,
  });
  response.cookies.set("gradus_role", role, {
    ...cookieBase,
    ...persistentLifetime,
  });
  response.cookies.set("gradus_remember_me", shouldRemember ? "1" : "0", {
    ...cookieBase,
    ...persistentLifetime,
  });

  return response;
}
