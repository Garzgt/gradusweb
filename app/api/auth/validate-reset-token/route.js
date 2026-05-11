import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createHash } from "crypto";

function hashToken(raw) {
  return createHash("sha256").update(raw).digest("hex");
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const token = body?.token;
  if (!token || typeof token !== "string") {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const tokenHash = hashToken(token);
  const now = new Date().toISOString();

  const { data: tokenRow } = await supabase
    .from("password_reset_tokens")
    .select("id, user_id")
    .eq("token_hash", tokenHash)
    .is("used_at", null)
    .gt("expires_at", now)
    .maybeSingle();

  if (!tokenRow) {
    return NextResponse.json({ error: "Reset link is invalid or has expired." }, { status: 400 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("app_role")
    .eq("user_id", tokenRow.user_id)
    .maybeSingle();

  return NextResponse.json({ ok: true, app_role: profile?.app_role ?? null });
}