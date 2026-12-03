import { describe, it, expect } from "vitest";
import {
  resolveSingleRecipientDeliveryPlan,
  buildDispatchConfirmationPlan,
} from "../lib/dispatch-confirmation";

const fullRecipient = {
  _id: "r1",
  name: "Ramesh Kulkarni",
  departmentName: "Central Canteen",
  email: "ramesh@bajaj.com",
  whatsapp: "+91 9876543210",
  sendEmail: true,
  sendWhatsapp: true,
  includePdf: true,
  includeExcel: true,
  isActive: true,
  sendDailyReport: true,
  sendMonthlyReport: true,
};

describe("Dispatch Confirmation Logic", () => {
  it("resolves single recipient delivery plan for Both, Email-only, and WhatsApp-only", () => {
    const both = resolveSingleRecipientDeliveryPlan(fullRecipient, "BOTH");
    expect(both.hasEligibleDelivery).toBe(true);
    expect(both.emailWillSend).toBe(true);
    expect(both.whatsappWillSend).toBe(true);
    expect(both.deliveries).toHaveLength(2);
    expect(both.warnings).toHaveLength(0);
    expect(both.attachments).toEqual(["PDF Report", "Excel (.xlsx)"]);

    const emailOnly = resolveSingleRecipientDeliveryPlan(fullRecipient, "EMAIL");
    expect(emailOnly.emailWillSend).toBe(true);
    expect(emailOnly.whatsappWillSend).toBe(false);
    expect(emailOnly.deliveries).toEqual([
      { channel: "EMAIL", label: "Outlook Email", target: "ramesh@bajaj.com" },
    ]);

    const waOnly = resolveSingleRecipientDeliveryPlan(fullRecipient, "WHATSAPP");
    expect(waOnly.emailWillSend).toBe(false);
    expect(waOnly.whatsappWillSend).toBe(true);
    expect(waOnly.deliveries).toEqual([
      { channel: "WHATSAPP", label: "WhatsApp", target: "+91 9876543210" },
    ]);
  });

  it("disables confirmation and warns when selected channel is disabled or missing contact", () => {
    const noWaRecipient = {
      ...fullRecipient,
      whatsapp: "",
      sendWhatsapp: false,
    };

    const waAttempt = buildDispatchConfirmationPlan({
      type: "SINGLE_SEND",
      recipient: noWaRecipient,
      channelMode: "WHATSAPP",
      periodType: "DAILY",
    });

    expect(waAttempt.canConfirm).toBe(false);
    expect(waAttempt.deliveries).toHaveLength(0);
    expect(waAttempt.warnings).toContain("WhatsApp is paused for this recipient.");

    const missingEmailPlan = buildDispatchConfirmationPlan({
      type: "SINGLE_SEND",
      recipient: { ...fullRecipient, email: "   " },
      channelMode: "EMAIL",
      periodType: "MONTHLY",
      selectedMonth: "2026-12",
    });

    expect(missingEmailPlan.canConfirm).toBe(false);
    expect(missingEmailPlan.confirmLabel).toBe("Yes, Send Monthly");
    expect(missingEmailPlan.warnings).toContain("No Outlook email address is configured.");
  });

  it("builds batch confirmation with exact active subscriber counts", () => {
    const recipients = [
      fullRecipient,
      {
        ...fullRecipient,
        _id: "r2",
        name: "Email Only Admin",
        whatsapp: "",
        sendWhatsapp: false,
        sendMonthlyReport: false,
      },
      {
        ...fullRecipient,
        _id: "r3",
        name: "Inactive User",
        isActive: false,
      },
    ];

    const dailyBatch = buildDispatchConfirmationPlan({
      type: "BATCH_SEND",
      recipients,
      channelMode: "BOTH",
      periodType: "DAILY",
    });

    expect(dailyBatch.canConfirm).toBe(true);
    expect(dailyBatch.recipientSummary).toBe("2 active daily subscribers");
    expect(dailyBatch.deliveries).toEqual([
      { channel: "EMAIL", label: "Outlook Email", target: "2 recipients" },
      { channel: "WHATSAPP", label: "WhatsApp", target: "1 recipient" },
    ]);

    const monthlyBatch = buildDispatchConfirmationPlan({
      type: "BATCH_SEND",
      recipients,
      channelMode: "BOTH",
      periodType: "MONTHLY",
      selectedMonth: "2026-12",
    });

    expect(monthlyBatch.canConfirm).toBe(true);
    expect(monthlyBatch.recipientSummary).toBe("1 active monthly subscriber");
  });

  it("includes unsaved schedule warning and disables confirm when cron channels are disabled", () => {
    const cronDaily = buildDispatchConfirmationPlan({
      type: "CRON_DAILY",
      recipients: [fullRecipient],
      cronSettings: {
        enableEmailCron: true,
        enableWhatsappCron: false,
        autoAttachPdf: true,
        autoAttachExcel: false,
      },
      hasUnsavedChanges: true,
    });

    expect(cronDaily.canConfirm).toBe(true);
    expect(cronDaily.attachments).toEqual(["PDF Report"]);
    expect(cronDaily.warnings).toHaveLength(1);
    expect(cronDaily.warnings[0]).toContain("unsaved schedule changes");

    const disabledCron = buildDispatchConfirmationPlan({
      type: "CRON_MONTHLY",
      recipients: [fullRecipient],
      cronSettings: {
        enableEmailCron: false,
        enableWhatsappCron: false,
      },
      selectedMonth: "2026-12",
    });

    expect(disabledCron.canConfirm).toBe(false);
    expect(disabledCron.warnings).toContain(
      "Both Outlook Email and WhatsApp cron channels are currently turned off."
    );
  });

  it("builds destructive confirmation plan for recipient removal", () => {
    const delPlan = buildDispatchConfirmationPlan({
      type: "DELETE_RECIPIENT",
      recipient: fullRecipient,
    });

    expect(delPlan.variant).toBe("destructive");
    expect(delPlan.canConfirm).toBe(true);
    expect(delPlan.confirmLabel).toBe("Remove Recipient");
    expect(delPlan.question).toContain("Ramesh Kulkarni");
  });
});
