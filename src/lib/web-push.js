import * as webpush from "web-push";
import Notification from "@/models/Notification";
import PushSubscription from "@/models/PushSubscription";

/**
 * Resolves live VAPID configuration from environment variables at request time.
 */
export function getVapidConfig() {
  const publicKey = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "").trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || "").trim();
  const subject = (process.env.VAPID_SUBJECT || "mailto:admin@bajajauto.co.in").trim();

  return {
    configured: Boolean(publicKey && privateKey),
    publicKey,
    privateKey,
    subject,
  };
}

/**
 * Formats the W3C Push payload consumed by `public/sw.js`.
 */
export function buildWebPushPayload({
  title,
  message,
  link = "/admin/notifications",
  priority = "NORMAL",
  tag = "savora-canteen-alert",
  metadata = {},
}) {
  return JSON.stringify({
    title: title || "Savora Canteen Alert",
    body: message || "",
    icon: "/icons/savora-192.png",
    badge: "/icons/savora-192.png",
    tag,
    priority,
    requireInteraction: priority === "HIGH" || priority === "CRITICAL",
    url: link || "/",
    timestamp: Date.now(),
    metadata,
  });
}

/**
 * Maps notification priority to Web Push urgency header.
 */
function getPushUrgency(priority = "NORMAL") {
  if (priority === "CRITICAL" || priority === "HIGH") return "high";
  if (priority === "LOW") return "low";
  return "normal";
}

/**
 * Dispatches real-time Web Push alerts to matching active device subscriptions
 * and automatically cleans up expired (404 / 410 Gone) endpoints.
 */
export async function sendPushToTargets({
  title,
  message,
  link = "/",
  priority = "NORMAL",
  tag = "savora-canteen-alert",
  targetRoles = [],
  targetUserIds = [],
  endpoints = [],
  excludeUserId = null,
  metadata = {},
  pushClient = webpush,
} = {}) {
  const config = getVapidConfig();
  if (!config.configured) {
    return {
      success: false,
      skipped: true,
      reason: "VAPID keys not configured in environment",
      sentCount: 0,
      failedCount: 0,
      removedCount: 0,
      sentPlatforms: [],
    };
  }

  const query = { isActive: true };
  const orTargets = [];

  if (Array.isArray(endpoints) && endpoints.length > 0) {
    query.endpoint = { $in: endpoints };
  } else if (targetRoles === "ALL") {
    // Match every active subscribed device
  } else {
    if (Array.isArray(targetRoles) && targetRoles.length > 0) {
      orTargets.push({ roleCode: { $in: targetRoles } });
    }
    if (Array.isArray(targetUserIds) && targetUserIds.length > 0) {
      orTargets.push({ userId: { $in: targetUserIds.map(String) } });
    }
    if (orTargets.length === 0) {
      return {
        success: true,
        skipped: true,
        reason: "No push targets specified",
        sentCount: 0,
        failedCount: 0,
        removedCount: 0,
        sentPlatforms: [],
      };
    }
    query.$or = orTargets;
  }

  if (excludeUserId) {
    query.userId = { $ne: String(excludeUserId) };
  }

  const subscriptions = await PushSubscription.find(query).lean();
  if (!subscriptions.length) {
    return {
      success: true,
      sentCount: 0,
      failedCount: 0,
      removedCount: 0,
      targetedSubscriptions: 0,
    };
  }

  pushClient.setVapidDetails(config.subject, config.publicKey, config.privateKey);

  const payload = buildWebPushPayload({
    title,
    message,
    link,
    priority,
    tag,
    metadata,
  });

  const options = {
    TTL: 86400,
    urgency: getPushUrgency(priority),
  };

  let sentCount = 0;
  let failedCount = 0;
  const expiredIds = [];
  const successIds = [];
  const sentPlatforms = [];

  await Promise.allSettled(
    subscriptions.map(async (sub) => {
      try {
        await pushClient.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: sub.keys,
          },
          payload,
          options
        );
        sentCount += 1;
        successIds.push(sub._id);
        if (sub.platform) sentPlatforms.push(sub.platform);
      } catch (err) {
        failedCount += 1;
        const code = err?.statusCode || err?.code;
        if (code === 404 || code === 410) {
          expiredIds.push(sub._id);
        } else {
          await PushSubscription.updateOne(
            { _id: sub._id },
            { $inc: { failureCount: 1 } }
          ).catch(() => {});
        }
      }
    })
  );

  if (successIds.length > 0) {
    await PushSubscription.updateMany(
      { _id: { $in: successIds } },
      { $set: { lastSuccessAt: new Date(), failureCount: 0 } }
    ).catch(() => {});
  }

  if (expiredIds.length > 0) {
    await PushSubscription.deleteMany({ _id: { $in: expiredIds } }).catch(() => {});
  }

  return {
    success: true,
    sentCount,
    failedCount,
    removedCount: expiredIds.length,
    targetedSubscriptions: subscriptions.length,
    sentPlatforms: Array.from(new Set(sentPlatforms)),
  };
}

/**
 * Central event dispatcher: creates an in-app MongoDB Notification record
 * and fires real-time Web Push to targeted role/user devices in parallel.
 */
export async function createAndDispatchNotification({
  title,
  message,
  channel = "NORMAL",
  direction = "INCOMING",
  sender = "Savora Operations",
  recipient = "Admin Console",
  priority = "NORMAL",
  status = "RECEIVED",
  isRead = false,
  link = "",
  metadata = {},
  targetRoles = ["ADMIN", "SUPER_ADMIN"],
  targetUserIds = [],
  excludeUserId = null,
  tag,
}) {
  const notification = await Notification.create({
    title,
    message,
    channel,
    direction,
    sender,
    recipient,
    priority,
    status,
    isRead,
    link,
    metadata,
  });

  let pushSummary = null;
  if (channel === "NORMAL") {
    try {
      pushSummary = await sendPushToTargets({
        title,
        message,
        link: link || "/admin/notifications",
        priority,
        tag: tag || `savora-${notification._id}`,
        targetRoles,
        targetUserIds,
        excludeUserId,
        metadata: {
          notificationId: String(notification._id),
          ...metadata,
        },
      });
    } catch (pushErr) {
      console.warn("Non-blocking Web Push dispatch warning:", pushErr.message);
    }
  }

  return { notification, pushSummary };
}
