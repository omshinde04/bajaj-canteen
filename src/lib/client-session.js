"use client";

import { unbindPushOnLogout } from "@/lib/browser-push";

const SESSION_USER_KEY = "savora_session_user";
let inFlightMePromise = null;
let lastResolvedAt = 0;
let lastResolvedUser = null;

/**
 * Returns the canonical home path for any authenticated role code.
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
      const data = await res.json().catch(() => ({}));
      if (data?.user) {
        setCachedUser(data.user);
        return data.user;
      }
      return null;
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
