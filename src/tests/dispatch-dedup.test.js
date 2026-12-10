import { describe, it, expect, vi, beforeEach } from "vitest";
import { isCronDueNow, isMonthlyCronDueNow } from "@/lib/cron-scheduler";
import { resolveOvertimeEmailRecipients } from "@/lib/overtime-dispatch";

const mockSendEmail = vi.fn();
const mockSendWhatsApp = vi.fn();
const mockNotificationCreate = vi.fn();
const mockRecipientUpdate = vi.fn();
const mockGetAuditData = vi.fn();
const mockPdfBuf = vi.fn();
const mockExcelBuf = vi.fn();

vi.mock("@/lib/mailer", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    sendOperationsReportEmail: (...args) => mockSendEmail(...args),
  };
});

vi.mock("@/lib/whatsapp", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    sendWhatsAppReportMessage: (...args) => mockSendWhatsApp(...args),
  };
});

vi.mock("@/models/Notification", () => ({
  default: {
    create: (...args) => mockNotificationCreate(...args),
  },
}));

vi.mock("@/models/ReportRecipient", () => ({
  default: {
    findByIdAndUpdate: (...args) => mockRecipientUpdate(...args),
  },
}));

vi.mock("@/lib/report-generator", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getOperationalAuditData: (...args) => mockGetAuditData(...args),
    generatePdfBuffer: (...args) => mockPdfBuf(...args),
    generateExcelWorkbookBuffer: (...args) => mockExcelBuf(...args),
  };
});

import { executeReportBatchDispatch } from "@/lib/dispatch-service";

describe("Dispatch Deduplication & Concurrency Guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetAuditData.mockResolvedValue({
      summary: {
        fillupPercentage: 100,
        totalDeliveredLiters: 40,
        totalConsumedPlates: 200,
        totalStockConsumed: 10,
        totalOvertimeCount: 5,
      },
    });
    mockPdfBuf.mockResolvedValue(Buffer.from("pdf"));
    mockExcelBuf.mockResolvedValue(Buffer.from("xlsx"));
    mockSendEmail.mockResolvedValue({ success: true, messageId: "email_1" });
    mockSendWhatsApp.mockResolvedValue({ success: true, messageId: "wa_1", attachments: [] });
    mockNotificationCreate.mockResolvedValue({ _id: "notif_1" });
    mockRecipientUpdate.mockResolvedValue({});
  });

  it("blocks concurrent daily and monthly cron execution while status is RUNNING", () => {
    const mondayEvening = new Date("2026-11-30T18:05:00+05:30");
    const runningDaily = {
      isEnabled: true,
      dispatchTime: "18:00",
      activeDays: ["MON"],
      lastRunDate: "2026-11-30",
      lastRunStatus: "RUNNING",
      lastRunAt: new Date(mondayEvening.getTime() - 15 * 1000),
    };
    expect(isCronDueNow(runningDaily, mondayEvening).isDue).toBe(false);

    const firstOfMonth = new Date("2026-12-01T09:05:00+05:30");
    const runningMonthly = {
      monthlyEnabled: true,
      monthlyDayOfMonth: 1,
      monthlyDispatchTime: "09:00",
      lastMonthlyRunMonth: "2026-11",
      lastMonthlyRunStatus: "RUNNING",
      lastMonthlyRunAt: new Date(firstOfMonth.getTime() - 15 * 1000),
    };
    expect(isMonthlyCronDueNow(runningMonthly, firstOfMonth).isDue).toBe(false);
  });

  it("deduplicates duplicate WhatsApp numbers and Emails within the same batch", async () => {
    const recipients = [
      {
        _id: "rec_1",
        name: "Om Shinde (Super Admin)",
        email: "oms151567@gmail.com",
        whatsapp: "+91 76200 96199",
        sendEmail: false,
        sendWhatsapp: true,
        includePdf: true,
        includeExcel: true,
      },
      {
        _id: "rec_2",
        name: "om vilas shinde",
        email: "omshinde0484@gmail.com",
        whatsapp: "+91 9373545169",
        sendEmail: true,
        sendWhatsapp: true,
        includePdf: true,
        includeExcel: true,
      },
      {
        _id: "rec_3",
        name: "Bhartesh Savale",
        email: "savalebhartesh2112@outlook.com",
        whatsapp: "+91 7620096199", // Same number as rec_1 in another format
        sendEmail: true,
        sendWhatsapp: true,
        includePdf: true,
        includeExcel: true,
      },
      {
        _id: "rec_4",
        name: "Bhartesh Duplicate Email",
        email: "SAVALEBHARTESH2112@OUTLOOK.COM", // Same email as rec_3
        whatsapp: "",
        sendEmail: true,
        sendWhatsapp: false,
        includePdf: true,
        includeExcel: true,
      },
    ];

    const res = await executeReportBatchDispatch({
      recipients,
      periodType: "DAILY",
      periodLabel: "2026-12-10",
      channels: ["WHATSAPP", "EMAIL"],
    });

    // Only 2 unique WhatsApp numbers (7620096199 and 9373545169) and 2 unique emails
    expect(mockSendWhatsApp).toHaveBeenCalledTimes(2);
    expect(mockSendEmail).toHaveBeenCalledTimes(2);
    expect(res.whatsappSent).toBe(2);
    expect(res.emailSent).toBe(2);
    expect(res.failedCount).toBe(0);
    expect(res.results.filter((r) => r.status === "SKIPPED_DUPLICATE")).toHaveLength(2);
  });

  it("deduplicates overtime BAL & Contract recipients by normalized email", () => {
    const { balTargets, contractTargets } = resolveOvertimeEmailRecipients([
      {
        _id: "r1",
        name: "Bhartesh 1",
        email: "savale@bajaj.com",
        departmentName: "Canteen",
        isActive: true,
        sendEmail: true,
      },
      {
        _id: "r2",
        name: "Bhartesh 2",
        email: "SAVALE@BAJAJ.COM ",
        departmentName: "Canteen & Transport",
        isActive: true,
        sendEmail: true,
      },
    ]);

    expect(balTargets).toHaveLength(1);
    expect(contractTargets).toHaveLength(1);
  });
});
