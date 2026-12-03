import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import CounterLog from "@/models/CounterLog";
import { authenticateRequest, checkModuleAuthorization } from "@/lib/rbac";
import { createAndDispatchNotification } from "@/lib/web-push";
import { getISTDateStr } from "@/lib/ist-date";
import { createApiContext, apiSuccess, handleApiException } from "@/lib/api-handler";

function formatShiftTitle(shift) {
  if (shift === "SHIFT_1") return "Shift 1";
  if (shift === "GENERAL") return "General Shift";
  if (shift === "SHIFT_1_GEN") return "Shift 1 & General";
  if (shift === "SHIFT_2") return "Shift 2";
  if (shift === "SHIFT_3") return "Shift 3";
  if (shift === "VIP") return "VIP Suite";
  return shift;
}

export async function GET(req) {
  const ctx = createApiContext("/api/counter-logs", "GET");
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const denied = checkModuleAuthorization(auth.user, "counters");
    if (denied) return denied;
    ctx.user = auth.user;

    await connectDB();
    const { searchParams } = new URL(req.url);
    const date = searchParams.get("date") || getISTDateStr();
    const shift = searchParams.get("shift"); // "SHIFT_1", "GENERAL", "SHIFT_2", "SHIFT_3", "VIP"

    const filter = { date };
    if (shift && shift !== "ALL") filter.shift = shift;

    const logs = await CounterLog.find(filter).sort({ createdAt: -1 }).lean();

    // Summary calculation
    const totalPlates = logs.reduce((acc, curr) => acc + (curr.totalPlates || 0), 0);
    const consumedPlates = logs.reduce((acc, curr) => acc + (curr.consumedPlates || 0), 0);
    const balancePlates = logs.reduce((acc, curr) => acc + (curr.balancePlates || 0), 0);
    const openCounters = logs.filter((l) => l.status === "OPEN").length;
    const closedCounters = logs.filter((l) => l.status === "CLOSED").length;
    const allCountersReady = logs.length > 0 && logs.every((l) => l.status === "OPEN" || l.status === "CLOSED" || l.isReady);

    const summary = {
      totalPlates,
      consumedPlates,
      balancePlates,
      openCounters,
      closedCounters,
      totalCountersLogged: logs.length,
      allCountersReady,
    };

    return apiSuccess({
      success: true,
      date,
      shift,
      summary,
      logs,
    }, ctx);
  } catch (error) {
    return handleApiException(error, ctx, "Unable to load counter logs.");
  }
}

