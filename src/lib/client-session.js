"use client";

import { unbindPushOnLogout } from "@/lib/browser-push";
import { getRoleHomePath } from "@/lib/roles";

export { getRoleHomePath };

const SESSION_USER_KEY = "savora_session_user";
let inFlightMePromise = null;
let lastResolvedAt = 0;
let lastResolvedUser = null;

/**
 * Reads cached user profile from sessionStorage (safe during SSR).
 */
export function getCachedUser() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Persists authenticated user profile in sessionStorage for instant reload hydration.
 */
export function setCachedUser(user) {
  lastResolvedUser = user || null;
  lastResolvedAt = user ? Date.now() : 0;
  if (typeof window === "undefined") return;
  try {
    if (user) {
      window.sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
    } else {
      window.sessionStorage.removeItem(SESSION_USER_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

/**
 * Clears cached client session state before login switches or logout.
 */
export function clearCachedUser() {
  inFlightMePromise = null;
  lastResolvedUser = null;
  lastResolvedAt = 0;
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(SESSION_USER_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Fetches `/api/auth/me` once across concurrent layout/page mounts on load,
 * returning structured session status so guards distinguish true auth revocation
 * (401/403) from transient restarts / 5xx connectivity blips.
 */
export async function fetchSessionState({ force = false } = {}) {
  const now = Date.now();
  if (!force && lastResolvedUser && now - lastResolvedAt < 2000) {
    return { user: lastResolvedUser, invalidated: false, transientError: false };
  }

  try {
    const res = await fetch("/api/auth/me", { cache: "no-store" });
    if (res.status === 401 || res.status === 403) {
      clearCachedUser();
      return { user: null, invalidated: true, transientError: false };
    }
    if (!res.ok) {
      // Transient 5xx during restart or DB reconnect: keep cached session without redirect loop
      return { user: getCachedUser(), invalidated: false, transientError: true };
    }
    const data = await res.json().catch(() => ({}));
    if (data?.user) {
      setCachedUser(data.user);
      return { user: data.user, invalidated: false, transientError: false };
    }
    return { user: getCachedUser(), invalidated: false, transientError: true };
  } catch {
    return { user: getCachedUser(), invalidated: false, transientError: true };
  }
}

/**
 * Fetches `/api/auth/me` once across concurrent layout/page mounts on load.
 */
export async function fetchCurrentUser({ force = false } = {}) {
  const now = Date.now();
  if (!force && lastResolvedUser && now - lastResolvedAt < 2000) {
    return lastResolvedUser;
  }
  if (!force && inFlightMePromise) {
    return inFlightMePromise;
  }

  inFlightMePromise = fetch("/api/auth/me", { cache: "no-store" })
    .then(async (res) => {
      if (res.status === 401 || res.status === 403) {
        clearCachedUser();
        return null;
      }
      if (!res.ok) {
        return getCachedUser();
      }
      const data = await res.json().catch(() => ({}));
      if (data?.user) {
        setCachedUser(data.user);
        return data.user;
      }
      return getCachedUser();
    })
    .catch(() => getCachedUser())
    .finally(() => {
      inFlightMePromise = null;
    });

  return inFlightMePromise;
}

/**
 * Unbinds device push subscription, clears session cache, logs out, and replaces history.
 */
export async function logoutSession() {
  await unbindPushOnLogout();
  clearCachedUser();
  try {
    await fetch("/api/auth/logout", { method: "POST", cache: "no-store" });
  } catch (e) {
    console.error("Logout error:", e);
  } finally {
    if (typeof window !== "undefined") {
      window.location.replace("/login?nosplash=1");
    }
  }
}
