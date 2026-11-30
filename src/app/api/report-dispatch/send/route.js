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
import { sendWhatsAppReportMessage, formatDailyReportParameters } from "@/lib/whatsapp";

export async function POST(req) {
  try {
    await connectDB();
    const body = await req.json();
    const { recipientId, all, frequency = "DAILY", date, templateName = "canteen_daily_report_v1" } = body;

    const reportDate = date || new Date().toISOString().split("T")[0];

    // 1. Fetch Target Recipients
    let targetRecipients = [];
    if (recipientId) {
      const single = await ReportRecipient.findById(recipientId);
      if (!single) {
        return NextResponse.json({ success: false, error: "Recipient not found." }, { status: 404 });
      }
      targetRecipients = [single];
    } else if (all) {
      const filter = { isActive: true };
      if (frequency === "DAILY") {
        filter.sendDailyReport = true;
      } else if (frequency === "MONTHLY") {
        filter.sendMonthlyReport = true;
      }
      targetRecipients = await ReportRecipient.find(filter);
    } else {
      return NextResponse.json(
        { success: false, error: "Must specify recipientId or set all: true" },
        { status: 400 }
      );
    }

    if (targetRecipients.length === 0) {
      return NextResponse.json({
        success: true,
        message: "No active recipients matched the dispatch criteria.",
        dispatchedCount: 0,
        results: [],
      });
    }

    // 2. Aggregate Operational Metrics for the Report Date
    const startOfDay = new Date(`${reportDate}T00:00:00.000Z`);
    const endOfDay = new Date(`${reportDate}T23:59:59.999Z`);

    const [
      totalChecksheets,
      submissions,
      teaLogs,
      counterLogs,
      overtimeLogs,
    ] = await Promise.all([
      CheckSheet.countDocuments({ isActive: true }),
      Submission.find({ createdAt: { $gte: startOfDay, $lte: endOfDay } }).select("hasDefects").lean(),
      TeaDeliveryLog.find({ date: reportDate }).lean(),
      CounterLog.find({ date: reportDate }).lean(),
      OvertimeLog.find({ date: reportDate }).lean(),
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

    // 3. Dispatch to Each Recipient
    const dispatchResults = [];
    for (const recipient of targetRecipients) {
      if (!recipient.whatsapp) {
        dispatchResults.push({
          recipientId: recipient._id,
          name: recipient.name,
          phone: null,
          status: "FAILED",
          error: "Recipient has no WhatsApp phone number configured.",
        });
        continue;
      }

      const sendResult = await sendWhatsAppReportMessage({
        to: recipient.whatsapp,
        summary: summaryData,
        recipientName: recipient.name,
        dateStr: reportDate,
        includePdf: recipient.includePdf !== false,
        includeExcel: recipient.includeExcel !== false,
      });

      const messageStatus = sendResult.success ? "SENT" : "FAILED";

      // 4. Log in Notification system
      const notificationRecord = await Notification.create({
        title: `Daily Canteen Audit WhatsApp Dispatch (${reportDate})`,
        message: `Official operations audit summary dispatched to ${recipient.name} (${recipient.whatsapp}). Checksheets: ${fillupPercentage}%, Tea: ${totalDeliveredLiters}L, Wastage: ${totalWasteLiters}L, Plates: ${totalConsumedPlates}, OT: ${totalOvertimeCount} workers.${sendResult.attachments?.length ? ` Attachments: ${sendResult.attachments.map(a => a.filename).join(", ")}` : ""}`,
        channel: "WHATSAPP",
        direction: "OUTGOING",
        sender: "Bajaj Automated Dispatch System",
        recipient: `${recipient.name} (${recipient.whatsapp})`,
        status: messageStatus,
        priority: "NORMAL",
        isRead: false,
        metadata: {
          recipientId: recipient._id,
          reportDate,
          templateName,
          messageId: sendResult.messageId || null,
          simulated: sendResult.simulated || false,
          attachments: sendResult.attachments || [],
          error: sendResult.error || null,
        },
      });

      // 5. Update Recipient lastSentAt
      if (sendResult.success) {
        await ReportRecipient.findByIdAndUpdate(recipient._id, { lastSentAt: new Date() });
      }

      dispatchResults.push({
        recipientId: recipient._id,
        name: recipient.name,
        phone: recipient.whatsapp,
        status: messageStatus,
        messageId: sendResult.messageId || null,
        simulated: sendResult.simulated || false,
        notificationId: notificationRecord._id,
        notice: sendResult.notice || null,
        attachments: sendResult.attachments || [],
        error: sendResult.error || null,
      });
    }

    // 6. Record Audit Log
    await recordAuditLog({
      action: "WHATSAPP_REPORT_DISPATCH",
      targetId: recipientId || "BATCH_ALL",
      module: "ReportDispatch",
      details: {
        reportDate,
        totalRecipients: targetRecipients.length,
        dispatchedCount: dispatchResults.filter((r) => r.status === "SENT").length,
        failedCount: dispatchResults.filter((r) => r.status === "FAILED").length,
      },
    });

    const successCount = dispatchResults.filter((r) => r.status === "SENT").length;
    const failCount = dispatchResults.filter((r) => r.status === "FAILED").length;

    return NextResponse.json({
      success: true,
      message: `WhatsApp dispatch completed. ${successCount} sent, ${failCount} failed.`,
      dispatchedCount: successCount,
      failedCount: failCount,
      reportDate,
      summary: summaryData,
      results: dispatchResults,
    });
  } catch (error) {
    console.error("POST /api/report-dispatch/send error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