export async function POST(req) {
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const denied = checkModuleAuthorization(auth.user, "counters");
    if (denied) return denied;

    await connectDB();
    const body = await req.json();

    const {
      date,
      shift,
      mealType,
      stage, // "OPENING" or "CLOSING" or undefined
      isReady,
      openingPhoto,
      closingPhoto,
      photos,
      totalPlates,
      remainingPlates,
      consumedPlates,
      subShiftBreakdown,
      loggedBy,
      notes,
    } = body;

    if (!date || !shift || !mealType) {
      return NextResponse.json(
        { error: "Date, Shift, and Meal Type are required" },
        { status: 400 }
      );
    }

    const shiftDisplay = formatShiftTitle(shift);
    const mealDisplay = mealType ? mealType.replace(/_/g, " ") : "Counter";

    // 1. STAGE: OPENING SUBMISSION
    if (stage === "OPENING") {
      const preparedCount = Math.max(0, Number(totalPlates) || 0);

      const updateData = {
        date,
        shift,
        mealType,
        status: "OPEN",
        isReady: true,
        openedAt: new Date(),
        openingPhoto: openingPhoto || "",
        totalPlates: preparedCount,
        remainingPlates: preparedCount,
        consumedPlates: 0,
        balancePlates: preparedCount,
        openingNotes: notes || "",
        loggedBy: loggedBy || "Operator 1",
      };

      if (photos && photos.length > 0) {
        updateData.photos = photos;
      }

      const log = await CounterLog.findOneAndUpdate(
        { date, shift, mealType },
        { $set: updateData },
        { upsert: true, returnDocument: "after" }
      );

      // In-app + Web Push Alert to Admin: Counter Opened
      try {
        await createAndDispatchNotification({
          title: `Counter Opened: ${shiftDisplay} ${mealDisplay}`,
          message: `${preparedCount} plates prepared. Live opening photo verified by ${loggedBy || "Operator 1"}.`,
          channel: "NORMAL",
          direction: "INCOMING",
          sender: loggedBy || "Operator 1",
          recipient: "Admin Console",
          priority: "NORMAL",
          status: "RECEIVED",
          isRead: false,
          link: "/operator/counters",
          targetRoles: ["ADMIN", "SUPER_ADMIN"],
          tag: `counter-open-${date}-${shift}-${mealType}`,
        });
      } catch (notifErr) {
        console.warn("Failed to dispatch opening notification:", notifErr.message);
      }

      return NextResponse.json({
        success: true,
        stage: "OPENING",
        message: `${shiftDisplay} ${mealDisplay} opened successfully! (${preparedCount} plates ready)`,
        log,
      });
    }

    // 2. STAGE: CLOSING SUBMISSION
    if (stage === "CLOSING") {
      const existing = await CounterLog.findOne({ date, shift, mealType });
      const preparedCount = Number(existing?.totalPlates || totalPlates || 0);
      const remainingCount = Math.max(0, Number(remainingPlates || 0));
      const autoConsumed = Math.max(0, preparedCount - remainingCount);

      const updateData = {
        date,
        shift,
        mealType,
        status: "CLOSED",
        isReady: true,
        closedAt: new Date(),
        closingPhoto: closingPhoto || "",
        remainingPlates: remainingCount,
        consumedPlates: autoConsumed,
        balancePlates: remainingCount,
        closingNotes: notes || "",
        loggedBy: loggedBy || "Operator 1",
      };

      if (photos && photos.length > 0) {
        updateData.$push = { photos: { $each: photos } };
      }

      const log = await CounterLog.findOneAndUpdate(
        { date, shift, mealType },
        updateData,
        { upsert: true, returnDocument: "after" }
      );

      // In-app + Web Push Alert to Admin: Counter Closed & Reconciled
      try {
        await createAndDispatchNotification({
          title: `Counter Closed: ${shiftDisplay} ${mealDisplay}`,
          message: `${autoConsumed} plates consumed out of ${preparedCount} prepared (${remainingCount} remaining). Closing photo verified.`,
          channel: "NORMAL",
          direction: "INCOMING",
          sender: loggedBy || "Operator 1",
          recipient: "Admin Console",
          priority: remainingCount > 100 ? "HIGH" : "NORMAL",
          status: "RECEIVED",
          isRead: false,
          link: "/operator/counters",
          targetRoles: ["ADMIN", "SUPER_ADMIN"],
          tag: `counter-close-${date}-${shift}-${mealType}`,
        });
      } catch (notifErr) {
        console.warn("Failed to dispatch closing notification:", notifErr.message);
      }

      return NextResponse.json({
        success: true,
        stage: "CLOSING",
        message: `${shiftDisplay} ${mealDisplay} closed & reconciled! (${autoConsumed} consumed, ${remainingCount} remaining)`,
        log,
      });
    }

    // 3. GENERIC / DIRECT UPDATE (BACKWARDS COMPATIBILITY)
    const total = Number(totalPlates) || 0;
    const rem = remainingPlates !== undefined ? Number(remainingPlates) : null;
    const consumed = rem !== null ? Math.max(0, total - rem) : (Number(consumedPlates) || 0);
    const balance = rem !== null ? rem : Math.max(0, total - consumed);

    let status = "PENDING";
    if (closingPhoto || consumed > 0) {
      status = "CLOSED";
    } else if (openingPhoto || total > 0 || isReady) {
      status = "OPEN";
    }

    const log = await CounterLog.findOneAndUpdate(
      { date, shift, mealType },
      {
        date,
        shift,
        mealType,
        status,
        isReady: isReady !== undefined ? isReady : (status !== "PENDING"),
        openedAt: status !== "PENDING" ? new Date() : null,
        closedAt: status === "CLOSED" ? new Date() : null,
        openingPhoto: openingPhoto || "",
        closingPhoto: closingPhoto || "",
        photos: photos || [],
        totalPlates: total,
        remainingPlates: balance,
        consumedPlates: consumed,
        balancePlates: balance,
        subShiftBreakdown: subShiftBreakdown || { shift1Count: 0, generalCount: 0 },
        loggedBy: loggedBy || "Operator 1",
        notes: notes || "",
      },
      { upsert: true, returnDocument: "after" }
    );

    // Auto-dispatch in-app + Web Push notification to Admin
    try {
      await createAndDispatchNotification({
        title: `Counter Saved: ${shiftDisplay} ${mealDisplay}`,
        message: `${total} plates prepared, ${consumed} consumed, balance ${balance}. Status: ${status}.`,
        channel: "NORMAL",
        direction: "INCOMING",
        sender: loggedBy || "Operator 1",
        recipient: "Admin Console",
        priority: "NORMAL",
        status: "RECEIVED",
        isRead: false,
        link: "/operator/counters",
        targetRoles: ["ADMIN", "SUPER_ADMIN"],
        tag: `counter-save-${date}-${shift}-${mealType}`,
      });
    } catch (notifErr) {
      console.warn("Failed to create in-app notification for counter log:", notifErr.message);
    }

    return NextResponse.json({
      success: true,
      message: "Counter log saved successfully",
      log,
    });
  } catch (error) {
    console.error("POST /api/counter-logs error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
