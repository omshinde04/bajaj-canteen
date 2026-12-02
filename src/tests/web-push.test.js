import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import PushSubscription from "@/models/PushSubscription";
import {
  getVapidConfig,
  buildWebPushPayload,
  sendPushToTargets,
} from "@/lib/web-push";

describe("Native Web Push (VAPID) Service", () => {
  const origEnv = { ...process.env };

  beforeEach(() => {
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "test_public_key_123";
    process.env.VAPID_PRIVATE_KEY = "test_private_key_456";
    process.env.VAPID_SUBJECT = "mailto:admin@bajajauto.co.in";
  });

  afterEach(() => {
    process.env = { ...origEnv };
    vi.restoreAllMocks();
  });

  it("reads VAPID configuration and builds standard notification JSON payload", () => {
    const cfg = getVapidConfig();
    expect(cfg.configured).toBe(true);
    expect(cfg.publicKey).toBe("test_public_key_123");

    const rawPayload = buildWebPushPayload({
      title: "Overtime Logged: Engine Assembly",
      message: "15 OT workers logged for General Shift",
      link: "/admin/dashboard",
      priority: "HIGH",
      tag: "ot-123",
    });

    const parsed = JSON.parse(rawPayload);
    expect(parsed.title).toBe("Overtime Logged: Engine Assembly");
    expect(parsed.body).toBe("15 OT workers logged for General Shift");
    expect(parsed.icon).toBe("/icons/savora-192.png");
    expect(parsed.url).toBe("/admin/dashboard");
    expect(parsed.requireInteraction).toBe(true);
    expect(parsed.tag).toBe("ot-123");
  });

  it("skips sending cleanly when VAPID env vars are missing", async () => {
    delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    delete process.env.VAPID_PRIVATE_KEY;

    const result = await sendPushToTargets({
      title: "Test",
      message: "No keys",
      targetRoles: ["ADMIN"],
    });

    expect(result.skipped).toBe(true);
    expect(result.sentCount).toBe(0);
  });

  it("dispatches notifications to matched targets and removes expired 410 subscriptions", async () => {
    const fakeSubs = [
      {
        _id: "sub_live",
        endpoint: "https://fcm.googleapis.com/fcm/send/live",
        keys: { p256dh: "k1", auth: "a1" },
      },
      {
        _id: "sub_expired",
        endpoint: "https://fcm.googleapis.com/fcm/send/expired",
        keys: { p256dh: "k2", auth: "a2" },
      },
    ];

    vi.spyOn(PushSubscription, "find").mockReturnValue({
      lean: vi.fn().mockResolvedValue(fakeSubs),
    });
    const updateManySpy = vi.spyOn(PushSubscription, "updateMany").mockResolvedValue({});
    const deleteManySpy = vi.spyOn(PushSubscription, "deleteMany").mockResolvedValue({});

    const fakePushClient = {
      setVapidDetails: vi.fn(),
      sendNotification: vi.fn(async (sub) => {
        if (sub.endpoint.includes("expired")) {
          const err = new Error("Gone");
          err.statusCode = 410;
          throw err;
        }
        return { statusCode: 201 };
      }),
    };

    const result = await sendPushToTargets({
      title: "Checksheet Rejected",
      message: "Floor Oil TPM entry needs photo proof",
      link: "/operator/checksheets",
      priority: "HIGH",
      targetRoles: ["OPERATOR_2"],
      pushClient: fakePushClient,
    });

    expect(fakePushClient.setVapidDetails).toHaveBeenCalledWith(
      "mailto:admin@bajajauto.co.in",
      "test_public_key_123",
      "test_private_key_456"
    );
    expect(result.sentCount).toBe(1);
    expect(result.failedCount).toBe(1);
    expect(result.removedCount).toBe(1);
    expect(updateManySpy).toHaveBeenCalledTimes(1);
    expect(deleteManySpy).toHaveBeenCalledWith({ _id: { $in: ["sub_expired"] } });
  });
});
