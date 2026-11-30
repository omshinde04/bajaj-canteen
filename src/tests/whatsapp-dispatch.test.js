import { describe, it, expect } from "vitest";
import {
  cleanPhoneNumber,
  formatDailyReportParameters,
  formatDefectAlertParameters,
  sendWhatsAppTemplate,
} from "@/lib/whatsapp";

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
});
