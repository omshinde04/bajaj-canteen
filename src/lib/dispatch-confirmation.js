/**
 * Pure helper functions for building structured, human-readable confirmation
 * summaries before any manual Outlook Email or WhatsApp report dispatch runs.
 */

const CHANNEL_MODE_MAP = {
  BOTH: ["EMAIL", "WHATSAPP"],
  EMAIL: ["EMAIL"],
  WHATSAPP: ["WHATSAPP"],
};

function hasContact(value) {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * Evaluates which channels, contact endpoints, attachments, and warnings apply
 * for a single recipient given the toolbar channel mode.
 */
export function resolveSingleRecipientDeliveryPlan(recipient, channelMode = "BOTH") {
  const requestedChannels = CHANNEL_MODE_MAP[channelMode] || ["EMAIL", "WHATSAPP"];
  const wantsEmail = requestedChannels.includes("EMAIL");
  const wantsWhatsapp = requestedChannels.includes("WHATSAPP");

  const emailEnabled = recipient?.sendEmail !== false;
  const whatsappEnabled = recipient?.sendWhatsapp !== false;
  const hasEmail = hasContact(recipient?.email);
  const hasWhatsapp = hasContact(recipient?.whatsapp);

  const emailWillSend = wantsEmail && emailEnabled && hasEmail;
  const whatsappWillSend = wantsWhatsapp && whatsappEnabled && hasWhatsapp;

  const warnings = [];
  if (wantsEmail) {
    if (!emailEnabled) {
      warnings.push("Outlook Email is paused for this recipient.");
    } else if (!hasEmail) {
      warnings.push("No Outlook email address is configured.");
    }
  }
  if (wantsWhatsapp) {
    if (!whatsappEnabled) {
      warnings.push("WhatsApp is paused for this recipient.");
    } else if (!hasWhatsapp) {
      warnings.push("No WhatsApp number is configured.");
    }
  }

  const deliveries = [];
  if (emailWillSend) {
    deliveries.push({
      channel: "EMAIL",
      label: "Outlook Email",
      target: recipient.email.trim(),
    });
  }
  if (whatsappWillSend) {
    deliveries.push({
      channel: "WHATSAPP",
      label: "WhatsApp",
      target: recipient.whatsapp.trim(),
    });
  }

  const attachments = [];
  if (recipient?.includePdf !== false) attachments.push("PDF Report");
  if (recipient?.includeExcel !== false) attachments.push("Excel (.xlsx)");

  return {
    deliveries,
    attachments,
    warnings,
    emailWillSend,
    whatsappWillSend,
    hasEligibleDelivery: emailWillSend || whatsappWillSend,
  };
}

/**
 * Builds the confirmation dialog payload for all manual dispatch and delete actions
 * on the Report Dispatch console so admins can review recipients, channels, and period
 * before messages are dispatched.
 */
export function buildDispatchConfirmationPlan(action) {
  if (!action || !action.type) return null;

  if (action.type === "SINGLE_SEND") {
    const {
      recipient,
      channelMode = "BOTH",
      periodType = "DAILY",
      selectedMonth = "",
    } = action;
    const isMonthly = periodType === "MONTHLY";
    const periodLabel = isMonthly
      ? `Monthly Audit Report (${selectedMonth || "Current Month"})`
      : "Daily Operational Audit Report";

    const plan = resolveSingleRecipientDeliveryPlan(recipient, channelMode);

    return {
      type: "SINGLE_SEND",
      variant: "primary",
      title: "Confirm Report Dispatch",
      question: `Do you want to send the ${periodLabel} to ${recipient?.name || "this recipient"}?`,
      subtitle:
        "Once confirmed, the report will be generated and dispatched immediately through the active channel(s) below.",
      periodLabel,
      recipientSummary: recipient?.departmentName
        ? `${recipient.name} (${recipient.departmentName})`
        : recipient?.name || "Recipient",
      deliveries: plan.deliveries,
      attachments: plan.attachments,
      warnings: plan.warnings,
      canConfirm: plan.hasEligibleDelivery,
      confirmLabel: isMonthly ? "Yes, Send Monthly" : "Yes, Send Now",
      loadingLabel: "Sending Report...",
    };
  }

  if (action.type === "BATCH_SEND") {
    const {
      recipients = [],
      channelMode = "BOTH",
      periodType = "DAILY",
      selectedMonth = "",
    } = action;
    const isMonthly = periodType === "MONTHLY";
    const periodLabel = isMonthly
      ? `Monthly Audit Report (${selectedMonth || "Current Month"})`
      : "Daily Operational Audit Report";

    const subscribed = recipients.filter(
      (r) =>
        r.isActive !== false &&
        (isMonthly ? r.sendMonthlyReport !== false : r.sendDailyReport !== false)
    );

    let emailCount = 0;
    let whatsappCount = 0;
    subscribed.forEach((r) => {
      const plan = resolveSingleRecipientDeliveryPlan(r, channelMode);
      if (plan.emailWillSend) emailCount += 1;
      if (plan.whatsappWillSend) whatsappCount += 1;
    });

    const deliveries = [];
    if (emailCount > 0) {
      deliveries.push({
        channel: "EMAIL",
        label: "Outlook Email",
        target: `${emailCount} recipient${emailCount === 1 ? "" : "s"}`,
      });
    }
    if (whatsappCount > 0) {
      deliveries.push({
        channel: "WHATSAPP",
        label: "WhatsApp",
        target: `${whatsappCount} recipient${whatsappCount === 1 ? "" : "s"}`,
      });
    }

    const warnings = [];
    if (subscribed.length === 0) {
      warnings.push(
        `No active recipients are subscribed to ${isMonthly ? "Monthly" : "Daily"} reports.`
      );
    } else if (deliveries.length === 0) {
      warnings.push(
        "None of the matching recipients have an active contact for the selected channel filter."
      );
    }

    return {
      type: "BATCH_SEND",
      variant: "success",
      title: "Confirm Batch Report Dispatch",
      question: `Do you want to continue and dispatch the ${periodLabel} to ${subscribed.length} active recipient${subscribed.length === 1 ? "" : "s"}?`,
      subtitle:
        "This will immediately generate the latest audit summary and send messages to all matching Outlook Email and WhatsApp targets.",
      periodLabel,
      recipientSummary: `${subscribed.length} active ${isMonthly ? "monthly" : "daily"} subscriber${subscribed.length === 1 ? "" : "s"}`,
      deliveries,
      attachments: ["Recipient PDF / Excel preferences"],
      warnings,
      canConfirm: subscribed.length > 0 && deliveries.length > 0,
      confirmLabel: "Continue & Send All",
      loadingLabel: "Dispatching Batch...",
    };
  }

  if (action.type === "CRON_DAILY" || action.type === "CRON_MONTHLY") {
    const isMonthly = action.type === "CRON_MONTHLY";
    const {
      recipients = [],
      cronSettings = {},
      selectedMonth = "",
      hasUnsavedChanges = false,
    } = action;
    const emailCronOn = cronSettings?.enableEmailCron !== false;
    const waCronOn = cronSettings?.enableWhatsappCron !== false;

    const subscribed = recipients.filter(
      (r) =>
        r.isActive !== false &&
        (isMonthly ? r.sendMonthlyReport !== false : r.sendDailyReport !== false)
    );

    const modeForCron =
      emailCronOn && waCronOn ? "BOTH" : emailCronOn ? "EMAIL" : waCronOn ? "WHATSAPP" : "NONE";

    let emailCount = 0;
    let whatsappCount = 0;
    if (modeForCron !== "NONE") {
      subscribed.forEach((r) => {
        const plan = resolveSingleRecipientDeliveryPlan(r, modeForCron);
        if (plan.emailWillSend) emailCount += 1;
        if (plan.whatsappWillSend) whatsappCount += 1;
      });
    }

    const deliveries = [];
    if (emailCronOn) {
      deliveries.push({
        channel: "EMAIL",
        label: "Outlook Email",
        target: `${emailCount} recipient${emailCount === 1 ? "" : "s"}`,
      });
    }
    if (waCronOn) {
      deliveries.push({
        channel: "WHATSAPP",
        label: "WhatsApp",
        target: `${whatsappCount} recipient${whatsappCount === 1 ? "" : "s"}`,
      });
    }

    const attachments = [];
    if (cronSettings?.autoAttachPdf !== false) attachments.push("PDF Report");
    if (cronSettings?.autoAttachExcel !== false) attachments.push("Excel (.xlsx)");

    const warnings = [];
    if (hasUnsavedChanges) {
      warnings.push(
        "You have unsaved schedule changes. This manual run uses your last saved settings until you click Save Schedule."
      );
    }
    if (!emailCronOn && !waCronOn) {
      warnings.push("Both Outlook Email and WhatsApp cron channels are currently turned off.");
    } else if (subscribed.length === 0) {
      warnings.push(
        `No active recipients are subscribed to ${isMonthly ? "Monthly" : "Daily"} cron dispatches.`
      );
    } else if (emailCount === 0 && whatsappCount === 0) {
      warnings.push(
        "No active subscribers have a valid Outlook email or WhatsApp contact for the enabled cron channels."
      );
    }

    const periodLabel = isMonthly
      ? `Monthly Consolidated Audit (${selectedMonth || "Selected Month"})`
      : "Daily EOD Audit (Today IST)";

    return {
      type: action.type,
      variant: "primary",
      title: isMonthly ? "Confirm Monthly Cron Batch" : "Confirm Manual Daily Cron Run",
      question: isMonthly
        ? `Do you want to continue and trigger the Monthly consolidated audit batch (${selectedMonth}) right now?`
        : "Do you want to continue and trigger the Daily EOD audit batch right now?",
      subtitle:
        "All configured automated cron channels will execute immediately and record an entry in Execution History.",
      periodLabel,
      recipientSummary: `${subscribed.length} active ${isMonthly ? "monthly" : "daily"} subscriber${subscribed.length === 1 ? "" : "s"}`,
      deliveries,
      attachments: attachments.length > 0 ? attachments : ["Summary Text Only"],
      warnings,
      canConfirm: (emailCronOn || waCronOn) && subscribed.length > 0 && (emailCount > 0 || whatsappCount > 0),
      confirmLabel: isMonthly ? "Continue & Run Monthly" : "Continue & Run Daily",
      loadingLabel: isMonthly ? "Running Monthly Cron..." : "Running Daily Cron...",
    };
  }

  if (action.type === "DELETE_RECIPIENT") {
    const { recipient } = action;
    return {
      type: "DELETE_RECIPIENT",
      variant: "destructive",
      title: "Remove Report Recipient",
      question: `Are you sure you want to remove ${recipient?.name || "this recipient"} from report distribution?`,
      subtitle:
        "They will immediately stop receiving scheduled and manual Outlook Email and WhatsApp audit reports.",
      periodLabel: null,
      recipientSummary: recipient?.email || recipient?.whatsapp || recipient?.name || "",
      deliveries: [],
      attachments: [],
      warnings: [],
      canConfirm: true,
      confirmLabel: "Remove Recipient",
      loadingLabel: "Removing...",
    };
  }

  return null;
}
