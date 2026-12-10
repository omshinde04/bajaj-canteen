import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import ReportRecipient from "@/models/ReportRecipient";
import { recordAuditLog } from "@/lib/audit";
import { authenticateRequest } from "@/lib/rbac";
import { executeReportBatchDispatch } from "@/lib/dispatch-service";
import {
  getISTParts,
  getPreviousMonthStr,
  acquireManualDispatchLock,
  releaseManualDispatchLock,
} from "@/lib/cron-scheduler";
import { createApiContext, apiSuccess, handleApiException } from "@/lib/api-handler";

export async function POST(req) {
  const ctx = createApiContext("/api/report-dispatch/send", "POST");
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    ctx.user = auth.user;
    const isAuthorized =
      auth.user?.role?.code === "SUPER_ADMIN" ||
      auth.user?.role?.code === "ADMIN" ||
      auth.user?.role?.permissions?.includes("manage_settings") ||
      auth.user?.role?.permissions?.includes("export");

    if (!isAuthorized) {
      return NextResponse.json(
        { success: false, error: "Forbidden: Admin privileges required to dispatch reports." },
        { status: 403 }
      );
    }

    await connectDB();
    const body = await req.json();
    const {
      recipientId,
      all,
      frequency = "DAILY",
      periodType,
      date,
      month,
      channels = ["WHATSAPP", "EMAIL"],
      templateName = "daily_facility_report_v1",
    } = body;

    const effectivePeriodType = (periodType || frequency) === "MONTHLY" ? "MONTHLY" : "DAILY";
    const ist = getISTParts();
    const periodLabel =
      effectivePeriodType === "MONTHLY"
        ? month || getPreviousMonthStr()
        : date || ist.dateStr;

    const activeChannels = Array.isArray(channels) && channels.length > 0
      ? channels.map((c) => String(c).toUpperCase()).filter((c) => c === "WHATSAPP" || c === "EMAIL")
      : ["WHATSAPP", "EMAIL"];

    if (activeChannels.length === 0) {
      return NextResponse.json(
        { success: false, error: "Select at least one valid channel (WHATSAPP or EMAIL)." },
        { status: 400 }
      );
    }

    let targetRecipients = [];
    if (recipientId) {
      const single = await ReportRecipient.findById(recipientId);
      if (!single) {
        return NextResponse.json({ success: false, error: "Recipient not found." }, { status: 404 });
      }
      targetRecipients = [single];
    } else if (all) {
      const filter = { isActive: true };
      if (effectivePeriodType === "MONTHLY") {
        filter.sendMonthlyReport = true;
      } else {
        filter.sendDailyReport = true;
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
        failedCount: 0,
        whatsappSent: 0,
        emailSent: 0,
        results: [],
      });
    }

    const lockKey = `${effectivePeriodType}:${recipientId || "BATCH_ALL"}:${periodLabel}`;
    const lockAcquired = await acquireManualDispatchLock(lockKey);
    if (!lockAcquired) {
      return NextResponse.json(
        {
          success: false,
          duplicatePrevented: true,
          error: "A dispatch for this target is already in progress. Please wait a moment before trying again.",
        },
        { status: 409 }
      );
    }

    let dispatch;
    try {
      dispatch = await executeReportBatchDispatch({
        recipients: targetRecipients,
        periodType: effectivePeriodType,
        periodLabel,
        channels: activeChannels,
        senderName: auth.user?.name || "Bajaj Automated Dispatch System",
        isCron: false,
        templateName,
      });
    } finally {
      await releaseManualDispatchLock(lockKey);
    }

    await recordAuditLog({
      actor: auth.user._id,
      actorEmail: auth.user.email,
      actorName: auth.user.name,
      actorRole: auth.user.role?.code,
      action: `${effectivePeriodType}_REPORT_DISPATCH`,
      targetId: recipientId || "BATCH_ALL",
      module: "ReportDispatch",
      details: {
        periodType: effectivePeriodType,
        periodLabel,
        channels: activeChannels,
        whatsappSent: dispatch.whatsappSent,
        emailSent: dispatch.emailSent,
        dispatchedCount: dispatch.dispatchedCount,
        failedCount: dispatch.failedCount,
      },
      req,
    });

    return apiSuccess({
      success: true,
      message: `${effectivePeriodType === "MONTHLY" ? "Monthly" : "Daily"} dispatch complete: ${dispatch.emailSent} Outlook email(s), ${dispatch.whatsappSent} WhatsApp sent.`,
      periodType: effectivePeriodType,
      reportDate: periodLabel,
      channels: activeChannels,
      dispatchedCount: dispatch.dispatchedCount,
      failedCount: dispatch.failedCount,
      whatsappSent: dispatch.whatsappSent,
      whatsappFailed: dispatch.whatsappFailed,
      emailSent: dispatch.emailSent,
      emailFailed: dispatch.emailFailed,
      summary: dispatch.summaryData,
      results: dispatch.results,
    }, ctx);
  } catch (error) {
    return handleApiException(error, ctx, "Unable to dispatch reports right now.");
  }
}
