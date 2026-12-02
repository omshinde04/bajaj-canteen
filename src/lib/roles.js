/**
 * Shared RBAC route & landing helpers safe for both Server Routes,
 * Edge Middleware, and Client Components.
 */

export function getRoleHomePath(roleCode = "") {
  if (roleCode === "OPERATOR_1") return "/operator/counters";
  if (roleCode === "OPERATOR_2") return "/operator/checksheets";
  if (roleCode === "OPERATOR_3") return "/operator/tea-delivery";
  if (roleCode === "OT_SUPERVISOR") return "/operator/overtime";
  if (roleCode === "OPERATOR") return "/operator";
  if (roleCode === "SUPER_ADMIN" || roleCode === "ADMIN") return "/admin/dashboard";
  return "/login?nosplash=1";
}

export function isOperatorRole(roleCode = "") {
  return roleCode.startsWith("OPERATOR") || roleCode === "OT_SUPERVISOR";
}

export function isOperatorPathAllowed(roleCode, pathname = "") {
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
