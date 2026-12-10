/**
 * Shared RBAC route, module-permission & landing helpers safe for
 * Server Routes, Edge Middleware, and Client Components.
 */

export const OPERATOR_MODULE_KEYS = [
  "counters",
  "checksheets",
  "tea-delivery",
  "biscuit-audit",
  "overtime",
  "garbage",
];

export const OPERATOR_MODULES = [
  {
    key: "counters",
    label: "Meal Counters",
    shortLabel: "Counters",
    description: "Shift 1, General, Shift 2, Shift 3 & VIP plate counts",
    homePath: "/operator/counters",
    pathPrefixes: ["/operator/counters"],
  },
  {
    key: "checksheets",
    label: "Checksheets",
    shortLabel: "Checksheets",
    description: "Daily Kitchen (0–25) & Machine JH (26–50+) inspections",
    homePath: "/operator/checksheets",
    pathPrefixes: ["/operator/checksheets", "/operator/execute"],
  },
  {
    key: "tea-delivery",
    label: "Tea Logistics (Kettle Liters)",
    shortLabel: "Tea Logistics",
    description: "Shop floor kettle deliveries, returns & wastage tracking",
    homePath: "/operator/tea-delivery",
    pathPrefixes: ["/operator/tea-delivery"],
  },
  {
    key: "biscuit-audit",
    label: "Biscuit Stock Audit",
    shortLabel: "Biscuit Audit",
    description: "Parle-G & pantry opening, intake & closing balance",
    homePath: "/operator/biscuit-audit",
    pathPrefixes: ["/operator/biscuit-audit"],
  },
  {
    key: "overtime",
    label: "Department Overtime",
    shortLabel: "Overtime (OT)",
    description: "BAL & Contract Labour 3-hour & 2-hour OT headcount logs",
    homePath: "/operator/overtime",
    pathPrefixes: ["/operator/overtime"],
  },
  {
    key: "garbage",
    label: "Garbage & Waste Log",
    shortLabel: "Garbage Log",
    description: "Food waste, dry waste & wet waste tracking with live photos",
    homePath: "/operator/garbage",
    pathPrefixes: ["/operator/garbage"],
  },
];

export const DEFAULT_ROLE_MODULES = {
  SUPER_ADMIN: [...OPERATOR_MODULE_KEYS],
  ADMIN: [...OPERATOR_MODULE_KEYS],
  OPERATOR_1: ["counters", "biscuit-audit"],
  OPERATOR_2: ["checksheets", "biscuit-audit"],
  OPERATOR_3: ["tea-delivery"],
  OT_SUPERVISOR: ["overtime"],
  // Generic OPERATOR or custom roles get zero modules by default until Admin explicitly assigns them.
  OPERATOR: [],
};

const VALID_MODULE_SET = new Set(OPERATOR_MODULE_KEYS);

export function sanitizeModuleList(modules) {
  if (!Array.isArray(modules)) return [];
  const seen = new Set();
  const clean = [];
  for (const m of modules) {
    if (typeof m === "string" && VALID_MODULE_SET.has(m) && !seen.has(m)) {
      seen.add(m);
      clean.push(m);
    }
  }
  return clean;
}

/**
 * Resolves the effective list of operator workspace modules for a user or (roleCode, assignedModules) pair.
 */
export function resolveUserModules(userOrRoleCode, explicitModules) {
  let roleCode = "";
  let rawModules = explicitModules;

  if (userOrRoleCode && typeof userOrRoleCode === "object") {
    roleCode = userOrRoleCode.role?.code || userOrRoleCode.roleCode || "";
    if (rawModules === undefined) {
      rawModules = Array.isArray(userOrRoleCode.assignedModules)
        ? userOrRoleCode.assignedModules
        : Array.isArray(userOrRoleCode.effectiveModules)
        ? userOrRoleCode.effectiveModules
        : Array.isArray(userOrRoleCode.modules)
        ? userOrRoleCode.modules
        : undefined;
    }
  } else {
    roleCode = userOrRoleCode || "";
  }

  if (roleCode === "SUPER_ADMIN" || roleCode === "ADMIN") {
    return [...OPERATOR_MODULE_KEYS];
  }

  // If Admin explicitly configured assignedModules (even if empty []), obey strictly.
  if (Array.isArray(rawModules)) {
    return sanitizeModuleList(rawModules);
  }

  if (Object.prototype.hasOwnProperty.call(DEFAULT_ROLE_MODULES, roleCode)) {
    return [...DEFAULT_ROLE_MODULES[roleCode]];
  }

  // Any newly created / unknown custom operator role defaults to least-privilege (no modules).
  return [];
}

export function isAdminRole(userOrRoleCode) {
  const roleCode =
    userOrRoleCode && typeof userOrRoleCode === "object"
      ? userOrRoleCode.role?.code || userOrRoleCode.roleCode || ""
      : userOrRoleCode || "";
  return roleCode === "SUPER_ADMIN" || roleCode === "ADMIN";
}

