import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { authenticateRequest } from "@/lib/rbac";
import { getRoleHomePath } from "@/lib/roles";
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

    let requestedEndpoint = "";
    try {
      const body = await req.json();
      requestedEndpoint = body?.endpoint || "";
    } catch {
      // Optional body
    }

    const result = await sendPushToTargets({
      title: "Savora Canteen • Live Alerts Ready",
      message: `${auth.user.name || "Team"}, real-time Plant II updates for OT rosters, checksheets & tea dispatch will arrive here even when closed.`,
      link: getRoleHomePath(roleCode),
      priority: "HIGH",
      tag: `savora-test-${Date.now()}`,
      targetUserIds: requestedEndpoint ? [] : [userId],
      endpoints: requestedEndpoint ? [requestedEndpoint] : [],
    });

    if (result.sentCount === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "This device is not registered for push yet. Tap Enable Push Alerts on this device.",
          result,
        },
        { status: 400 }
      );
    }

    const targetLabel = result.sentPlatforms?.length
      ? ` (${result.sentPlatforms.join(", ")})`
      : "";

    return NextResponse.json({
      success: true,
      message: `Push sent to ${result.sentCount} device${targetLabel}! Lock screen or check Notification Center.`,
      result,
    });
  } catch (error) {
    console.error("POST /api/push/test error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
