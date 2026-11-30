import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import ReportRecipient from "@/models/ReportRecipient";
import Notification from "@/models/Notification";
import CheckSheet from "@/models/CheckSheet";
import Submission from "@/models/Submission";
import TeaDeliveryLog from "@/models/TeaDeliveryLog";
import CounterLog from "@/models/CounterLog";
import OvertimeLog from "@/models/OvertimeLog";
import DispatchSchedule from "@/models/DispatchSchedule";
import CronExecutionLog from "@/models/CronExecutionLog";
import { recordAuditLog } from "@/lib/audit";
import { sendWhatsAppReportMessage } from "@/lib/whatsapp";
import {
  getOrCreateDispatchSchedule,
  isCronDueNow,
  calculateNextRunTime,
} from "@/lib/cron-scheduler";

async function executeDailyDispatch(req) {
  const startTime = Date.now();
  try {
    await connectDB();

    const url = new URL(req.url);
    const isForced = url.searchParams.get("force") === "true" || url.searchParams.get("manual") === "true";
    const authHeader = req.headers.get("authorization") || "";
    const querySecret = url.searchParams.get("secret");

    // 1. Verify Cron Security Key (if CRON_SECRET is configured and not forced from internal admin)
    const expectedSecret = process.env.CRON_SECRET?.trim();
    if (expectedSecret && !isForced) {
      const token = authHeader.replace(/^Bearer\s+/i, "").trim() || querySecret;
      if (token !== expectedSecret) {
        return NextResponse.json(
          { success: false, error: "Unauthorized cron execution request." },
          { status: 401 }
        );
      }
    }

    // 2. Check Admin Cron Schedule Settings
    const schedule = await getOrCreateDispatchSchedule();

    if (!isForced) {
      const dueCheck = isCronDueNow(schedule);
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

    const todayStr = new Date().toISOString().split("T")[0];

    // 3. Query all active recipients configured for daily automated reports
    const recipients = await ReportRecipient.find({
      isActive: true,
      sendDailyReport: true,
    });

    if (recipients.length === 0) {
      return NextResponse.json({
        success: true,
        message: "Cron executed. No active daily recipients found.",
        dispatchedCount: 0,
      });
    }

    // 4. Aggregate daily operations data
    const startOfDay = new Date(`${todayStr}T00:00:00.000Z`);
    const endOfDay = new Date(`${todayStr}T23:59:59.999Z`);

    const [
      totalChecksheets,
      submissions,
      teaLogs,
      counterLogs,
      overtimeLogs,
    ] = await Promise.all([
      CheckSheet.countDocuments({ isActive: true }),
      Submission.find({ createdAt: { $gte: startOfDay, $lte: endOfDay } }).select("hasDefects").lean(),
      TeaDeliveryLog.find({ date: todayStr }).lean(),
      CounterLog.find({ date: todayStr }).lean(),
      OvertimeLog.find({ date: todayStr }).lean(),
    ]);

    const filledChecksheets = submissions.length;
    const fillupPercentage = totalChecksheets > 0 ? Math.round((filledChecksheets / totalChecksheets) * 100) : 0;
    const totalDeliveredLiters = teaLogs.reduce((acc, t) => acc + (t.deliveredLiters || 0), 0);
    const totalConsumedLiters = teaLogs.reduce((acc, t) => acc + (t.consumedLiters || 0), 0);
    const totalWasteLiters = teaLogs.reduce((acc, t) => acc + (t.wasteLiters || 0), 0);
    const teaWastageRate = totalDeliveredLiters > 0 ? Math.round((totalWasteLiters / totalDeliveredLiters) * 100) : 0;
    const totalConsumedPlates = counterLogs.reduce((acc, c) => acc + (c.consumedPlates || 0), 0);
    const totalBalancePlates = counterLogs.reduce((acc, c) => acc + (c.balancePlates || 0), 0);
    const totalOvertimeCount = overtimeLogs.reduce((acc, o) => acc + (o.totalCount || 0), 0);

    const summaryData = {
      totalChecksheets,
      filledChecksheets,
      fillupPercentage,
      totalDeliveredLiters,
      totalConsumedLiters,
      totalWasteLiters,
      teaWastageRate,
      totalConsumedPlates,
      totalBalancePlates,
      totalOvertimeCount,
    };

    // 5. Batch Dispatch to WhatsApp (with PDF and Excel attachments as configured)
    const dispatchResults = [];
    const attachmentsDelivered = new Set();

    for (const recipient of recipients) {
      if (!recipient.whatsapp) continue;

      const includePdf = schedule.autoAttachPdf !== false && recipient.includePdf !== false;
      const includeExcel = schedule.autoAttachExcel !== false && recipient.includeExcel !== false;

      const sendResult = await sendWhatsAppReportMessage({
        to: recipient.whatsapp,
        summary: summaryData,
        recipientName: recipient.name,
        dateStr: todayStr,
        includePdf,
        includeExcel,
      });

      const messageStatus = sendResult.success ? "SENT" : "FAILED";

      if (sendResult.attachments && Array.isArray(sendResult.attachments)) {
        sendResult.attachments.forEach((a) => {
          if (a.success && a.type) attachmentsDelivered.add(a.type);
        });
      }

      await Notification.create({
        title: `Automated EOD Daily WhatsApp Audit Dispatch (${todayStr})`,
        message: `Scheduled end-of-day operations summary auto-dispatched to ${recipient.name} (${recipient.whatsapp}). Fill: ${fillupPercentage}%, Tea: ${totalDeliveredLiters}L, Plates: ${totalConsumedPlates}, OT: ${totalOvertimeCount}.${sendResult.attachments?.length ? ` Attachments: ${sendResult.attachments.map(a => a.filename).join(", ")}` : ""}`,
        channel: "WHATSAPP",
        direction: "OUTGOING",
        sender: "Scheduled Daily EOD Cron Worker",
        recipient: `${recipient.name} (${recipient.whatsapp})`,
        status: messageStatus,
        priority: "NORMAL",
        isRead: false,
        metadata: {
          cron: true,
          recipientId: recipient._id,
          reportDate: todayStr,
          messageId: sendResult.messageId || null,
          simulated: sendResult.simulated || false,
          attachments: sendResult.attachments || [],
        },
      });

      if (sendResult.success) {
        await ReportRecipient.findByIdAndUpdate(recipient._id, { lastSentAt: new Date() });
      }

      dispatchResults.push({
        recipientId: recipient._id.toString(),
        name: recipient.name,
        phone: recipient.whatsapp,
        status: messageStatus,
        messageId: sendResult.messageId || null,
        notice: sendResult.notice || null,
        error: sendResult.error || null,
      });
    }

    const durationMs = Date.now() - startTime;
    const successfulCount = dispatchResults.filter((r) => r.status === "SENT").length;
    const failedCount = dispatchResults.filter((r) => r.status === "FAILED").length;
    const executionStatus = failedCount === 0 ? "SUCCESS" : successfulCount > 0 ? "PARTIAL" : "FAILED";

    // 6. Record Cron Execution History Log
    const cronLog = await CronExecutionLog.create({
      triggerType: isForced ? "MANUAL_TRIGGER" : "SCHEDULED_CRON",
      targetDate: todayStr,
      dispatchedAt: new Date(),
      status: executionStatus,
      totalRecipients: recipients.length,
      successfulCount,
      failedCount,
      durationMs,
      attachmentsDispatched: Array.from(attachmentsDelivered),
      recipients: dispatchResults,
      details: `Dispatched ${successfulCount} of ${recipients.length} recipients in ${durationMs}ms.`,
    });

    // 7. Update DispatchSchedule Status & Next Execution
    schedule.lastRunDate = todayStr;
    schedule.lastRunAt = new Date();
    schedule.lastRunStatus = executionStatus;
    schedule.lastRunSummary = {
      executionLogId: cronLog._id.toString(),
      totalRecipients: recipients.length,
      successfulCount,
      failedCount,
      durationMs,
    };
    schedule.nextRunAt = calculateNextRunTime(schedule.dispatchTime, schedule.activeDays);
    await schedule.save();

    await recordAuditLog({
      action: "CRON_DAILY_WHATSAPP_DISPATCH",
      targetId: "AUTOMATED_CRON",
      module: "ReportDispatch",
      details: {
        date: todayStr,
        totalRecipients: recipients.length,
        dispatchedCount: successfulCount,
        failedCount,
        durationMs,
      },
    });

    return NextResponse.json({
      success: true,
      message: `Automated daily EOD WhatsApp dispatch executed successfully.`,
      date: todayStr,
      totalRecipients: recipients.length,
      dispatchedCount: successfulCount,
      failedCount,
      durationMs,
      attachmentsDispatched: Array.from(attachmentsDelivered),
      nextRunAt: schedule.nextRunAt,
      results: dispatchResults,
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
