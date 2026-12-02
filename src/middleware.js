import { NextResponse } from "next/server";

function decodeJwt(token) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const jsonStr = atob(base64);
    const parsed = JSON.parse(jsonStr);
    // Reject expired tokens
    if (parsed?.exp && Date.now() >= parsed.exp * 1000) {
      return null;
    }
    return parsed;
  } catch (err) {
    return null;
  }
}

function withNoStore(res) {
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.headers.set("Pragma", "no-cache");
  res.headers.set("Expires", "0");
  return res;
}

function getRoleHome(roleCode = "") {
  if (roleCode === "OPERATOR_1") return "/operator/counters";
  if (roleCode === "OPERATOR_2") return "/operator/checksheets";
  if (roleCode === "OPERATOR_3") return "/operator/tea-delivery";
  if (roleCode === "OT_SUPERVISOR") return "/operator/overtime";
  if (roleCode === "OPERATOR") return "/operator";
  return "/admin/dashboard";
}

function isRouteAllowedForOperator(roleCode, pathname) {
  if (roleCode === "OT_SUPERVISOR") {
    return pathname.startsWith("/operator/overtime");
  }
  if (roleCode === "OPERATOR_1") {
    return (
      pathname === "/operator" ||
      pathname.startsWith("/operator/counters") ||
      pathname.startsWith("/operator/biscuit-audit")
    );
  }
  if (roleCode === "OPERATOR_2") {
    return (
      pathname === "/operator" ||
      pathname.startsWith("/operator/checksheets") ||
      pathname.startsWith("/operator/execute") ||
      pathname.startsWith("/operator/biscuit-audit")
    );
  }
  if (roleCode === "OPERATOR_3") {
    return pathname === "/operator" || pathname.startsWith("/operator/tea-delivery");
  }
  return true;
}

export function middleware(request) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get("bajaj_token")?.value;
  const payload = token ? decodeJwt(token) : null;
  const roleCode = payload?.roleCode || "";
  const isOperator = roleCode.startsWith("OPERATOR") || roleCode === "OT_SUPERVISOR";

  // If cookie exists but token is invalid or expired, clear it and route to /login
  if (token && !payload) {
    const isLogin = pathname === "/login";
    const res = isLogin
      ? NextResponse.next()
      : NextResponse.redirect(new URL("/login?expired=1", request.url));
    res.cookies.delete("bajaj_token");
    res.cookies.set("bajaj_token", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 0,
      expires: new Date(0),
      path: "/",
    });
    return withNoStore(res);
  }

  // Require authentication for all protected routes
  if (pathname.startsWith("/admin") || pathname.startsWith("/operator")) {
    if (!token || !payload) {
      const loginUrl = new URL("/login?nosplash=1", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return withNoStore(NextResponse.redirect(loginUrl));
    }
  }

  // Strict RBAC boundary: Operators & OT Supervisors cannot access /admin console routes
  if (pathname.startsWith("/admin") && isOperator) {
    return withNoStore(NextResponse.redirect(new URL(getRoleHome(roleCode), request.url)));
  }

  // Enforce per-operator workspace isolation across /operator/* sub-routes
  if (isOperator && pathname.startsWith("/operator") && !isRouteAllowedForOperator(roleCode, pathname)) {
    return withNoStore(NextResponse.redirect(new URL(getRoleHome(roleCode), request.url)));
  }

  // Route / and /login to role-appropriate home when already authenticated
  if (pathname === "/" || pathname === "/login") {
    if (token && payload) {
      return withNoStore(NextResponse.redirect(new URL(getRoleHome(roleCode), request.url)));
    }
    if (pathname === "/") {
      return withNoStore(NextResponse.redirect(new URL("/login", request.url)));
    }
  }

  return withNoStore(NextResponse.next());
}

export const config = {
  matcher: ["/admin/:path*", "/operator/:path*", "/login", "/"],
};
