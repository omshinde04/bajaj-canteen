import { NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/rbac";
import { resolveUserModules } from "@/lib/roles";
import { extractToken, verifyToken, signToken } from "@/lib/auth";

export async function GET(req) {
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { user } = auth;
    const effectiveModules = user.effectiveModules || resolveUserModules(user);
    const liveRoleCode = user.role?.code || "";

    const response = NextResponse.json({
      authenticated: true,
      user: {
        id: user.id || user._id,
        employeeId: user.employeeId,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        assignedShift: user.assignedShift,
        assignedModules: user.assignedModules,
        effectiveModules,
      },
    });

    // Keep HTTP-only JWT cookie synced if role or Admin-assigned modules changed in DB
    const currentToken = extractToken(req);
    const decoded = currentToken ? verifyToken(currentToken) : null;
    const tokenModules = Array.isArray(decoded?.modules) ? decoded.modules.join(",") : null;
    const liveModulesStr = effectiveModules.join(",");

    if (decoded && (decoded.roleCode !== liveRoleCode || tokenModules !== liveModulesStr)) {
      const refreshedToken = signToken({
        userId: String(user.id || user._id),
        email: user.email,
        roleCode: liveRoleCode,
        modules: effectiveModules,
      });
      response.cookies.set("bajaj_token", refreshedToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 8 * 60 * 60,
        path: "/",
      });
    }

    return response;
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to retrieve user profile" },
      { status: 500 }
    );
  }
}
