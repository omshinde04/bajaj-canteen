import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import {
  OPERATOR_MODULE_KEYS,
  resolveUserModules,
  hasModuleAccess,
  getRoleHomePath,
  isOperatorPathAllowed,
  getScopedDepartmentId,
  canAccessDepartmentChecksheet,
} from "@/lib/roles";
import {
  checkModuleAuthorization,
  checkDepartmentChecksheetAuthorization,
} from "@/lib/rbac";
import { middleware } from "@/middleware";

function makeFakeJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(
    JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, ...payload })
  ).toString("base64url");
  return `${header}.${body}.sig`;
}

function makeReq(path, token) {
  const headers = token ? { cookie: `bajaj_token=${token}` } : {};
  return new NextRequest(`https://bajaj-canteen-nu.vercel.app${path}`, { headers });
}

describe("Admin-Controlled Module RBAC", () => {
  it("gives Admins and Super Admins full access to all operator modules", () => {
    const superAdmin = { role: { code: "SUPER_ADMIN" } };
    const admin = { role: { code: "ADMIN" }, assignedModules: [] };

    expect(resolveUserModules(superAdmin)).toEqual(OPERATOR_MODULE_KEYS);
    expect(resolveUserModules(admin)).toEqual(OPERATOR_MODULE_KEYS);
    for (const key of OPERATOR_MODULE_KEYS) {
      expect(hasModuleAccess(superAdmin, key)).toBe(true);
      expect(hasModuleAccess(admin, key)).toBe(true);
    }
  });

  it("denies all workspace modules by default to generic OPERATOR or custom roles until Admin assigns them", () => {
    const unconfiguredHousekeeping = { role: { code: "OPERATOR" } };
    const customRoleOp = { role: { code: "OPERATOR_4" } };

    expect(resolveUserModules(unconfiguredHousekeeping)).toEqual([]);
    expect(resolveUserModules(customRoleOp)).toEqual([]);
    expect(hasModuleAccess(unconfiguredHousekeeping, "counters")).toBe(false);
    expect(hasModuleAccess(unconfiguredHousekeeping, "tea-delivery")).toBe(false);
    expect(isOperatorPathAllowed(unconfiguredHousekeeping, "/operator/counters")).toBe(false);
    expect(isOperatorPathAllowed(unconfiguredHousekeeping, "/operator/tea-delivery")).toBe(false);
    expect(isOperatorPathAllowed(unconfiguredHousekeeping, "/operator")).toBe(true);
    expect(getRoleHomePath(unconfiguredHousekeeping)).toBe("/operator");
  });

  it("enforces exact Admin-assigned modules for an operator (e.g. Tea Logistics only)", () => {
    const kettleOp = {
      role: { code: "OPERATOR" },
      assignedModules: ["tea-delivery"],
    };

    expect(resolveUserModules(kettleOp)).toEqual(["tea-delivery"]);
    expect(hasModuleAccess(kettleOp, "tea-delivery")).toBe(true);
    expect(hasModuleAccess(kettleOp, "counters")).toBe(false);
    expect(hasModuleAccess(kettleOp, "checksheets")).toBe(false);
    expect(getRoleHomePath(kettleOp)).toBe("/operator/tea-delivery");
    expect(isOperatorPathAllowed(kettleOp, "/operator/tea-delivery")).toBe(true);
    expect(isOperatorPathAllowed(kettleOp, "/operator/counters")).toBe(false);
    expect(isOperatorPathAllowed(kettleOp, "/operator/overtime")).toBe(false);
  });

  it("allows multi-module custom assignments and preserves legacy role defaults when un-overridden", () => {
    const multiOp = {
      role: { code: "OPERATOR" },
      assignedModules: ["checksheets", "overtime"],
    };

    expect(getRoleHomePath(multiOp)).toBe("/operator");
    expect(isOperatorPathAllowed(multiOp, "/operator/execute/abc123")).toBe(true);
    expect(isOperatorPathAllowed(multiOp, "/operator/overtime")).toBe(true);
    expect(isOperatorPathAllowed(multiOp, "/operator/tea-delivery")).toBe(false);

    expect(resolveUserModules("OPERATOR_1")).toEqual(["counters", "biscuit-audit"]);
    expect(resolveUserModules("OPERATOR_2")).toEqual(["checksheets", "biscuit-audit"]);
    expect(resolveUserModules("OPERATOR_3")).toEqual(["tea-delivery"]);
    expect(resolveUserModules("OT_SUPERVISOR")).toEqual(["overtime"]);
  });

  it("isolates custom operator routes in Edge middleware using token module claims", () => {
    const opToken = makeFakeJwt({
      userId: "u_kettle",
      roleCode: "OPERATOR",
      modules: ["tea-delivery"],
    });

    const allowedRes = middleware(makeReq("/operator/tea-delivery", opToken));
    expect(allowedRes.status).toBe(200);

    const blockedRes = middleware(makeReq("/operator/counters", opToken));
    expect(blockedRes.status).toBe(307);
    expect(blockedRes.headers.get("location")).toBe(
      "https://bajaj-canteen-nu.vercel.app/operator/tea-delivery"
    );

    const zeroModToken = makeFakeJwt({
      userId: "u_hk",
      roleCode: "OPERATOR",
      modules: [],
    });
    const zeroHubRes = middleware(makeReq("/operator", zeroModToken));
    expect(zeroHubRes.status).toBe(200);
    const zeroBlockedRes = middleware(makeReq("/operator/checksheets", zeroModToken));
    expect(zeroBlockedRes.status).toBe(307);
    expect(zeroBlockedRes.headers.get("location")).toBe(
      "https://bajaj-canteen-nu.vercel.app/operator"
    );
  });

  it("returns 403 from checkModuleAuthorization when operator calls an unauthorized API module", () => {
    const opUser = {
      role: { code: "OPERATOR", name: "Operator" },
      assignedModules: ["checksheets"],
    };

    const allowed = checkModuleAuthorization(opUser, "checksheets");
    expect(allowed).toBeNull();

    const denied = checkModuleAuthorization(opUser, "tea-delivery");
    expect(denied).not.toBeNull();
    expect(denied.status).toBe(403);
  });

  it("enforces department-level RBAC scoping on checksheets and submissions", () => {
    const housekeepingOp = {
      role: { code: "OPERATOR", name: "Operator" },
      department: { _id: "dept_hk", name: "House Keeping" },
      assignedModules: ["checksheets"],
    };
    const safetyOp = {
      role: { code: "OPERATOR", name: "Operator" },
      department: { _id: "dept_safety", name: "Safety Department" },
      assignedModules: ["checksheets"],
    };
    const unassignedOp = {
      role: { code: "OPERATOR_2", name: "Operator 2" },
      department: null,
    };
    const adminUser = {
      role: { code: "SUPER_ADMIN", name: "Super Admin" },
      department: { _id: "dept_hk", name: "House Keeping" },
    };

    const hkCheckSheet = { _id: "cs_hk_1", department: { _id: "dept_hk", name: "House Keeping" } };
    const safetyCheckSheet = { _id: "cs_saf_1", department: "dept_safety" };

    expect(getScopedDepartmentId(housekeepingOp)).toBe("dept_hk");
    expect(getScopedDepartmentId(unassignedOp)).toBeNull();
    expect(getScopedDepartmentId(adminUser)).toBeNull();

    // House Keeping sees ONLY House Keeping checksheets
    expect(canAccessDepartmentChecksheet(housekeepingOp, hkCheckSheet)).toBe(true);
    expect(canAccessDepartmentChecksheet(housekeepingOp, safetyCheckSheet)).toBe(false);
    expect(checkDepartmentChecksheetAuthorization(housekeepingOp, hkCheckSheet)).toBeNull();
    const crossDeptDenied = checkDepartmentChecksheetAuthorization(housekeepingOp, safetyCheckSheet);
    expect(crossDeptDenied).not.toBeNull();
    expect(crossDeptDenied.status).toBe(403);

    // Safety sees ONLY Safety checksheets
    expect(canAccessDepartmentChecksheet(safetyOp, safetyCheckSheet)).toBe(true);
    expect(canAccessDepartmentChecksheet(safetyOp, hkCheckSheet)).toBe(false);

    // Operator without an assigned department sees ZERO department checksheets (strict isolation)
    expect(canAccessDepartmentChecksheet(unassignedOp, hkCheckSheet)).toBe(false);
    expect(canAccessDepartmentChecksheet(unassignedOp, safetyCheckSheet)).toBe(false);

    // Admin sees all departments
    expect(canAccessDepartmentChecksheet(adminUser, hkCheckSheet)).toBe(true);
    expect(canAccessDepartmentChecksheet(adminUser, safetyCheckSheet)).toBe(true);
  });
});
