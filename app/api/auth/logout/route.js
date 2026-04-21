import { NextResponse } from "next/server";

export async function POST(request) {
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  const isHttps = forwardedProto === "https" || request.nextUrl.protocol === "https:";

  const clearOpts = { httpOnly: true, secure: isHttps, sameSite: "strict", path: "/", maxAge: 0 };

  const response = NextResponse.json({ ok: true });
  response.cookies.set("gradus_access_token", "", clearOpts);
  response.cookies.set("gradus_refresh_token", "", clearOpts);
  response.cookies.set("gradus_role", "", clearOpts);
  response.cookies.set("gradus_remember_me", "", clearOpts);

  return response;
}
