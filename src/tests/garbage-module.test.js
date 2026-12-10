import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import {
  OPERATOR_MODULE_KEYS,
  resolveUserModules,
  hasModuleAccess,
  getRoleHomePath,
  isOperatorPathAllowed,
} from "@/lib/roles";
import { checkModuleAuthorization } from "@/lib/rbac";
import { middleware } from "@/middleware";
import {
  collectPhotoEvidence,
  generateExcelBuffer,
  generateExcelWorkbookBuffer,
  generatePdfKitReportBuffer,
} from "@/lib/report-generator";

function makeFakeJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(
    JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, ...payload })
  ).toString("base64url");
  return `${header}.${body}.sig`;
}

function makeReq(path, token) {
  const headers = token ? { cookie: `bajaj_token=${token}` } : {};
  return new NextRequest(`https://bajaj-canteen-nu.vercel.app${path}`, { headers });
}

describe("Garbage & Waste Module RBAC and Reporting", () => {
  it("registers garbage module in RBAC keys and enforces strict opt-in operator access", () => {
    expect(OPERATOR_MODULE_KEYS).toContain("garbage");

    const adminUser = { role: { code: "ADMIN" } };
    const defaultOp = { role: { code: "OPERATOR" } };
    const garbageOp = { role: { code: "OPERATOR" }, assignedModules: ["garbage"] };

    expect(hasModuleAccess(adminUser, "garbage")).toBe(true);
    expect(hasModuleAccess(defaultOp, "garbage")).toBe(false);
    expect(checkModuleAuthorization(defaultOp, "garbage")?.status).toBe(403);

    expect(resolveUserModules(garbageOp)).toEqual(["garbage"]);
    expect(hasModuleAccess(garbageOp, "garbage")).toBe(true);
    expect(checkModuleAuthorization(garbageOp, "garbage")).toBeNull();
    expect(getRoleHomePath(garbageOp)).toBe("/operator/garbage");
    expect(isOperatorPathAllowed(garbageOp, "/operator/garbage")).toBe(true);
    expect(isOperatorPathAllowed(garbageOp, "/operator/counters")).toBe(false);
  });

  it("allows /operator/garbage and blocks unauthorized routes in Edge middleware", () => {
    const garbageToken = makeFakeJwt({
      userId: "u_garbage",
      roleCode: "OPERATOR",
      modules: ["garbage"],
    });

    const allowedRes = middleware(makeReq("/operator/garbage", garbageToken));
    expect(allowedRes.status).toBe(200);

    const blockedRes = middleware(makeReq("/operator/overtime", garbageToken));
    expect(blockedRes.status).toBe(307);
    expect(blockedRes.headers.get("location")).toBe(
      "https://bajaj-canteen-nu.vercel.app/operator/garbage"
    );
  });

  it("collects unlimited garbage photos and exports Garbage & Waste into CSV, Excel (.xlsx), and PDFKit", async () => {
    const sampleGarbageLogs = [
      {
        date: "2026-12-10",
        foodWasteKg: 14.5,
        dryWasteKg: 8.25,
        wetWasteKg: 11.25,
        totalWasteKg: 34,
        loggedBy: "Ram Kale",
        remarks: "Evening kitchen & dining bins",
        photos: [
          { url: "https://res.cloudinary.com/demo/image/upload/v1/garbage_1.jpg" },
          { url: "https://res.cloudinary.com/demo/image/upload/v1/garbage_2.jpg" },
          { url: "https://res.cloudinary.com/demo/image/upload/v1/garbage_3.jpg" },
        ],
      },
    ];

    const photos = collectPhotoEvidence({
      garbageLogs: sampleGarbageLogs,
      periodLabel: "2026-12-10",
    });
    expect(photos).toHaveLength(3);
    expect(photos[0].module).toBe("Garbage & Waste");
    expect(photos[2].stage).toBe("Waste Proof #3");

    const mockReportData = {
      date: "2026-12-10",
      summary: {
        totalChecksheets: 10,
        filledChecksheets: 10,
        pendingChecksheets: 0,
        fillupPercentage: 100,
        totalDefectsCount: 0,
        totalDeliveredLiters: 50,
        totalReturnedLiters: 5,
        totalConsumedLiters: 45,
        totalWasteLiters: 5,
        teaWastageRate: 10,
        totalPreparedPlates: 200,
        totalConsumedPlates: 190,
        totalBalancePlates: 10,
        plateConsumptionRate: 95,
        totalTwoHourOT: 5,
        totalThreeHourOT: 3,
        totalOvertimeCount: 8,
        totalFoodWasteKg: 14.5,
        totalDryWasteKg: 8.25,
        totalWetWasteKg: 11.25,
        totalGarbageWasteKg: 34,
      },
      teaLogs: [],
      counterLogs: [],
      overtimeLogs: [],
      garbageLogs: sampleGarbageLogs,
      photoEvidence: photos,
    };

    const csv = generateExcelBuffer(mockReportData).toString("utf-8");
    expect(csv).toContain("5B-II. GARBAGE & WASTE STORAGE LOG (KG)");
    expect(csv).toContain("34 kg");
    expect(csv).toContain("Ram Kale");
    expect(csv).toContain("https://res.cloudinary.com/demo/image/upload/v1/garbage_3.jpg");

    const xlsx = await generateExcelWorkbookBuffer(mockReportData, { embedImages: false });
    expect(Buffer.isBuffer(xlsx)).toBe(true);
    expect(xlsx[0]).toBe(0x50);
    expect(xlsx[1]).toBe(0x4b);

    const pdf = await generatePdfKitReportBuffer(mockReportData);
    expect(Buffer.isBuffer(pdf)).toBe(true);
    expect(pdf.length).toBeGreaterThan(1000);
  });
});
