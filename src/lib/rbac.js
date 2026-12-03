import { NextResponse } from "next/server";
import { extractToken, verifyToken } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import Role from "@/models/Role";
import Department from "@/models/Department";
import Shift from "@/models/Shift";
import cache from "@/lib/cache";
import {
  hasModuleAccess,
  resolveUserModules,
  canAccessDepartmentChecksheet,
} from "@/lib/roles";

/**
 * Authenticates request, extracts current user, and checks permissions against cached Role.
 */
export async function authenticateRequest(req) {
  const token = extractToken(req);
  if (!token) {
    return { authenticated: false, error: "Authentication token missing", status: 401 };
  }

  const decoded = verifyToken(token);
  if (!decoded || !decoded.userId) {
    return { authenticated: false, error: "Invalid or expired session token", status: 401 };
  }

  try {
    // Check cache for user profile + permissions
    const cacheKey = `user:session:${decoded.userId}`;
    const cachedUser = await cache.get(cacheKey);

    if (cachedUser) {
      if (!Array.isArray(cachedUser.effectiveModules)) {
        cachedUser.effectiveModules = resolveUserModules(cachedUser);
      }
      return { authenticated: true, user: cachedUser };
    }

    await connectDB();
    const user = await User.findById(decoded.userId)
      .select("-password")
      .populate("role")
      .populate("department")
      .populate("assignedShift")
      .lean();

    if (!user || !user.isActive) {
      return { authenticated: false, error: "Account inactive or not found", status: 403 };
    }

    user.effectiveModules = resolveUserModules(user);

    // Cache user session for 5 minutes (300s)
    await cache.set(cacheKey, user, 300);

    return { authenticated: true, user };
  } catch (err) {
    console.error("[RBAC Auth Error]", {
      userId: decoded.userId,
      error: err?.message,
    });
    return {
      authenticated: false,
      error: "Authentication service temporarily unavailable. Please retry.",
      status: 503,
    };
  }
}

/**
 * Route protection wrapper: checks if user has the required permission
 */
export function requirePermission(requiredPermission) {
  return (handler) => {
    return async (req, context = {}) => {
      const auth = await authenticateRequest(req);
      if (!auth.authenticated) {
        return NextResponse.json({ error: auth.error }, { status: auth.status });
      }

      const { user } = auth;
      const permissions = user.role?.permissions || [];

      // Super Admin and Admin role codes bypass all permission checks
      if (
        user.role?.code === "SUPER_ADMIN" ||
        user.role?.code === "ADMIN" ||
        permissions.includes(requiredPermission)
      ) {
        return handler(req, { ...context, user });
      }

      return NextResponse.json(
        {
          error: "Forbidden: You do not have permission to perform this action",
          requiredPermission,
          userRole: user.role?.name,
        },
        { status: 403 }
      );
    };
  };
}

/**
 * Module-level RBAC check for operator workspace APIs.
 * Admins & Super Admins always retain full access.
 */
export function checkModuleAuthorization(user, moduleKey) {
  if (hasModuleAccess(user, moduleKey)) {
    return null;
  }
  return NextResponse.json(
    {
      error: `Forbidden: Your account does not have access to the "${moduleKey}" workspace module.`,
      requiredModule: moduleKey,
      userRole: user?.role?.name || "Operator",
    },
    { status: 403 }
  );
}

/**
 * Department-level RBAC check for checksheet templates and submissions.
 */
export function checkDepartmentChecksheetAuthorization(user, resource) {
  if (canAccessDepartmentChecksheet(user, resource)) {
    return null;
  }
  return NextResponse.json(
    {
      error: "Forbidden: This checksheet belongs to another department.",
      userDepartment: user?.department?.name || null,
    },
    { status: 403 }
  );
}
