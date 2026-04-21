import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function POST() {
  const cookieStore = await cookies();
  const isProd = process.env.NODE_ENV === "production";

  const clearOpts = { httpOnly: true, secure: isProd, sameSite: "strict", path: "/", maxAge: 0 };

  const response = NextResponse.json({ ok: true });
  response.cookies.set("gradus_access_token", "", clearOpts);
  response.cookies.set("gradus_refresh_token", "", clearOpts);
  response.cookies.set("gradus_role", "", clearOpts);

  return response;
}
