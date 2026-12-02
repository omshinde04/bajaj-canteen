import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import PushSubscription from "@/models/PushSubscription";
import { authenticateRequest } from "@/lib/rbac";
import { getVapidConfig } from "@/lib/web-push";

function detectPlatform(req, bodyPlatform = "") {
  if (["ios", "android", "desktop"].includes(bodyPlatform)) {
    return bodyPlatform;
  }
  const ua = req.headers.get("user-agent") || "";
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  if (/Android/i.test(ua)) return "android";
  if (ua) return "desktop";
  return "unknown";
}

export async function GET(req) {
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const vapid = getVapidConfig();
    await connectDB();

    const userId = String(auth.user._id || auth.user.id);
    const { searchParams } = new URL(req.url);
    const endpoint = searchParams.get("endpoint");

    const [allUserSubs, endpointMatch] = await Promise.all([
      PushSubscription.find({ userId, isActive: true }).select("platform").lean(),
      endpoint
        ? PushSubscription.findOne({ endpoint, userId, isActive: true }).lean()
        : Promise.resolve(null),
    ]);

    const platforms = Array.from(new Set(allUserSubs.map((s) => s.platform).filter(Boolean)));

    return NextResponse.json({
      success: true,
      configured: vapid.configured,
      publicKey: vapid.publicKey || null,
      subscribed: Boolean(endpoint && endpointMatch),
      deviceCount: allUserSubs.length,
      platforms,
    });
  } catch (error) {
    console.error("GET /api/push/subscribe error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const vapid = getVapidConfig();
    if (!vapid.configured) {
      return NextResponse.json(
        { success: false, error: "Web Push VAPID keys are not configured on the server." },
        { status: 503 }
      );
    }

    const body = await req.json();
    const sub = body?.subscription || body;
    const endpoint = sub?.endpoint?.trim();
    const p256dh = sub?.keys?.p256dh;
    const authKey = sub?.keys?.auth;

    if (!endpoint || !p256dh || !authKey) {
      return NextResponse.json(
        { success: false, error: "Valid push subscription endpoint and keys are required." },
        { status: 400 }
      );
    }

    await connectDB();

    const { user } = auth;
    const userId = String(user._id || user.id);
    const roleCode = user.role?.code || "OPERATOR";
    const departmentId = user.department?._id ? String(user.department._id) : "";
    const platform = detectPlatform(req, body?.platform);
    const userAgent = (req.headers.get("user-agent") || "").slice(0, 300);

    // Reassign endpoint cleanly to the currently authenticated user & role
    const saved = await PushSubscription.findOneAndUpdate(
      { endpoint },
      {
        $set: {
          user: user._id || user.id,
          userId,
          employeeId: user.employeeId || "",
          userName: user.name || "",
          roleCode,
          departmentId,
          endpoint,
          keys: { p256dh, auth: authKey },
          platform,
          userAgent,
          isActive: true,
          failureCount: 0,
          lastSuccessAt: new Date(),
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    );

    return NextResponse.json({
      success: true,
      message: "Mobile push notifications enabled for this device.",
      subscriptionId: String(saved._id),
    });
  } catch (error) {
    console.error("POST /api/push/subscribe error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    await connectDB();
    const userId = String(auth.user._id || auth.user.id);
    const { searchParams } = new URL(req.url);
    let endpoint = searchParams.get("endpoint") || "";

    if (!endpoint) {
      try {
        const body = await req.json();
        endpoint = body?.endpoint || "";
      } catch {
        // Optional body
      }
    }

    if (endpoint) {
      await PushSubscription.deleteMany({ endpoint });
    } else {
      await PushSubscription.deleteMany({ userId });
    }

    return NextResponse.json({
      success: true,
      message: "Push subscription removed for this device.",
    });
  } catch (error) {
    console.error("DELETE /api/push/subscribe error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
