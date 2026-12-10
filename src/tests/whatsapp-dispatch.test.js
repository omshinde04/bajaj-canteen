import { describe, it, expect, vi, afterEach } from "vitest";
import {
  cleanPhoneNumber,
  formatDailyReportParameters,
  formatDefectAlertParameters,
  sendWhatsAppTemplate,
  sendWhatsAppDocument,
  sendWhatsAppReportMessage,
  uploadWhatsAppMedia,
} from "@/lib/whatsapp";
import { generateExcelBuffer, generateExcelWorkbookBuffer } from "@/lib/report-generator";

describe("Meta WhatsApp Cloud API Service & Formatting", () => {
  it("cleans phone numbers into E.164 format without + sign", () => {
    expect(cleanPhoneNumber("+91 98220 12345")).toBe("919822012345");
    expect(cleanPhoneNumber("9822012345")).toBe("919822012345");
    expect(cleanPhoneNumber("09822012345")).toBe("919822012345");
    expect(cleanPhoneNumber("919822012345")).toBe("919822012345");
    expect(cleanPhoneNumber("+91-982-201-2345")).toBe("919822012345");
  });

  it("formats daily report template parameters sequentially", () => {
    const summary = {
      fillupPercentage: 95,
      totalDeliveredLiters: 120,
      totalConsumedLiters: 110,
      totalWasteLiters: 10,
      teaWastageRate: 8,
      totalConsumedPlates: 550,
      totalBalancePlates: 25,
      totalOvertimeCount: 30,
    };

    const params = formatDailyReportParameters(summary, "Ramesh Kulkarni", "2026-11-30");
    expect(params).toHaveLength(9);
    expect(params[0]).toBe("Ramesh Kulkarni");
    expect(params[1]).toBe("2026-11-30");
    expect(params[2]).toBe("95%");
    expect(params[3]).toBe("120L");
    expect(params[4]).toBe("110L");
    expect(params[5]).toBe("10L (8%)");
    expect(params[6]).toBe(550);
    expect(params[7]).toBe(25);
    expect(params[8]).toBe("30 Workers");
  });

  it("formats critical defect push alert parameters", () => {
    const defectParams = formatDefectAlertParameters({
      recipientName: "Kavita Joshi",
      checksheetCode: "CS-JH-01",
      checksheetTitle: "Four Burner LPG Range",
      parameterName: "Gas Valve Safety Guard",
      defectObservation: "Gas valve pressure seal broken",
      loggedBy: "Suresh Gaikwad",
      timeStr: "11:30 AM",
    });

    expect(defectParams).toHaveLength(6);
    expect(defectParams[0]).toBe("Kavita Joshi");
    expect(defectParams[1]).toBe("CS-JH-01 - Four Burner LPG Range");
    expect(defectParams[2]).toBe("Gas Valve Safety Guard");
    expect(defectParams[3]).toBe("Gas valve pressure seal broken");
    expect(defectParams[4]).toBe("Suresh Gaikwad");
    expect(defectParams[5]).toBe("11:30 AM");
  });

  it("safely generates standard Meta Cloud API payload in simulation/sandbox mode", async () => {
    const result = await sendWhatsAppTemplate({
      to: "+91 98220 12345",
      templateName: "canteen_daily_report_v1",
      languageCode: "en",
      bodyParameters: ["Supervisor", "2026-11-30", "100%"],
    });

    expect(result.success).toBe(true);
    expect(result.recipientPhone).toBe("919822012345");
    expect(result.payload.messaging_product).toBe("whatsapp");
    expect(result.payload.type).toBe("template");
    expect(result.payload.template.name).toBe("canteen_daily_report_v1");
    expect(result.payload.template.components[0].parameters).toHaveLength(3);
  });

  it("generates Excel / CSV report buffer with UTF-8 BOM and structured sections", () => {
    const mockReportData = {
      date: "2026-11-30",
      summary: {
        totalChecksheets: 55,
        filledChecksheets: 52,
        pendingChecksheets: 3,
        fillupPercentage: 95,
        totalDefectsCount: 1,
        totalDeliveredLiters: 120,
        totalReturnedLiters: 8,
        totalConsumedLiters: 112,
        totalWasteLiters: 8,
        teaWastageRate: 7,
        totalPreparedPlates: 600,
        totalConsumedPlates: 575,
        totalBalancePlates: 25,
        plateConsumptionRate: 96,
        totalTwoHourOT: 15,
        totalThreeHourOT: 10,
        totalOvertimeCount: 25,
        totalStockOpening: 500,
        totalStockAdded: 200,
        totalStockConsumed: 150,
        totalStockClosing: 550,
      },
      teaLogs: [
        { departmentName: "Machine Shop", shift: "Shift A", deliveredLiters: 40, returnedLiters: 2, consumedLiters: 38, wasteLiters: 2, deliveryPhoto: "https://res.cloudinary.com/demo/image/upload/v1/tea_delivery.jpg" },
      ],
      counterLogs: [
        { counterName: "Main Line Counter", shift: "SHIFT_1", mealType: "LUNCH", status: "CLOSED", totalPlates: 300, consumedPlates: 290, balancePlates: 10, openingPhoto: "https://res.cloudinary.com/demo/image/upload/v1/counter_open.jpg", closingPhoto: "https://res.cloudinary.com/demo/image/upload/v1/counter_close.jpg" },
      ],
      overtimeLogs: [
        { departmentName: "Paint Shop Bay", date: "2026-11-30", shift: "General", twoHourCount: 10, threeHourCount: 5, totalCount: 15, submittedByName: "Ramesh Kulkarni" },
      ],
      stockAuditLogs: [
        { productId: "parle-g", productName: "Parle-G", date: "2026-11-30", openingStock: 500, newAddedStock: 200, shift1Consumption: 90, shift2Consumption: 60, totalConsumption: 150, closingStock: 550, loggedBy: "Operator 1" },
      ],
    };

    const buffer = generateExcelBuffer(mockReportData);
    expect(Buffer.isBuffer(buffer)).toBe(true);
    const content = buffer.toString("utf-8");

    // Check UTF-8 BOM
    expect(content.charCodeAt(0)).toBe(0xFEFF);
    // Check Header and Sections
    expect(content).toContain("BAJAJ AUTO LIMITED - BAJAJ PLANT II");
    expect(content).toContain("1. EXECUTIVE AUDIT & TELEMETRY SUMMARY");
    expect(content).toContain("2. SHOP FLOOR TEA DISTRIBUTION & WASTAGE LOG");
    expect(content).toContain("3. CANTEEN MEAL COUNTER READINESS");
    expect(content).toContain("4. FACTORY OVERTIME (OT) PARTICIPANT HEADCOUNT DOSSIER");
    expect(content).toContain("5. CHECKSHEET QUALITY DEFECT REGISTER & CORRECTIVE ACTION");
    expect(content).toContain("5B. BISCUIT & PANTRY STOCK AUDIT LEDGER");
    expect(content).toContain("5C. OPERATOR PHOTO EVIDENCE & TIMESTAMPS");
    expect(content).toContain("OFFICIAL 3-TIER GOVERNANCE SIGN-OFF");
    // Check Values
    expect(content).toContain("Machine Shop");
    expect(content).toContain("Main Line Counter");
    expect(content).toContain("Paint Shop Bay");
    expect(content).toContain("Parle-G");
    expect(content).toContain("https://res.cloudinary.com/demo/image/upload/v1/tea_delivery.jpg");
    expect(content).toContain("https://res.cloudinary.com/demo/image/upload/v1/counter_open.jpg");
  });

  it("generates genuine binary Excel (.xlsx) workbook with multi-tab structure", async () => {
    const mockReportData = {
      date: "2026-11-30",
      summary: {
        totalChecksheets: 55,
        filledChecksheets: 52,
        pendingChecksheets: 3,
        fillupPercentage: 95,
        totalDefectsCount: 1,
        totalDeliveredLiters: 120,
        totalReturnedLiters: 8,
        totalConsumedLiters: 112,
        totalWasteLiters: 8,
        teaWastageRate: 7,
        totalPreparedPlates: 600,
        totalConsumedPlates: 575,
        totalBalancePlates: 25,
        plateConsumptionRate: 96,
        totalTwoHourOT: 15,
        totalThreeHourOT: 10,
        totalOvertimeCount: 25,
      },
      teaLogs: [
        { departmentName: "Machine Shop", shift: "Shift A", deliveredLiters: 40, returnedLiters: 2, consumedLiters: 38, wasteLiters: 2 },
      ],
      counterLogs: [
        { counterName: "Main Line Counter", shift: "Shift A", status: "Ready", totalPlates: 300, consumedPlates: 290, balancePlates: 10 },
      ],
      overtimeLogs: [
        { departmentName: "Paint Shop Bay", date: "2026-11-30", shift: "General", twoHourCount: 10, threeHourCount: 5, totalCount: 15, submittedByName: "Ramesh Kulkarni" },
      ],
    };

    const xlsxBuffer = await generateExcelWorkbookBuffer(mockReportData);
    expect(Buffer.isBuffer(xlsxBuffer)).toBe(true);
    expect(xlsxBuffer.length).toBeGreaterThan(1000);

    // Verify PK zip header signature for .xlsx OpenXML format
    expect(xlsxBuffer[0]).toBe(0x50); // 'P'
    expect(xlsxBuffer[1]).toBe(0x4b); // 'K'
  });

  afterEach(() => {
    delete process.env.WHATSAPP_ACCESS_TOKEN;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
    delete process.env.WHATSAPP_USE_TEMPLATE;
    vi.restoreAllMocks();
  });

  it("safely generates WhatsApp Document payload for PDF and Excel files", async () => {
    const docResult = await sendWhatsAppDocument({
      to: "+91 93735 45169",
      documentUrl: "https://example.com/reports/audit.pdf",
      filename: "Bajaj_Canteen_Audit_2026-11-30.pdf",
      caption: "Official Bajaj Canteen Audit PDF",
    });

    expect(docResult.success).toBe(true);
    expect(docResult.filename).toBe("Bajaj_Canteen_Audit_2026-11-30.pdf");
  });

  it("defaults sendWhatsAppReportMessage to approved Meta template delivery (bypasses 24h window silent drop)", async () => {
    process.env.WHATSAPP_ACCESS_TOKEN = "test_token";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "1502459286277896";
    delete process.env.WHATSAPP_USE_TEMPLATE;

    const sentPayloads = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
      sentPayloads.push(JSON.parse(init.body));
      return new Response(
        JSON.stringify({
          messaging_product: "whatsapp",
          contacts: [{ wa_id: "917620096199" }],
          messages: [{ id: "wamid.mock123" }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    });

    const res = await sendWhatsAppReportMessage({
      to: "+91 7620096199",
      recipientName: "Om Shinde",
      dateStr: "2026-12-10",
      templateName: "canteen_daily_report_v1",
      includePdf: false,
      includeExcel: false,
      reportData: {
        periodType: "DAILY",
        summary: {
          fillupPercentage: 100,
          totalDeliveredLiters: 130,
          totalWasteLiters: 8,
          teaWastageRate: 6,
          totalConsumedPlates: 540,
          totalOvertimeCount: 18,
        },
      },
    });

    expect(res.success).toBe(true);
    expect(sentPayloads).toHaveLength(1);
    expect(sentPayloads[0].type).toBe("template");
    expect(sentPayloads[0].template.name).toBe("canteen_daily_report_v1");
    expect(sentPayloads[0].template.components[0].parameters.map((p) => p.text)).toEqual([
      "Om Shinde",
      "2026-12-10",
      "100%",
      "130",
      "8",
      "540",
      "18",
    ]);
  });
});
