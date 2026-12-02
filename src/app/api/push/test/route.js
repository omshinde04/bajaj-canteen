import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { authenticateRequest } from "@/lib/rbac";
import { getRoleHomePath } from "@/lib/client-session";
import { sendPushToTargets, getVapidConfig } from "@/lib/web-push";

export async function POST(req) {
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const vapid = getVapidConfig();
    if (!vapid.configured) {
      return NextResponse.json(
        {
          success: false,
          error: "VAPID keys are not configured on the server. Add NEXT_PUBLIC_VAPID_PUBLIC_KEY & VAPID_PRIVATE_KEY.",
        },
        { status: 503 }
      );
    }

    await connectDB();
    const userId = String(auth.user._id || auth.user.id);
    const roleCode = auth.user.role?.code || "";

    const result = await sendPushToTargets({
      title: "Savora Live Push Active",
      message: `Hello ${auth.user.name || "Team"}, real-time background alerts are working on this device!`,
      link: getRoleHomePath(roleCode),
      priority: "HIGH",
      tag: `savora-test-${userId}`,
      targetUserIds: [userId],
    });

    if (result.sentCount === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "No active push subscription found for your account on this device. Enable notifications first.",
          result,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Test alert sent to ${result.sentCount} device(s)!`,
      result,
    });
  } catch (error) {
    console.error("POST /api/push/test error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
