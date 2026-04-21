import { NextResponse } from "next/server";
import { ROLE_REDIRECTS } from "./config/roles";

const TOKEN_REFRESH_ENDPOINT = "/auth/v1/token?grant_type=refresh_token";
const ACCESS_SKEW_SECONDS = 30;
const PERSISTENT_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

function isAccessTokenStillValid(token) {
  if (!token) return false;

  try {
    const payloadPart = token.split(".")[1];
    if (!payloadPart) return false;

    const normalized = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
    const payload = JSON.parse(atob(padded));

    if (typeof payload.exp !== "number") return false;

    const nowSeconds = Math.floor(Date.now() / 1000);
    return payload.exp > nowSeconds + ACCESS_SKEW_SECONDS;
  } catch {
    return false;
  }
}

function getCookieOptions(request, shouldRemember) {
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  const isHttps = forwardedProto === "https" || request.nextUrl.protocol === "https:";

  const base = {
    httpOnly: true,
    secure: isHttps,
    sameSite: "strict",
    path: "/",
  };

  return shouldRemember ? { ...base, maxAge: PERSISTENT_MAX_AGE_SECONDS } : base;
}

function clearAuthCookies(response, request) {
  const clearOpts = { ...getCookieOptions(request, false), maxAge: 0 };
  response.cookies.set("gradus_access_token", "", clearOpts);
  response.cookies.set("gradus_refresh_token", "", clearOpts);
  response.cookies.set("gradus_role", "", clearOpts);
  response.cookies.set("gradus_remember_me", "", clearOpts);
}

function getRoleRedirect(role) {
  return role ? ROLE_REDIRECTS[role] ?? null : null;
}

function redirectToLogin(request) {
  const loginUrl = new URL("/login", request.url);
  const response = NextResponse.redirect(loginUrl);

  clearAuthCookies(response, request);

  return response;
}

export async function middleware(request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.next();
  }

  const accessToken = request.cookies.get("gradus_access_token")?.value;
  const refreshToken = request.cookies.get("gradus_refresh_token")?.value;
  const role = request.cookies.get("gradus_role")?.value;
  const rememberCookie = request.cookies.get("gradus_remember_me")?.value;
  const isLoginRoute = request.nextUrl.pathname === "/login";

  if (isAccessTokenStillValid(accessToken)) {
    if (isLoginRoute) {
      const roleRedirect = getRoleRedirect(role);
      if (roleRedirect) {
        return NextResponse.redirect(new URL(roleRedirect, request.url));
      }
    }

    return NextResponse.next();
  }

  if (!refreshToken) {
    if (isLoginRoute) {
      const response = NextResponse.next();
      clearAuthCookies(response, request);
      return response;
    }

    return redirectToLogin(request);
  }

  let refreshData;
  try {
    const refreshRes = await fetch(`${supabaseUrl}${TOKEN_REFRESH_ENDPOINT}`, {
      method: "POST",
      headers: {
        apikey: supabaseAnonKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: "no-store",
    });

    if (!refreshRes.ok) {
      if (isLoginRoute) {
        const response = NextResponse.next();
        clearAuthCookies(response, request);
        return response;
      }

      return redirectToLogin(request);
    }

    refreshData = await refreshRes.json();
  } catch {
    if (isLoginRoute) {
      const response = NextResponse.next();
      clearAuthCookies(response, request);
      return response;
    }

    return redirectToLogin(request);
  }

  if (!refreshData?.access_token || !refreshData?.refresh_token) {
    if (isLoginRoute) {
      const response = NextResponse.next();
      clearAuthCookies(response, request);
      return response;
    }

    return redirectToLogin(request);
  }

  const nextRole =
    refreshData.user?.app_metadata?.role ??
    refreshData.user?.user_metadata?.role ??
    role ??
    "";

  const shouldRemember = rememberCookie === "1";
  const cookieOpts = getCookieOptions(request, shouldRemember);
  const roleRedirect = getRoleRedirect(nextRole);
  const response =
    isLoginRoute && roleRedirect
      ? NextResponse.redirect(new URL(roleRedirect, request.url))
      : NextResponse.next();

  response.cookies.set("gradus_access_token", refreshData.access_token, cookieOpts);
  response.cookies.set("gradus_refresh_token", refreshData.refresh_token, cookieOpts);
  if (nextRole) {
    response.cookies.set("gradus_role", nextRole, cookieOpts);
  }
  response.cookies.set("gradus_remember_me", shouldRemember ? "1" : "0", cookieOpts);

  return response;
}

export const config = {
  matcher: ["/login", "/admin/:path*", "/super-admin/:path*"],
};