import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import ReportRecipient from "@/models/ReportRecipient";
import CronExecutionLog from "@/models/CronExecutionLog";
import { recordAuditLog } from "@/lib/audit";
import { authenticateRequest } from "@/lib/rbac";
import { executeReportBatchDispatch } from "@/lib/dispatch-service";
import {
  getOrCreateDispatchSchedule,
  isCronDueNow,
  calculateNextRunTime,
  getISTParts,
} from "@/lib/cron-scheduler";

async function executeDailyDispatch(req) {
  const startTime = Date.now();
  try {
    await connectDB();

    const url = new URL(req.url);
    const isForced = url.searchParams.get("force") === "true" || url.searchParams.get("manual") === "true";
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

    if (!isForced) {
      const istCheckDate =
        new Date().getTimezoneOffset() === 0
          ? new Date(Date.now() + 330 * 60 * 1000)
          : new Date();
      const dueCheck = isCronDueNow(schedule, istCheckDate);
      if (!dueCheck.isDue) {
        return NextResponse.json({
          success: true,
          skipped: true,
          reason: dueCheck.reason,
          schedule: {
            isEnabled: schedule.isEnabled,
            dispatchTime: schedule.dispatchTime,
            activeDays: schedule.activeDays,
            nextRunAt: schedule.nextRunAt,
          },
        });
      }
    }

    const { dateStr: todayStr } = getISTParts();

    const channels = [];
    if (schedule.enableWhatsappCron !== false) channels.push("WHATSAPP");
    if (schedule.enableEmailCron !== false) channels.push("EMAIL");

    if (channels.length === 0) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "Both WhatsApp and Outlook Email channels are disabled for daily cron.",
        dispatchedCount: 0,
      });
    }

    const recipients = await ReportRecipient.find({
      isActive: true,
      sendDailyReport: true,
    });

    if (recipients.length === 0) {
      return NextResponse.json({
        success: true,
        message: "Cron executed. No active daily recipients found.",
        dispatchedCount: 0,
        failedCount: 0,
      });
    }

    const dispatch = await executeReportBatchDispatch({
      recipients,
      periodType: "DAILY",
      periodLabel: todayStr,
      channels,
      schedule,
      senderName: "Scheduled Daily EOD Cron Worker",
      isCron: true,
    });

    const durationMs = Date.now() - startTime;
    const executionStatus =
      dispatch.failedCount === 0
        ? "SUCCESS"
        : dispatch.dispatchedCount > 0
        ? "PARTIAL"
        : "FAILED";

    const cronLog = await CronExecutionLog.create({
      triggerType: isForced ? "MANUAL_TRIGGER" : "SCHEDULED_CRON",
      reportType: "DAILY",
      channels,
      targetDate: todayStr,
      dispatchedAt: new Date(),
      status: executionStatus,
      totalRecipients: recipients.length,
      successfulCount: dispatch.dispatchedCount,
      failedCount: dispatch.failedCount,
      durationMs,
      attachmentsDispatched: dispatch.attachmentsDelivered,
      recipients: dispatch.results,
      details: `Daily batch (${channels.join(" + ")}): ${dispatch.emailSent} Outlook emails, ${dispatch.whatsappSent} WhatsApp sent (${dispatch.failedCount} failed) in ${durationMs}ms.`,
    });

    schedule.lastRunDate = todayStr;
    schedule.lastRunAt = new Date();
    schedule.lastRunStatus = executionStatus;
    schedule.lastRunSummary = {
      executionLogId: cronLog._id.toString(),
      totalRecipients: recipients.length,
      successfulCount: dispatch.dispatchedCount,
      failedCount: dispatch.failedCount,
      emailSent: dispatch.emailSent,
      whatsappSent: dispatch.whatsappSent,
      durationMs,
    };
    schedule.nextRunAt = calculateNextRunTime(schedule.dispatchTime, schedule.activeDays);
    await schedule.save();

    await recordAuditLog({
      action: "CRON_DAILY_REPORT_DISPATCH",
      targetId: "AUTOMATED_DAILY_CRON",
      module: "ReportDispatch",
      details: {
        date: todayStr,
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
      message: `Daily dispatch completed: ${dispatch.emailSent} Outlook emails, ${dispatch.whatsappSent} WhatsApp sent.`,
      date: todayStr,
      channels,
      totalRecipients: recipients.length,
      dispatchedCount: dispatch.dispatchedCount,
      failedCount: dispatch.failedCount,
      emailSent: dispatch.emailSent,
      whatsappSent: dispatch.whatsappSent,
      durationMs,
      attachmentsDispatched: dispatch.attachmentsDelivered,
      nextRunAt: schedule.nextRunAt,
      results: dispatch.results,
    });
  } catch (error) {
    console.error("CRON /api/cron/daily-dispatch error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function GET(req) {
  return executeDailyDispatch(req);
}

export async function POST(req) {
  return executeDailyDispatch(req);
}
