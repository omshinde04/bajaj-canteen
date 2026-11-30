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
import { getOperationalAuditData } from "@/lib/report-generator";
import { authenticateRequest } from "@/lib/rbac";

export async function POST(req) {
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const isAuthorized =
      auth.user?.role?.code === "SUPER_ADMIN" ||
      auth.user?.role?.code === "ADMIN" ||
      auth.user?.role?.permissions?.includes("manage_settings") ||
      auth.user?.role?.permissions?.includes("export");

    if (!isAuthorized) {
      return NextResponse.json({ success: false, error: "Forbidden: Admin privileges required to dispatch reports." }, { status: 403 });
    }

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

    // 2. Fetch Aggregated Operational Metrics and Defect Records for Report Date
    const reportData = await getOperationalAuditData(reportDate);
    const summaryData = reportData.summary;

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
        reportData,
      });

      const messageStatus = sendResult.success ? "SENT" : "FAILED";

      // 4. Log in Notification system
      const notificationRecord = await Notification.create({
        title: `Daily Canteen Audit WhatsApp Dispatch (${reportDate})`,
        message: `Official operations audit summary dispatched to ${recipient.name} (${recipient.whatsapp}). Checksheets: ${summaryData.fillupPercentage}%, Defects: ${summaryData.totalDefectsCount || 0}, Tea: ${summaryData.totalDeliveredLiters}L, Wastage: ${summaryData.totalWasteLiters}L, Plates: ${summaryData.totalConsumedPlates}, OT: ${summaryData.totalOvertimeCount} workers.${sendResult.attachments?.length ? ` Attachments: ${sendResult.attachments.map(a => a.filename).join(", ")}` : ""}`,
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
