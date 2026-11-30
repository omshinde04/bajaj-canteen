import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import ReportRecipient from "@/models/ReportRecipient";
import Notification from "@/models/Notification";
import CheckSheet from "@/models/CheckSheet";
import Submission from "@/models/Submission";
import TeaDeliveryLog from "@/models/TeaDeliveryLog";
import CounterLog from "@/models/CounterLog";
import OvertimeLog from "@/models/OvertimeLog";
import { recordAuditLog } from "@/lib/audit";
import { sendWhatsAppTemplate, formatDailyReportParameters } from "@/lib/whatsapp";

async function executeDailyDispatch(req) {
  try {
    await connectDB();

    // 1. Verify Cron Security Key (if CRON_SECRET is configured)
    const expectedSecret = process.env.CRON_SECRET?.trim();
    if (expectedSecret) {
      const authHeader = req.headers.get("authorization") || "";
      const url = new URL(req.url);
      const querySecret = url.searchParams.get("secret");

      const token = authHeader.replace(/^Bearer\s+/i, "").trim() || querySecret;
      if (token !== expectedSecret) {
        return NextResponse.json(
          { success: false, error: "Unauthorized cron execution request." },
          { status: 401 }
        );
      }
    }

    const todayStr = new Date().toISOString().split("T")[0];

    // 2. Query all active recipients configured for daily automated reports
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

    // 3. Aggregate daily operations data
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

    // 4. Batch Dispatch to WhatsApp
    const dispatchResults = [];
    for (const recipient of recipients) {
      if (!recipient.whatsapp) continue;

      const bodyParameters = formatDailyReportParameters(summaryData, recipient.name, todayStr);
      const sendResult = await sendWhatsAppTemplate({
        to: recipient.whatsapp,
        templateName: "canteen_daily_report_v1",
        languageCode: "en",
        bodyParameters,
      });

      const messageStatus = sendResult.success ? "SENT" : "FAILED";

      await Notification.create({
        title: `Automated EOD Daily WhatsApp Audit Dispatch (${todayStr})`,
        message: `Scheduled end-of-day operations summary auto-dispatched to ${recipient.name} (${recipient.whatsapp}). Fill: ${fillupPercentage}%, Tea: ${totalDeliveredLiters}L, Plates: ${totalConsumedPlates}, OT: ${totalOvertimeCount}.`,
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
        },
      });

      if (sendResult.success) {
        await ReportRecipient.findByIdAndUpdate(recipient._id, { lastSentAt: new Date() });
      }

      dispatchResults.push({
        name: recipient.name,
        phone: recipient.whatsapp,
        status: messageStatus,
        messageId: sendResult.messageId,
      });
    }

    await recordAuditLog({
      action: "CRON_DAILY_WHATSAPP_DISPATCH",
      targetId: "AUTOMATED_CRON",
      module: "ReportDispatch",
      details: {
        date: todayStr,
        totalRecipients: recipients.length,
        dispatchedCount: dispatchResults.filter((r) => r.status === "SENT").length,
      },
    });

    return NextResponse.json({
      success: true,
      message: `Automated daily EOD WhatsApp dispatch executed successfully.`,
      date: todayStr,
      totalRecipients: recipients.length,
      dispatchedCount: dispatchResults.filter((r) => r.status === "SENT").length,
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
