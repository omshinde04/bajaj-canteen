import { describe, it, expect } from "vitest";
import ExcelJS from "exceljs";
import {
  collectPhotoEvidence,
  generateExcelWorkbookBuffer,
  normalizePhotoUrl,
} from "@/lib/report-generator";

describe("Mobile Excel & Report Photo Links", () => {
  it("normalizes Cloudinary http->https URLs and resolves relative uploads via baseUrl", () => {
    expect(
      normalizePhotoUrl("http://res.cloudinary.com/demo/image/upload/v1/test.jpg")
    ).toBe("https://res.cloudinary.com/demo/image/upload/v1/test.jpg");

    expect(
      normalizePhotoUrl("/uploads/evidence/photo 1.jpg", "https://bajaj-canteen.vercel.app/")
    ).toBe("https://bajaj-canteen.vercel.app/uploads/evidence/photo%201.jpg");
  });

  it("collects deduplicated photos across submissions.photos, responses[].photoUrl, counterLogs, and teaLogs", () => {
    const items = collectPhotoEvidence({
      periodLabel: "2026-12-03",
      baseUrl: "https://bajaj-canteen.vercel.app",
      submissions: [
        {
          checkSheet: { code: "HK-01", title: "Section - 1" },
          department: { name: "House Keeping" },
          shift: { name: "2nd Shift" },
          submittedBy: { name: "Ram Kale" },
          createdAt: "2026-12-03T12:00:00.000Z",
          photos: [
            {
              url: "https://res.cloudinary.com/demo/image/upload/v1/p1.jpg",
              fieldId: "f1",
              caption: "Cleanliness photo",
            },
          ],
          responses: [
            {
              fieldId: "f1",
              label: "Visual Cleanliness",
              photoUrl: "https://res.cloudinary.com/demo/image/upload/v1/p1.jpg",
            },
            {
              fieldId: "f2",
              label: "Safety Guard",
              photoUrl: "/uploads/evidence/p2.jpg",
            },
          ],
        },
      ],
      teaLogs: [
        {
          departmentName: "Engine Assembly",
          shift: "Shift 1",
          deliveredLiters: 20,
          deliveryPhoto: "https://res.cloudinary.com/demo/image/upload/v1/tea.jpg",
        },
      ],
      counterLogs: [
        {
          counterName: "Shift 1 Lunch",
          shift: "SHIFT_1",
          mealType: "LUNCH",
          openingPhoto: "https://res.cloudinary.com/demo/image/upload/v1/open.jpg",
          closingPhoto: "https://res.cloudinary.com/demo/image/upload/v1/close.jpg",
        },
      ],
    });

    expect(items).toHaveLength(5);
    expect(items.map((i) => i.url)).toEqual([
      "https://res.cloudinary.com/demo/image/upload/v1/p1.jpg",
      "https://bajaj-canteen.vercel.app/uploads/evidence/p2.jpg",
      "https://res.cloudinary.com/demo/image/upload/v1/open.jpg",
      "https://res.cloudinary.com/demo/image/upload/v1/close.jpg",
      "https://res.cloudinary.com/demo/image/upload/v1/tea.jpg",
    ]);
  });

  it("writes clickable full HTTPS URLs (text + OOXML hyperlink) across all Excel photo columns", async () => {
    const p1 = "https://res.cloudinary.com/demo/image/upload/v1/check1.jpg";
    const p2 = "https://res.cloudinary.com/demo/image/upload/v1/check2.jpg";
    const teaUrl = "https://res.cloudinary.com/demo/image/upload/v1/tea.jpg";
    const openUrl = "https://res.cloudinary.com/demo/image/upload/v1/open.jpg";
    const closeUrl = "https://res.cloudinary.com/demo/image/upload/v1/close.jpg";

    const buffer = await generateExcelWorkbookBuffer(
      {
        date: "2026-12-03",
        summary: {
          totalChecksheets: 1,
          filledChecksheets: 1,
          pendingChecksheets: 0,
          fillupPercentage: 100,
          totalDefectsCount: 0,
        },
        submissions: [
          {
            checkSheet: { code: "HK-01", title: "Section - 1" },
            department: { name: "House Keeping" },
            shift: { name: "2nd Shift" },
            submittedBy: { name: "Ram Kale" },
            createdAt: "2026-12-03T12:00:00.000Z",
            photos: [{ url: p1, fieldId: "f1" }, { url: p2, fieldId: "f2" }],
            responses: [],
          },
        ],
        teaLogs: [
          {
            departmentName: "Engine Assembly",
            shift: "Shift 1",
            deliveredLiters: 20,
            returnedLiters: 1,
            consumedLiters: 19,
            wasteLiters: 1,
            deliveryPhoto: teaUrl,
          },
        ],
        counterLogs: [
          {
            counterName: "Shift 1 Lunch",
            shift: "SHIFT_1",
            status: "CLOSED",
            totalPlates: 200,
            consumedPlates: 190,
            balancePlates: 10,
            openingPhoto: openUrl,
            closingPhoto: closeUrl,
          },
        ],
      },
      { baseUrl: "https://bajaj-canteen.vercel.app" }
    );

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);

    const wsPhotos = wb.getWorksheet("Photo Evidence");
    expect(wsPhotos).toBeDefined();
    const photoRow1UrlCell = wsPhotos.getRow(2).getCell(7);
    expect(photoRow1UrlCell.value).toEqual({ text: p1, hyperlink: p1 });

    const wsExecuted = wb.getWorksheet("Executed Checksheets");
    expect(wsExecuted.getRow(2).getCell(11).value).toBe("2 Photo(s)");
    expect(wsExecuted.getRow(2).getCell(12).value).toEqual({ text: p1, hyperlink: p1 });

    const wsTea = wb.getWorksheet("Tea Distribution");
    expect(wsTea.getRow(2).getCell(8).value).toEqual({ text: teaUrl, hyperlink: teaUrl });

    const wsCounters = wb.getWorksheet("Meal Counters");
    expect(wsCounters.getRow(2).getCell(7).value).toEqual({ text: openUrl, hyperlink: openUrl });
    expect(wsCounters.getRow(2).getCell(8).value).toEqual({ text: closeUrl, hyperlink: closeUrl });
  });
});
