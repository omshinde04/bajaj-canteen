import ReportRecipient from "@/models/ReportRecipient";
import Notification from "@/models/Notification";
import { cleanPhoneNumber, sendWhatsAppReportMessage } from "@/lib/whatsapp";
import { sendOperationsReportEmail } from "@/lib/mailer";
import {
  getOperationalAuditData,
  getMonthlyOperationalAuditData,
  generatePdfBuffer,
  generateExcelWorkbookBuffer,
} from "@/lib/report-generator";

/**
 * Shared dual-channel (WhatsApp + Outlook Email) dispatch runner for Daily and Monthly audits.
 * Guarantees independent channel execution with zero ambiguity in logs or delivery counts.
 */
export async function executeReportBatchDispatch({
  recipients,
  periodType = "DAILY", // "DAILY" | "MONTHLY"
  periodLabel,
  channels = ["WHATSAPP", "EMAIL"],
  schedule = null,
  senderName = "Bajaj Automated Dispatch System",
  isCron = false,
  templateName = "daily_facility_report_v1",
}) {
  const isMonthly = periodType === "MONTHLY";
  const wantWhatsapp = channels.includes("WHATSAPP");
  const wantEmail = channels.includes("EMAIL");

  const reportData = isMonthly
    ? await getMonthlyOperationalAuditData(periodLabel)
    : await getOperationalAuditData(periodLabel);
  const summaryData = reportData.summary;

  // Determine whether any email recipient needs PDF / Excel buffers so we render at most once
  let sharedPdfBuffer = null;
  let sharedExcelBuffer = null;
  let attachmentsFailedNote = null;

  const activeEmailTargets = wantEmail
    ? recipients.filter((r) => r.sendEmail !== false && Boolean(r.email))
    : [];

  if (activeEmailTargets.length > 0) {
    const needPdf = activeEmailTargets.some(
      (r) => (schedule ? schedule.autoAttachPdf !== false : true) && r.includePdf !== false
    );
    const needExcel = activeEmailTargets.some(
      (r) => (schedule ? schedule.autoAttachExcel !== false : true) && r.includeExcel !== false
    );

    if (needPdf) {
      try {
        sharedPdfBuffer = await generatePdfBuffer(reportData);
      } catch (err) {
        console.error("Shared Email PDF generation failed:", err.message);
        attachmentsFailedNote = "PDF attachment unavailable";
      }
    }

    if (needExcel) {
      try {
        sharedExcelBuffer = await generateExcelWorkbookBuffer(reportData);
      } catch (err) {
        console.error("Shared Email Excel generation failed:", err.message);
      }
    }
  }

  const results = [];
  const attachmentsDelivered = new Set();
  const seenEmails = new Set();
  const seenPhones = new Set();

  for (const recipient of recipients) {
    const allowPdf = (schedule ? schedule.autoAttachPdf !== false : true) && recipient.includePdf !== false;
    const allowExcel = (schedule ? schedule.autoAttachExcel !== false : true) && recipient.includeExcel !== false;

    const recipientUpdates = {};
    let anyChannelSuccess = false;

    // -------------------------------------------------------------------------
    // 1. WHATSAPP CHANNEL
    // -------------------------------------------------------------------------
    if (wantWhatsapp && recipient.sendWhatsapp !== false) {
      const normalizedPhone = cleanPhoneNumber(recipient.whatsapp);
      if (!recipient.whatsapp || !normalizedPhone) {
        results.push({
          recipientId: String(recipient._id),
          name: recipient.name,
          channel: "WHATSAPP",
          phone: null,
          email: recipient.email || null,
          status: "FAILED",
          error: "No WhatsApp number configured.",
        });
      } else if (seenPhones.has(normalizedPhone)) {
        results.push({
          recipientId: String(recipient._id),
          name: recipient.name,
          channel: "WHATSAPP",
          phone: recipient.whatsapp,
          email: recipient.email || null,
          status: "SKIPPED_DUPLICATE",
          notice: `Skipped duplicate WhatsApp delivery to ${recipient.whatsapp} within this batch.`,
          error: null,
        });
      } else {
        seenPhones.add(normalizedPhone);
        const waRes = await sendWhatsAppReportMessage({
          to: recipient.whatsapp,
          summary: summaryData,
          recipientName: recipient.name,
          dateStr: periodLabel,
          templateName,
          includePdf: allowPdf,
          includeExcel: allowExcel,
          reportData,
        });

        const waStatus = waRes.success ? "SENT" : "FAILED";
        if (waRes.attachments && Array.isArray(waRes.attachments)) {
          waRes.attachments.forEach((a) => {
            if (a.success && a.type) attachmentsDelivered.add(a.type);
          });
        }

        const notif = await Notification.create({
          title: `${isMonthly ? "Monthly" : "Daily"} Canteen Audit WhatsApp (${periodLabel})`,
          message: `WhatsApp ${isMonthly ? "monthly" : "daily"} audit dispatched to ${recipient.name} (${recipient.whatsapp}). Checksheets: ${summaryData.fillupPercentage}%, Tea: ${summaryData.totalDeliveredLiters}L, Plates: ${summaryData.totalConsumedPlates}, Biscuits: ${summaryData.totalStockConsumed || 0} pkts, OT: ${summaryData.totalOvertimeCount}.`,
          channel: "WHATSAPP",
          direction: "OUTGOING",
          sender: senderName,
          recipient: `${recipient.name} (${recipient.whatsapp})`,
          status: waStatus,
          priority: "NORMAL",
          isRead: false,
          metadata: {
            cron: isCron,
            periodType,
            recipientId: recipient._id,
            reportDate: periodLabel,
            templateName,
            messageId: waRes.messageId || null,
            simulated: waRes.simulated || false,
            attachments: waRes.attachments || [],
            error: waRes.error || null,
          },
        });

        if (waRes.success) {
          anyChannelSuccess = true;
          recipientUpdates.lastWhatsappSentAt = new Date();
        }

        results.push({
          recipientId: String(recipient._id),
          name: recipient.name,
          channel: "WHATSAPP",
          phone: recipient.whatsapp,
          email: recipient.email || null,
          status: waStatus,
          messageId: waRes.messageId || null,
          simulated: waRes.simulated || false,
          notificationId: String(notif._id),
          notice: waRes.notice || null,
          attachments: waRes.attachments || [],
          error: waRes.error || null,
        });
      }
    }

    // -------------------------------------------------------------------------
    // 2. OUTLOOK / EMAIL CHANNEL (NODEMAILER SMTP)
    // -------------------------------------------------------------------------
    if (wantEmail && recipient.sendEmail !== false) {
      const normalizedEmail = typeof recipient.email === "string" ? recipient.email.trim().toLowerCase() : "";
      if (!normalizedEmail) {
        results.push({
          recipientId: String(recipient._id),
          name: recipient.name,
          channel: "EMAIL",
          phone: recipient.whatsapp || null,
          email: null,
          status: "FAILED",
          error: "No Outlook/Email address configured.",
        });
      } else if (seenEmails.has(normalizedEmail)) {
        results.push({
          recipientId: String(recipient._id),
          name: recipient.name,
          channel: "EMAIL",
          phone: recipient.whatsapp || null,
          email: recipient.email,
          status: "SKIPPED_DUPLICATE",
          notice: `Skipped duplicate email delivery to ${recipient.email} within this batch.`,
          error: null,
        });
      } else {
        seenEmails.add(normalizedEmail);
        const emailRes = await sendOperationsReportEmail({
          to: recipient.email,
          recipientName: recipient.name,
          periodLabel,
          periodType,
          reportData,
          pdfBuffer: sharedPdfBuffer,
          excelBuffer: sharedExcelBuffer,
          includePdf: allowPdf,
          includeExcel: allowExcel,
        });

        const emailStatus = emailRes.success ? "SENT" : "FAILED";
        if (emailRes.success) {
          if (allowPdf && sharedPdfBuffer) attachmentsDelivered.add("PDF");
          if (allowExcel && sharedExcelBuffer) attachmentsDelivered.add("EXCEL");
        }

        const notif = await Notification.create({
          title: `${isMonthly ? "Monthly" : "Daily"} Outlook Email Audit (${periodLabel})`,
          message: `Outlook email ${isMonthly ? "monthly" : "daily"} report delivered to ${recipient.name} (${recipient.email}). Checksheets: ${summaryData.fillupPercentage}%, Tea: ${summaryData.totalDeliveredLiters}L, Plates: ${summaryData.totalConsumedPlates}, Biscuits: ${summaryData.totalStockConsumed || 0} pkts, OT: ${summaryData.totalOvertimeCount}.${attachmentsFailedNote ? ` Note: ${attachmentsFailedNote}.` : ""}`,
          channel: "EMAIL",
          direction: "OUTGOING",
          sender: senderName,
          recipient: `${recipient.name} (${recipient.email})`,
          status: emailStatus,
          priority: "NORMAL",
          isRead: false,
          metadata: {
            cron: isCron,
            periodType,
            recipientId: recipient._id,
            reportDate: periodLabel,
            messageId: emailRes.messageId || null,
            simulated: emailRes.simulated || false,
            attachments: emailRes.attachments || [],
            error: emailRes.error || null,
          },
        });

        if (emailRes.success) {
          anyChannelSuccess = true;
          recipientUpdates.lastEmailSentAt = new Date();
        }

        results.push({
          recipientId: String(recipient._id),
          name: recipient.name,
          channel: "EMAIL",
          phone: recipient.whatsapp || null,
          email: recipient.email,
          status: emailStatus,
          messageId: emailRes.messageId || null,
          simulated: emailRes.simulated || false,
          notificationId: String(notif._id),
          attachments: emailRes.attachments || [],
          error: emailRes.error || null,
        });
      }
    }

    if (anyChannelSuccess) {
      recipientUpdates.lastSentAt = new Date();
      await ReportRecipient.findByIdAndUpdate(recipient._id, recipientUpdates);
    }
  }

  const sentResults = results.filter((r) => r.status === "SENT");
  const failedResults = results.filter((r) => r.status === "FAILED");

  return {
    reportData,
    summaryData,
    results,
    attachmentsDelivered: Array.from(attachmentsDelivered),
    dispatchedCount: sentResults.length,
    failedCount: failedResults.length,
    whatsappSent: sentResults.filter((r) => r.channel === "WHATSAPP").length,
    whatsappFailed: failedResults.filter((r) => r.channel === "WHATSAPP").length,
    emailSent: sentResults.filter((r) => r.channel === "EMAIL").length,
    emailFailed: failedResults.filter((r) => r.channel === "EMAIL").length,
  };
}
