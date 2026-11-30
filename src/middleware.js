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

export function middleware(request) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get("bajaj_token")?.value;
  const payload = token ? decodeJwt(token) : null;
  const roleCode = payload?.roleCode || "";
  const isOperator = roleCode.startsWith("OPERATOR") || roleCode === "OT_SUPERVISOR";
  const isOTSupervisor = roleCode === "OT_SUPERVISOR";

  // If cookie exists but token is invalid or expired, clear it and route to /login
  if (token && !payload) {
    const isLogin = pathname === "/login";
    const res = isLogin
      ? NextResponse.next()
      : NextResponse.redirect(new URL("/login", request.url));
    res.cookies.delete("bajaj_token");
    res.cookies.set("bajaj_token", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 0,
      expires: new Date(0),
      path: "/",
    });
    return res;
  }

  // Require authentication for all protected routes
  if (pathname.startsWith("/admin") || pathname.startsWith("/operator")) {
    if (!token || !payload) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // Strict RBAC boundary: Operators & OT Supervisors cannot access /admin console routes
  if (pathname.startsWith("/admin") && isOperator) {
    if (isOTSupervisor) return NextResponse.redirect(new URL("/operator/overtime", request.url));
    if (roleCode === "OPERATOR_1") return NextResponse.redirect(new URL("/operator/counters", request.url));
    if (roleCode === "OPERATOR_2") return NextResponse.redirect(new URL("/operator/checksheets", request.url));
    if (roleCode === "OPERATOR_3") return NextResponse.redirect(new URL("/operator/tea-delivery", request.url));
    return NextResponse.redirect(new URL("/operator", request.url));
  }

  // OT Supervisor is locked strictly to /operator/overtime
  if (isOTSupervisor && pathname.startsWith("/operator") && !pathname.startsWith("/operator/overtime")) {
    return NextResponse.redirect(new URL("/operator/overtime", request.url));
  }

  // Route / and /login to role-appropriate home
  if (pathname === "/" || pathname === "/login") {
    if (token && payload) {
      if (roleCode === "OPERATOR_1") return NextResponse.redirect(new URL("/operator/counters", request.url));
      if (roleCode === "OPERATOR_2") return NextResponse.redirect(new URL("/operator/checksheets", request.url));
      if (roleCode === "OPERATOR_3") return NextResponse.redirect(new URL("/operator/tea-delivery", request.url));
      if (isOTSupervisor) return NextResponse.redirect(new URL("/operator/overtime", request.url));
      if (isOperator) return NextResponse.redirect(new URL("/operator", request.url));
      return NextResponse.redirect(new URL("/admin/dashboard", request.url));
    }
    if (pathname === "/") {
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/operator/:path*", "/login", "/"],
};
