import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import Notification from "@/models/Notification";
import { recordAuditLog } from "@/lib/audit";
import { authenticateRequest } from "@/lib/rbac";
import { createAndDispatchNotification } from "@/lib/web-push";
import { getISTDayRange, isValidDateStr } from "@/lib/ist-date";
import { createApiContext, apiSuccess, handleApiException } from "@/lib/api-handler";

export async function GET(req) {
  const ctx = createApiContext("/api/notifications", "GET");
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    ctx.user = auth.user;

    await connectDB();
    const { searchParams } = new URL(req.url);
    const channel = searchParams.get("channel"); // NORMAL, WHATSAPP, EMAIL
    const direction = searchParams.get("direction"); // INCOMING, OUTGOING
    const dateParam = searchParams.get("date"); // YYYY-MM-DD or "ALL"
    const search = searchParams.get("search")?.trim() || "";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "10", 10)));

    const dateQuery = {};
    if (dateParam && dateParam !== "ALL" && isValidDateStr(dateParam)) {
      const { start, end } = getISTDayRange(dateParam);
      dateQuery.createdAt = { $gte: start, $lte: end };
    }

    const query = { ...dateQuery };
    if (channel && channel !== "ALL") query.channel = channel;
    if (direction && direction !== "ALL") query.direction = direction;
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: "i" } },
        { message: { $regex: search, $options: "i" } },
        { sender: { $regex: search, $options: "i" } },
        { recipient: { $regex: search, $options: "i" } },
      ];
    }

    const [totalMatching, notifications, unreadCount, totalCount, incomingCount, outgoingCount] =
      await Promise.all([
        Notification.countDocuments(query),
        Notification.find(query)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        Notification.countDocuments({ ...dateQuery, isRead: false }),
        Notification.countDocuments(dateQuery),
        Notification.countDocuments({ ...dateQuery, direction: "INCOMING" }),
        Notification.countDocuments({ ...dateQuery, direction: "OUTGOING" }),
      ]);

    const totalPages = Math.max(1, Math.ceil(totalMatching / limit));

    return apiSuccess({
      success: true,
      pagination: {
        total: totalMatching,
        page,
        limit,
        totalPages,
      },
      stats: {
        total: totalCount,
        unread: unreadCount,
        incoming: incomingCount,
        outgoing: outgoingCount,
      },
      unreadCount,
      totalCount,
      notifications,
    }, ctx);
  } catch (error) {
    return handleApiException(error, ctx, "Unable to fetch notifications.");
  }
}

export async function POST(req) {
  const ctx = createApiContext("/api/notifications", "POST");
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    ctx.user = auth.user;

    await connectDB();
    const body = await req.json();
    const { title, message, channel, recipient, priority, link, targetRoles } = body;

    if (!title || !message) {
      return NextResponse.json(
        { success: false, error: "Title and message content are required." },
        { status: 400 }
      );
    }

    const resolvedChannel = channel || "NORMAL";
    const { notification, pushSummary } = await createAndDispatchNotification({
      title,
      message,
      channel: resolvedChannel,
      direction: "OUTGOING",
      recipient: recipient || "All Plant Staff",
      sender: auth.user?.name || "Canteen Admin Console",
      status: "SENT",
      priority: priority || "NORMAL",
      isRead: true,
      link: link || "/operator",
      targetRoles: targetRoles || "ALL",
    });

    await recordAuditLog({
      action: "NOTIFICATION_DISPATCHED",
      targetId: notification._id.toString(),
      module: "Notifications",
      details: { title, channel: resolvedChannel, recipient, pushSummary },
    });

    return apiSuccess({ success: true, notification, pushSummary }, ctx, { status: 201 });
  } catch (error) {
    return handleApiException(error, ctx, "Unable to send notification.");
  }
}

export async function PATCH(req) {
  const ctx = createApiContext("/api/notifications", "PATCH");
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    ctx.user = auth.user;

    await connectDB();
    const body = await req.json();
    const { id, markAllRead } = body;

    if (markAllRead) {
      await Notification.updateMany({ isRead: false }, { isRead: true });
      return NextResponse.json({ success: true, message: "All notifications marked as read." });
    }

    if (id) {
      await Notification.findByIdAndUpdate(id, { isRead: true });
      return NextResponse.json({ success: true, message: "Notification marked as read." });
    }

    return NextResponse.json({ success: false, error: "ID or markAllRead flag required." }, { status: 400 });
  } catch (error) {
    console.error("PATCH /api/notifications error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, error: "Notification ID is required." }, { status: 400 });
    }

    await Notification.findByIdAndDelete(id);
    return NextResponse.json({ success: true, message: "Notification deleted." });
  } catch (error) {
    console.error("DELETE /api/notifications error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
