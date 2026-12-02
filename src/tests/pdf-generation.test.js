import { describe, it, expect, afterEach } from "vitest";
import {
  generatePdfKitReportBuffer,
  generatePdfBuffer,
} from "@/lib/report-generator";

describe("Serverless & Local Official Audit PDF Generation", () => {
  const origChromePath = process.env.CHROME_PATH;

  afterEach(() => {
    if (origChromePath === undefined) {
      delete process.env.CHROME_PATH;
    } else {
      process.env.CHROME_PATH = origChromePath;
    }
  });

  const sampleReportData = {
    date: "2026-12-02",
    summary: {
      fillupPercentage: 85,
      filledChecksheets: 46,
      totalChecksheets: 54,
      totalDefectsCount: 1,
      totalDeliveredLiters: 120,
      totalConsumedLiters: 114,
      totalWasteLiters: 6,
      teaWastageRate: 5,
      totalConsumedPlates: 420,
      totalBalancePlates: 30,
      totalOvertimeCount: 18,
      totalStockConsumed: 250,
      totalStockClosing: 1250,
    },
    submissions: [{ _id: "s1" }],
    defectRecords: [
      {
        checksheetCode: "CS-JH-01",
        checksheetTitle: "Deep Fryer TPM Check",
        departmentName: "Main Kitchen",
        shiftName: "Shift 1",
        operatorName: "Suresh Gaikwad",
        complianceScore: 75,
        failedItems: [
          {
            label: "Cooking Oil TPM",
            value: "27%",
            remarks: "Oil change initiated",
          },
        ],
      },
    ],
    teaLogs: [
      {
        departmentName: "Engine Assembly",
        shift: "Shift 1",
        deliveredLiters: 40,
        returnedLiters: 2,
        consumedLiters: 38,
        wasteLiters: 2,
      },
    ],
    counterLogs: [
      {
        counterName: "Shift 1 Lunch",
        shift: "SHIFT_1",
        status: "CLOSED",
        totalPlates: 450,
        consumedPlates: 420,
        balancePlates: 30,
      },
    ],
    overtimeLogs: [
      {
        departmentName: "Engine Assembly",
        shift: "GENERAL",
        twoHourCount: 10,
        threeHourCount: 8,
        totalCount: 18,
      },
    ],
    stockProductSummary: [
      {
        productName: "Parle-G",
        date: "2026-12-02",
        openingStock: 1000,
        newAddedStock: 500,
        shift1Consumption: 150,
        shift2Consumption: 100,
        totalConsumption: 250,
        closingStock: 1250,
      },
    ],
    photoEvidence: [
      {
        module: "Counters",
        stage: "Opening",
        reference: "Shift 1 Lunch",
        caption: "450 plates ready",
        url: "https://res.cloudinary.com/demo/image/upload/sample.jpg",
      },
    ],
  };

  it("generates a full multi-section PDFKit buffer (never blank)", async () => {
    const buf = await generatePdfKitReportBuffer(
      sampleReportData,
      sampleReportData.photoEvidence
    );

    expect(Buffer.isBuffer(buf)).toBe(true);
    expect(buf.slice(0, 5).toString("utf8")).toBe("%PDF-");
    expect(buf.length).toBeGreaterThan(2500);
  });

  it("falls back automatically to full PDFKit report if Chrome executable is unavailable", async () => {
    process.env.CHROME_PATH = "/nonexistent/path/to/chrome";
    const buf = await generatePdfBuffer(sampleReportData);

    expect(Buffer.isBuffer(buf)).toBe(true);
    expect(buf.slice(0, 5).toString("utf8")).toBe("%PDF-");
    expect(buf.length).toBeGreaterThan(2500);
  });
});
