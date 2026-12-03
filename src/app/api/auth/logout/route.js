import { NextResponse } from "next/server";
import { extractToken, verifyToken } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import cache from "@/lib/cache";

function clearAuthCookie(response) {
  response.cookies.delete("bajaj_token");
  response.cookies.set("bajaj_token", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
    expires: new Date(0),
    path: "/",
  });
  return response;
}

export async function POST(req) {
  try {
    const token = extractToken(req);
    if (token) {
      const decoded = verifyToken(token);
      if (decoded?.userId) {
        // Invalidate cached session
        await cache.del(`user:session:${decoded.userId}`);
        await recordAuditLog({
          actorId: decoded.userId,
          action: "LOGOUT",
          module: "Auth",
          req,
        });
      }
    }

    const response = NextResponse.json({
      success: true,
      message: "Successfully logged out",
    });

    return clearAuthCookie(response);
  } catch (error) {
    const response = NextResponse.json(
      { error: "Error during logout" },
      { status: 500 }
    );
    return clearAuthCookie(response);
  }
}

export async function GET(req) {
  const token = extractToken(req);
  if (token) {
    const decoded = verifyToken(token);
    if (decoded?.userId) {
      await cache.del(`user:session:${decoded.userId}`);
    }
  }
  const { searchParams } = new URL(req.url);
  const nextParam = searchParams.get("next") || "/login?nosplash=1";
  const safeNext =
    nextParam.startsWith("/") && !nextParam.startsWith("//")
      ? nextParam
      : "/login?nosplash=1";
  const response = NextResponse.redirect(new URL(safeNext, req.url));
  return clearAuthCookie(response);
}
