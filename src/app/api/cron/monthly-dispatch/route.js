import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import ReportRecipient from "@/models/ReportRecipient";
import CronExecutionLog from "@/models/CronExecutionLog";
import { recordAuditLog } from "@/lib/audit";
import { authenticateRequest } from "@/lib/rbac";
import { executeReportBatchDispatch } from "@/lib/dispatch-service";
import {
  getOrCreateDispatchSchedule,
  acquireMonthlyCronLock,
  isMonthlyCronDueNow,
  calculateNextMonthlyRunTime,
  getPreviousMonthStr,
} from "@/lib/cron-scheduler";
import DispatchSchedule from "@/models/DispatchSchedule";

async function executeMonthlyDispatch(req) {
  const startTime = Date.now();
  try {
    await connectDB();

    const url = new URL(req.url);
    const isForced = url.searchParams.get("force") === "true" || url.searchParams.get("manual") === "true";
    const explicitMonth = url.searchParams.get("month");
    const authHeader = req.headers.get("authorization") || "";
    const querySecret = url.searchParams.get("secret");

    const expectedSecret = process.env.CRON_SECRET?.trim();
    const token = authHeader.replace(/^Bearer\s+/i, "").trim() || querySecret;
    const isCronAuthorized = expectedSecret && token === expectedSecret;

    if (!isCronAuthorized) {
      const auth = await authenticateRequest(req);
      const isAdmin =
        auth.authenticated &&
        (auth.user?.role?.code === "SUPER_ADMIN" || auth.user?.role?.code === "ADMIN");

      if (!isAdmin) {
        return NextResponse.json(
          { success: false, error: "Unauthorized: Valid CRON_SECRET or Admin session required." },
          { status: 401 }
        );
      }
    }

    const schedule = await getOrCreateDispatchSchedule();

    let targetMonth = explicitMonth && /^\d{4}-\d{2}$/.test(explicitMonth)
      ? explicitMonth
      : getPreviousMonthStr();

    if (!isForced) {
      const dueCheck = isMonthlyCronDueNow(schedule);
      if (!dueCheck.isDue) {
        return NextResponse.json({
          success: true,
          skipped: true,
          reason: dueCheck.reason,
          schedule: {
            monthlyEnabled: schedule.monthlyEnabled,
            monthlyDayOfMonth: schedule.monthlyDayOfMonth,
            monthlyDispatchTime: schedule.monthlyDispatchTime,
            nextMonthlyRunAt: schedule.nextMonthlyRunAt,
          },
        });
      }
      targetMonth = dueCheck.targetMonth || targetMonth;
    }

    const channels = [];
    if (schedule.enableWhatsappCron !== false) channels.push("WHATSAPP");
    if (schedule.enableEmailCron !== false) channels.push("EMAIL");

    if (channels.length === 0) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "Both WhatsApp and Outlook Email channels are disabled for automated cron.",
        dispatchedCount: 0,
      });
    }

    const recipients = await ReportRecipient.find({
      isActive: true,
      sendMonthlyReport: true,
    });

    if (recipients.length === 0) {
      return NextResponse.json({
        success: true,
        message: "Monthly cron executed. No active monthly recipients found.",
        dispatchedCount: 0,
        failedCount: 0,
      });
    }

    const lockedSchedule = await acquireMonthlyCronLock(targetMonth, { isForced });
    if (!lockedSchedule) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: `Monthly dispatch for ${targetMonth} is already in progress or already completed.`,
      });
    }

    let dispatch;
    try {
      dispatch = await executeReportBatchDispatch({
        recipients,
        periodType: "MONTHLY",
        periodLabel: targetMonth,
        channels,
        schedule: lockedSchedule,
        senderName: "Scheduled Monthly Audit Cron Worker",
        isCron: true,
      });
    } catch (dispatchErr) {
      await DispatchSchedule.updateOne(
        { singletonKey: "DEFAULT_SCHEDULE" },
        { $set: { lastMonthlyRunStatus: "FAILED" } }
      ).catch(() => {});
      throw dispatchErr;
    }

    const durationMs = Date.now() - startTime;
    const executionStatus =
      dispatch.failedCount === 0
        ? "SUCCESS"
        : dispatch.dispatchedCount > 0
        ? "PARTIAL"
        : "FAILED";

    await CronExecutionLog.create({
      triggerType: isForced ? "MANUAL_TRIGGER" : "SCHEDULED_CRON",
      reportType: "MONTHLY",
      channels,
      targetDate: targetMonth,
      dispatchedAt: new Date(),
      status: executionStatus,
      totalRecipients: recipients.length,
      successfulCount: dispatch.dispatchedCount,
      failedCount: dispatch.failedCount,
      durationMs,
      attachmentsDispatched: dispatch.attachmentsDelivered,
      recipients: dispatch.results,
      details: `Monthly batch (${targetMonth}, ${channels.join(" + ")}): ${dispatch.emailSent} Outlook emails, ${dispatch.whatsappSent} WhatsApp sent (${dispatch.failedCount} failed) in ${durationMs}ms.`,
    });

    schedule.lastMonthlyRunMonth = targetMonth;
    schedule.lastMonthlyRunAt = new Date();
    schedule.lastMonthlyRunStatus = executionStatus;
    schedule.nextMonthlyRunAt = calculateNextMonthlyRunTime(
      schedule.monthlyDayOfMonth || 1,
      schedule.monthlyDispatchTime || "09:00"
    );
    await schedule.save();

    await recordAuditLog({
      action: "CRON_MONTHLY_REPORT_DISPATCH",
      targetId: "AUTOMATED_MONTHLY_CRON",
      module: "ReportDispatch",
      details: {
        month: targetMonth,
        channels,
        emailSent: dispatch.emailSent,
        whatsappSent: dispatch.whatsappSent,
        dispatchedCount: dispatch.dispatchedCount,
        failedCount: dispatch.failedCount,
        durationMs,
      },
    });

    return NextResponse.json({
      success: true,
      message: `Monthly dispatch (${targetMonth}) completed: ${dispatch.emailSent} Outlook emails, ${dispatch.whatsappSent} WhatsApp sent.`,
      month: targetMonth,
      channels,
      totalRecipients: recipients.length,
      dispatchedCount: dispatch.dispatchedCount,
      failedCount: dispatch.failedCount,
      emailSent: dispatch.emailSent,
      whatsappSent: dispatch.whatsappSent,
      durationMs,
      nextMonthlyRunAt: schedule.nextMonthlyRunAt,
      results: dispatch.results,
    });
  } catch (error) {
    console.error("CRON /api/cron/monthly-dispatch error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function GET(req) {
  return executeMonthlyDispatch(req);
}

export async function POST(req) {
  return executeMonthlyDispatch(req);
}
