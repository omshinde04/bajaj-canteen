"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  fetchSessionState,
  clearCachedUser,
} from "@/lib/client-session";
import {
  getRoleHomePath,
  isOperatorRole,
  isOperatorPathAllowed,
} from "@/lib/roles";
import { syncExistingPushSubscription } from "@/lib/browser-push";

/**
 * Runtime session & history guard preventing BFCache leaks or cross-role
 * navigation after logout + re-login on browser Back/Forward buttons.
 */
export default function AuthSessionGuard({ scope = "operator" }) {
  const pathname = usePathname();
  const lockedUserIdRef = useRef(null);
  const redirectingRef = useRef(false);

  useEffect(() => {
    let active = true;
    redirectingRef.current = false;

    const redirectOnce = (target) => {
      if (!target || target === pathname || redirectingRef.current) return;
      redirectingRef.current = true;
      window.location.replace(target);
    };

    const verifySession = async () => {
      const { user, invalidated, transientError } = await fetchSessionState({ force: true });
      if (!active) return;

      // Only force logout when session is definitively rejected (401/403).
      // Clear HTTP-only cookie via /api/auth/logout before navigating to /login
      // so middleware never bounces back in a redirect loop.
      if (invalidated) {
        clearCachedUser();
        redirectOnce("/api/auth/logout?next=%2Flogin%3Fnosplash%3D1");
        return;
      }

      // On transient 5xx/restart/network failure without a cached user, wait quietly
      // rather than triggering a redirect loop.
      if (!user) {
        if (!transientError) {
          redirectOnce("/api/auth/logout?next=%2Flogin%3Fnosplash%3D1");
        }
        return;
      }

      const currentId = String(user.id || user._id || "");
      const roleCode = user.role?.code || "";

      // Detect account switch (e.g. Admin -> Logout -> Operator -> Back to Admin)
      if (lockedUserIdRef.current && lockedUserIdRef.current !== currentId) {
        redirectOnce(getRoleHomePath(user));
        return;
      }
      lockedUserIdRef.current = currentId;

      if (scope === "admin" && isOperatorRole(roleCode)) {
        redirectOnce(getRoleHomePath(user));
        return;
      }

      if (scope === "operator" && isOperatorRole(roleCode) && !isOperatorPathAllowed(user, pathname)) {
        redirectOnce(getRoleHomePath(user));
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
