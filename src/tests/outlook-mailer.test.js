import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { sendAdminOtpEmail, sendOperationsReportEmail } from "@/lib/mailer";

describe("Outlook / Brevo SMTP Mailer Service", () => {
  const originalUser = process.env.SMTP_USER;
  const originalPass = process.env.SMTP_PASS;

  beforeEach(() => {
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
  });

  afterEach(() => {
    if (originalUser !== undefined) process.env.SMTP_USER = originalUser;
    if (originalPass !== undefined) process.env.SMTP_PASS = originalPass;
  });

  it("rejects malformed recipient email addresses", async () => {
    const res = await sendAdminOtpEmail({
      to: "not-a-valid-email",
      name: "Admin User",
      otp: "123456",
    });
    expect(res.success).toBe(false);
    expect(res.error).toContain("Invalid recipient");
  });

  it("generates Admin OTP email safely in simulation mode when SMTP credentials are omitted", async () => {
    const res = await sendAdminOtpEmail({
      to: "admin@bajajauto.co.in",
      name: "Plant Admin",
      otp: "654321",
      purpose: "FORGOT_PASSWORD",
    });
    expect(res.success).toBe(true);
    expect(res.simulated).toBe(true);
    expect(res.messageId).toContain("sim_email_");
  });

  it("builds Daily and Monthly audit emails with PDF & Excel attachment metadata", async () => {
    const fakeReportData = {
      summary: {
        fillupPercentage: 92,
        filledChecksheets: 50,
        totalChecksheets: 54,
        totalDefectsCount: 1,
        totalDeliveredLiters: 145,
        totalConsumedLiters: 138,
        totalWasteLiters: 7,
        teaWastageRate: 5,
        totalConsumedPlates: 420,
        totalPreparedPlates: 450,
        totalBalancePlates: 30,
        totalOvertimeCount: 48,
        totalTwoHourOT: 30,
        totalThreeHourOT: 18,
        totalStockOpening: 1000,
        totalStockAdded: 500,
        totalStockConsumed: 320,
        totalStockClosing: 1180,
      },
      stockProductSummary: [
        {
          productId: "parle-g",
          productName: "Parle-G",
          openingStock: 1000,
          newAddedStock: 500,
          totalConsumption: 320,
          closingStock: 1180,
        },
      ],
      photoEvidence: [
        {
          module: "Tea Logistics",
          reference: "Engine Assembly (Shift A)",
          stage: "Kettle Delivery",
          caption: "40L Dispatched • MORNING",
          capturedBy: "Tea Operator",
          capturedAt: "01 Dec, 08:30 AM",
          url: "https://res.cloudinary.com/demo/image/upload/v1/tea_delivery.jpg",
          thumbUrl: "https://res.cloudinary.com/demo/image/upload/w_360,h_240,c_fill,q_auto,f_auto/v1/tea_delivery.jpg",
        },
      ],
    };

    const res = await sendOperationsReportEmail({
      to: "ops.head@outlook.com",
      recipientName: "Operations Head",
      periodLabel: "2026-11",
      periodType: "MONTHLY",
      reportData: fakeReportData,
      pdfBuffer: Buffer.from("pdf-bytes"),
      excelBuffer: Buffer.from("xlsx-bytes"),
      includePdf: true,
      includeExcel: true,
    });

    expect(res.success).toBe(true);
    expect(res.simulated).toBe(true);
    expect(res.attachments).toHaveLength(2);
    expect(res.attachments[0].filename).toBe("Bajaj_Plant_II_Monthly_Audit_2026-11.pdf");
    expect(res.attachments[1].filename).toBe("Bajaj_Plant_II_Monthly_Ledger_2026-11.xlsx");
  });
});
