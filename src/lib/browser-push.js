"use client";

/**
 * Converts a Base64-URL encoded VAPID public key into a Uint8Array
 * required by `pushManager.subscribe({ applicationServerKey })`.
 */
export function urlBase64ToUint8Array(base64String = "") {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function getPushCapabilities() {
  if (typeof window === "undefined") {
    return {
      supported: false,
      permission: "default",
      isIos: false,
      isStandalone: false,
      needsIosInstall: false,
    };
  }

  const ua = navigator.userAgent || "";
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    window.navigator.standalone === true;

  const supported =
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;

  return {
    supported,
    permission: "Notification" in window ? Notification.permission : "default",
    isIos,
    isStandalone,
    needsIosInstall: isIos && !isStandalone,
  };
}

async function getReadyRegistration() {
  if (!("serviceWorker" in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration("/");
    if (!existing) {
      await navigator.serviceWorker.register("/sw.js");
    }
    return await navigator.serviceWorker.ready;
  } catch {
    return null;
  }
}

export async function getCurrentPushSubscription() {
  const reg = await getReadyRegistration();
  if (!reg?.pushManager) return null;
  try {
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

/**
 * Fetches server push configuration & binds the active browser PushSubscription
 * to the currently signed-in user if permission is already granted.
 */
export async function syncExistingPushSubscription() {
  const caps = getPushCapabilities();
  if (!caps.supported) {
    return { configured: false, subscribed: false, deviceCount: 0, ...caps };
  }

  const existingSub = await getCurrentPushSubscription();
  const endpointParam = existingSub?.endpoint
    ? `?endpoint=${encodeURIComponent(existingSub.endpoint)}`
    : "";

  const statusRes = await fetch(`/api/push/subscribe${endpointParam}`, {
    cache: "no-store",
  })
    .then((r) => r.json())
    .catch(() => ({}));

  if (!statusRes?.configured) {
    return { configured: false, subscribed: false, deviceCount: 0, platforms: [], ...caps };
  }

  let activeSub = existingSub;
  // If permission was already granted on this device but SW has no subscription yet, re-subscribe silently
  if (caps.permission === "granted" && !activeSub && statusRes.publicKey) {
    try {
      const reg = await getReadyRegistration();
      if (reg?.pushManager) {
        activeSub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(statusRes.publicKey),
        });
      }
    } catch {
      // Fall back cleanly to manual button click
    }
  }

  // If browser permission is granted & endpoint exists, bind it to active user
  if (caps.permission === "granted" && activeSub && !statusRes.subscribed) {
    const saveRes = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subscription: activeSub.toJSON(),
        platform: caps.isIos ? "ios" : /Android/i.test(navigator.userAgent || "") ? "android" : "desktop",
      }),
    })
      .then((r) => r.json())
      .catch(() => ({}));

    if (saveRes?.success) {
      return {
        configured: true,
        subscribed: true,
        deviceCount: Math.max(1, statusRes.deviceCount || 1),
        platforms: statusRes.platforms || [],
        ...caps,
      };
    }
  }

  return {
    configured: Boolean(statusRes.configured),
    subscribed: Boolean(activeSub && statusRes.subscribed),
    deviceCount: statusRes.deviceCount || 0,
    platforms: statusRes.platforms || [],
    ...caps,
  };
}

/**
 * Prompts user (must be invoked from click handler), subscribes via PushManager,
 * and stores subscription in MongoDB for the current user/role.
 */
export async function enableBrowserPush() {
  const caps = getPushCapabilities();
  if (caps.needsIosInstall) {
    return {
      success: false,
      needsIosInstall: true,
      error: "On iPhone/iPad, tap Share -> Add to Home Screen first to enable lock-screen notifications.",
    };
  }
  if (!caps.supported) {
    return {
      success: false,
      error: "This browser does not support Web Push notifications.",
    };
  }

  const statusRes = await fetch("/api/push/subscribe", { cache: "no-store" })
    .then((r) => r.json())
    .catch(() => ({}));

  const publicKey =
    statusRes?.publicKey || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";

  if (!publicKey) {
    return {
      success: false,
      error: "VAPID public key is missing on the server.",
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return {
      success: false,
      permission,
      error:
        permission === "denied"
          ? "Notification permission blocked. Enable notifications in browser site settings."
          : "Notification prompt dismissed.",
    };
  }

  const reg = await getReadyRegistration();
  if (!reg?.pushManager) {
    return { success: false, error: "Service Worker is not ready yet." };
  }

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    try {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    } catch (subErr) {
      return {
        success: false,
        error: subErr?.message || "Failed to create browser push subscription.",
      };
    }
  } else {
    // Verify key matches or recreate seamlessly if needed
    try {
      const existingKey = sub.options?.applicationServerKey;
      const expectedKey = urlBase64ToUint8Array(publicKey);
      if (
        existingKey &&
        existingKey.byteLength === expectedKey.byteLength &&
        !new Uint8Array(existingKey).every((b, idx) => b === expectedKey[idx])
      ) {
        await sub.unsubscribe();
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: expectedKey,
        });
      }
    } catch {
      // Keep existing sub if browser doesn't expose options.applicationServerKey
    }
  }

  const saveRes = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      subscription: sub.toJSON(),
      platform: caps.isIos ? "ios" : /Android/i.test(navigator.userAgent || "") ? "android" : "desktop",
    }),
  }).then((r) => r.json());

  if (!saveRes?.success) {
    return { success: false, error: saveRes?.error || "Failed to save subscription." };
  }

  return { success: true, permission: "granted" };
}

/**
 * Unsubscribes this device from Web Push notifications and removes DB binding.
 */
export async function disableBrowserPush() {
  const sub = await getCurrentPushSubscription();
  const endpoint = sub?.endpoint || "";

  if (sub) {
    try {
      await sub.unsubscribe();
    } catch {
      // Ignore browser unsubscribe errors
    }
  }

  await fetch("/api/push/subscribe", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint }),
  }).catch(() => {});

  return { success: true };
}

/**
 * Unbinds this browser endpoint from the current user right before logout.
 */
export async function unbindPushOnLogout() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const reg = await Promise.race([
      navigator.serviceWorker.getRegistration("/"),
      new Promise((resolve) => setTimeout(() => resolve(null), 400)),
    ]);
    const sub = reg?.pushManager ? await reg.pushManager.getSubscription() : null;
    if (!sub?.endpoint) return;
    await fetch("/api/push/subscribe", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    }).catch(() => {});
  } catch {
    // Never block logout
  }
}

export async function sendTestPush() {
  const sub = await getCurrentPushSubscription();
  return await fetch("/api/push/test", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: sub?.endpoint || "" }),
  }).then((r) => r.json());
}
