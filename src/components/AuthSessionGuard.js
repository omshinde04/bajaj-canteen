"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  fetchCurrentUser,
  getRoleHomePath,
  clearCachedUser,
} from "@/lib/client-session";
import { syncExistingPushSubscription } from "@/lib/browser-push";

function isOperatorRole(roleCode = "") {
  return roleCode.startsWith("OPERATOR") || roleCode === "OT_SUPERVISOR";
}

function isOperatorPathAllowed(roleCode, pathname = "") {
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

/**
 * Runtime session & history guard preventing BFCache leaks or cross-role
 * navigation after logout + re-login on browser Back/Forward buttons.
 */
export default function AuthSessionGuard({ scope = "operator" }) {
  const pathname = usePathname();
  const lockedUserIdRef = useRef(null);

  useEffect(() => {
    let active = true;

    const verifySession = async () => {
      const user = await fetchCurrentUser({ force: true });
      if (!active) return;

      if (!user) {
        clearCachedUser();
        window.location.replace("/login?nosplash=1");
        return;
      }

      const currentId = String(user.id || user._id || "");
      const roleCode = user.role?.code || "";

      // Detect account switch (e.g. Admin -> Logout -> Operator -> Back to Admin)
      if (lockedUserIdRef.current && lockedUserIdRef.current !== currentId) {
        window.location.replace(getRoleHomePath(roleCode));
        return;
      }
      lockedUserIdRef.current = currentId;

      if (scope === "admin" && isOperatorRole(roleCode)) {
        window.location.replace(getRoleHomePath(roleCode));
        return;
      }

      if (scope === "operator" && isOperatorRole(roleCode) && !isOperatorPathAllowed(roleCode, pathname)) {
        window.location.replace(getRoleHomePath(roleCode));
        return;
      }

      // Sync existing browser push permission seamlessly to the newly active user/role
      syncExistingPushSubscription().catch(() => {});
    };

    verifySession();

    const handlePageShow = (event) => {
      if (event.persisted) {
        window.location.reload();
        return;
      }
      verifySession();
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        verifySession();
      }
    };

    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("popstate", verifySession);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      active = false;
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("popstate", verifySession);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [scope, pathname]);

  return null;
}