export function isOperatorRole(userOrRoleCode = "") {
  const roleCode =
    userOrRoleCode && typeof userOrRoleCode === "object"
      ? userOrRoleCode.role?.code || userOrRoleCode.roleCode || ""
      : userOrRoleCode || "";
  if (!roleCode) return false;
  return !isAdminRole(roleCode);
}

export function hasModuleAccess(userOrRoleCode, moduleKey, explicitModules) {
  if (!moduleKey) return false;
  if (isAdminRole(userOrRoleCode)) return true;
  return resolveUserModules(userOrRoleCode, explicitModules).includes(moduleKey);
}

/**
 * Returns the string ObjectId of the user's assigned department, or null if unassigned/plant-wide.
 */
export function getUserDepartmentId(user) {
  if (!user || typeof user !== "object") return null;
  const dept = user.department;
  if (!dept) return null;
  if (typeof dept === "object") {
    return dept._id ? String(dept._id) : null;
  }
  return String(dept);
}

/**
 * Returns the department ObjectId to strictly lock checksheet visibility to,
 * or null if user has plant-wide access (Admin/Super Admin or Department: None / All).
 */
export function getScopedDepartmentId(user) {
  if (!user || isAdminRole(user)) return null;
  return getUserDepartmentId(user);
}

/**
 * Verifies whether a user is allowed to view/submit a given checksheet or submission
 * based on strict department-level RBAC scoping.
 * - Admins / Super Admins can access all departments.
 * - Non-admin operators MUST have an assigned department matching the resource's department.
 */
export function canAccessDepartmentChecksheet(user, resource) {
  if (isAdminRole(user)) return true;
  const scopedDeptId = getScopedDepartmentId(user);
  if (!scopedDeptId) return false; // Unassigned department operators see 0 department checksheets

  const targetDept = resource?.department;
  const targetDeptId =
    targetDept && typeof targetDept === "object"
      ? targetDept._id
        ? String(targetDept._id)
        : null
      : targetDept
      ? String(targetDept)
      : null;

  return Boolean(targetDeptId && targetDeptId === scopedDeptId);
}

export function getModuleForPath(pathname = "") {
  if (!pathname) return null;
  for (const mod of OPERATOR_MODULES) {
    if (mod.pathPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/"))) {
      return mod;
    }
  }
  return null;
}

export function getRoleHomePath(userOrRoleCode = "", explicitModules) {
  let roleCode = "";
  let modulesArg = explicitModules;

  if (userOrRoleCode && typeof userOrRoleCode === "object") {
    roleCode = userOrRoleCode.role?.code || userOrRoleCode.roleCode || "";
    if (modulesArg === undefined) {
      modulesArg = Array.isArray(userOrRoleCode.assignedModules)
        ? userOrRoleCode.assignedModules
        : Array.isArray(userOrRoleCode.effectiveModules)
        ? userOrRoleCode.effectiveModules
        : Array.isArray(userOrRoleCode.modules)
        ? userOrRoleCode.modules
        : undefined;
    }
  } else {
    roleCode = userOrRoleCode || "";
  }

  if (!roleCode) return "/login?nosplash=1";
  if (isAdminRole(roleCode)) return "/admin/dashboard";

  // Preserve exact default routes for legacy specialized role codes when no custom override exists
  if (!Array.isArray(modulesArg)) {
    if (roleCode === "OPERATOR_1") return "/operator/counters";
    if (roleCode === "OPERATOR_2") return "/operator/checksheets";
    if (roleCode === "OPERATOR_3") return "/operator/tea-delivery";
    if (roleCode === "OT_SUPERVISOR") return "/operator/overtime";
    if (roleCode === "OPERATOR") return "/operator";
  }

  const allowed = resolveUserModules(roleCode, modulesArg);
  if (allowed.length === 1) {
    const mod = OPERATOR_MODULES.find((m) => m.key === allowed[0]);
    if (mod) return mod.homePath;
  }

  return "/operator";
}

export function isOperatorPathAllowed(userOrRoleCode, pathname = "", explicitModules) {
  if (isAdminRole(userOrRoleCode)) return true;

  const roleCode =
    userOrRoleCode && typeof userOrRoleCode === "object"
      ? userOrRoleCode.role?.code || userOrRoleCode.roleCode || ""
      : userOrRoleCode || "";

  if (!roleCode) return false;

  const targetModule = getModuleForPath(pathname);

  // Hub page (/operator): allowed unless OT_SUPERVISOR single-tool lock
  if (pathname === "/operator") {
    const allowed = resolveUserModules(userOrRoleCode, explicitModules);
    if (roleCode === "OT_SUPERVISOR" && allowed.length === 1 && allowed[0] === "overtime") {
      return false;
    }
    return true;
  }

  if (!targetModule) {
    // Unknown sub-path inside /operator: deny by default so Next.js not-found or home guard handles safely
    return false;
  }

  return hasModuleAccess(userOrRoleCode, targetModule.key, explicitModules);
}
