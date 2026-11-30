import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import DispatchSchedule from "@/models/DispatchSchedule";
import CronExecutionLog from "@/models/CronExecutionLog";
import {
  getOrCreateDispatchSchedule,
  calculateNextRunTime,
  formatTimeRemaining,
} from "@/lib/cron-scheduler";
import { recordAuditLog } from "@/lib/audit";
import { authenticateRequest } from "@/lib/rbac";

function checkAdminPermission(user) {
  return (
    user?.role?.code === "SUPER_ADMIN" ||
    user?.role?.code === "ADMIN" ||
    user?.role?.permissions?.includes("manage_settings")
  );
}

export async function GET(req) {
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    if (!checkAdminPermission(auth.user)) {
      return NextResponse.json({ success: false, error: "Forbidden: Admin access required." }, { status: 403 });
    }

    await connectDB();
    const schedule = await getOrCreateDispatchSchedule();

    // Recalculate nextRunAt if it passed or is missing
    const now = new Date();
    if (!schedule.nextRunAt || new Date(schedule.nextRunAt).getTime() <= now.getTime()) {
      schedule.nextRunAt = calculateNextRunTime(schedule.dispatchTime, schedule.activeDays, now);
      await schedule.save();
    }

    // Fetch the 10 most recent execution history logs
    const history = await CronExecutionLog.find()
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    return NextResponse.json({
      success: true,
      schedule,
      timeRemaining: formatTimeRemaining(schedule.nextRunAt),
      history,
    });
  } catch (error) {
    console.error("GET /api/cron/settings error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load cron schedule settings." },
      { status: 500 }
    );
  }
}

export async function PUT(req) {
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    if (!checkAdminPermission(auth.user)) {
      return NextResponse.json({ success: false, error: "Forbidden: Admin access required." }, { status: 403 });
    }

    await connectDB();
    const body = await req.json();
    const {
      isEnabled,
      dispatchTime,
      activeDays,
      shiftMilestone,
      autoAttachPdf,
      autoAttachExcel,
    } = body;

    let schedule = await getOrCreateDispatchSchedule();

    if (typeof isEnabled === "boolean") schedule.isEnabled = isEnabled;
    if (dispatchTime && /^\d{2}:\d{2}$/.test(dispatchTime)) {
      schedule.dispatchTime = dispatchTime;
    }
    if (Array.isArray(activeDays) && activeDays.length > 0) {
      schedule.activeDays = activeDays;
    }
    if (shiftMilestone) schedule.shiftMilestone = shiftMilestone;
    if (typeof autoAttachPdf === "boolean") schedule.autoAttachPdf = autoAttachPdf;
    if (typeof autoAttachExcel === "boolean") schedule.autoAttachExcel = autoAttachExcel;

    // Recalculate nextRunAt
    schedule.nextRunAt = calculateNextRunTime(
      schedule.dispatchTime,
      schedule.activeDays,
      new Date()
    );

    await schedule.save();

    await recordAuditLog({
      action: "CRON_SCHEDULE_UPDATED",
      targetId: schedule._id.toString(),
      module: "CronScheduler",
      details: {
        isEnabled: schedule.isEnabled,
        dispatchTime: schedule.dispatchTime,
        activeDays: schedule.activeDays,
        shiftMilestone: schedule.shiftMilestone,
        autoAttachPdf: schedule.autoAttachPdf,
        autoAttachExcel: schedule.autoAttachExcel,
        nextRunAt: schedule.nextRunAt,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Automated cron dispatch schedule saved successfully.",
      schedule,
      timeRemaining: formatTimeRemaining(schedule.nextRunAt),
    });
  } catch (error) {
    console.error("PUT /api/cron/settings error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update cron schedule settings." },
      { status: 500 }
    );
  }
}
