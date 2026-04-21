import { NextResponse } from "next/server";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const { token } = body ?? {};
  if (!token || typeof token !== "string") {
    return NextResponse.json({ success: false, error: "Missing token." }, { status: 400 });
  }

  const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `secret=${process.env.RECAPTCHA_SECRET_KEY}&response=${encodeURIComponent(token)}`,
  });

  const data = await res.json();
  if (!data.success) {
    return NextResponse.json({ success: false }, { status: 200 });
  }

  return NextResponse.json({ success: true });
}
