import { describe, it, expect } from "vitest";
import ExcelJS from "exceljs";
import {
  generateChecklistMatrixWorkbookBuffer,
  generateExcelWorkbookBuffer,
} from "@/lib/report-generator";

describe("Checklist Execution Matrix Report (No Logo, Yes/NA Highlights, Savora Canteen)", () => {
  const sampleReportData = {
    date: "2026-12-13",
    summary: {
      totalChecksheets: 2,
      filledChecksheets: 2,
      pendingChecksheets: 0,
      fillupPercentage: 100,
    },
    submissions: [
      {
        _id: "sub_1",
        checkSheet: {
          code: "HK-01",
          title: "Section - 1",
          category: "HK",
          area: "Oil coolant room / Kaizen Room",
        },
        department: { name: "House Keeping" },
        shift: { name: "General Shift", startTime: "08:00", endTime: "17:00" },
        submittedBy: { name: "Ram Kale" },
        startedAt: new Date("2026-12-13T02:30:00.000Z"), // 08:00 IST
        submissionDate: new Date("2026-12-13T11:30:00.000Z"), // 17:00 IST
        notes: "Completed on schedule",
        responses: [
          {
            fieldId: "f1",
            label: "Dusting",
            fieldType: "boolean",
            value: "Yes",
            isConforming: true,
            photoUrl: "https://res.cloudinary.com/demo/image/upload/v1/hk_dusting.jpg",
          },
          {
            fieldId: "f2",
            label: "Dry Mopping",
            fieldType: "boolean",
            value: "Yes",
            isConforming: true,
          },
          {
            fieldId: "f3",
            label: "W/C & Urinal",
            fieldType: "boolean",
            value: "NA",
            isConforming: true,
          },
        ],
        photos: [
          { url: "https://res.cloudinary.com/demo/image/upload/v1/hk_area_2.jpg" },
        ],
      },
    ],
    teaLogs: [],
    counterLogs: [],
    overtimeLogs: [],
    garbageLogs: [],
  };

  it("generates Checklist Execution Report with no logo, Savora Canteen org name, Yes/NA colors & completion images", async () => {
    const buf = await generateChecklistMatrixWorkbookBuffer(sampleReportData, {
      embedImages: false,
      reportUserName: "Ram Kale",
    });

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);

    const ws = wb.getWorksheet("Checklist Execution Report");
    expect(ws).toBeDefined();

    // Verify no logo embedded in top banner and no SFL text anywhere
    expect(ws.getImages()).toHaveLength(0);
    expect(ws.getCell("A1").value).toBe("Checklist Execution Report");
    expect(ws.getCell("A3").value).toContain("Savora Canteen");
    expect(ws.getCell("A4").value).toBe("User Name: Ram Kale");
    expect(ws.getCell("A5").value).toBe("Date: 13/12/2026");

    // Verify row 7 headers (with Date column at D)
    expect(ws.getCell("A7").value).toBe("User Name");
    expect(ws.getCell("D7").value).toBe("Date");
    expect(ws.getCell("E7").value).toBe("Start Time");
    expect(ws.getCell("F7").value).toBe("End Time");
    expect(ws.getCell("G7").value).toBe("Location");
    expect(ws.getCell("H7").value).toBe("Area");
    expect(ws.getCell("I7").value).toBe("Dusting");
    expect(ws.getCell("J7").value).toBe("Dry Mopping");
    expect(ws.getCell("K7").value).toBe("W/C & Urinal");
    expect(ws.getCell("L7").value).toBe("Work Completion Image 1");
    expect(ws.getCell("M7").value).toBe("Work Completion Image 2");
    expect(ws.getCell("N7").value).toBe("Remark");

    // Verify row 8 values & styling
    expect(ws.getCell("A8").value).toBe("Savora Canteen");
    expect(ws.getCell("B8").value).toBe("Section - 1");
    expect(ws.getCell("C8").value).toBe("HK");
    expect(ws.getCell("D8").value).toBe("13/12/2026");
    expect(ws.getCell("E8").value).toBe("08:00");
    expect(ws.getCell("F8").value).toBe("17:00");
    expect(ws.getCell("G8").value).toBe("House Keeping");
    expect(ws.getCell("H8").value).toBe("Oil coolant room / Kaizen Room");

    // Yes -> bright green #FF00FF00, NA -> yellow #FFFFFF00
    expect(ws.getCell("I8").value).toBe("Yes");
    expect(ws.getCell("I8").fill?.fgColor?.argb).toBe("FF00FF00");
    expect(ws.getCell("J8").value).toBe("Yes");
    expect(ws.getCell("K8").value).toBe("NA");
    expect(ws.getCell("K8").fill?.fgColor?.argb).toBe("FFFFFF00");

    // Images & Remark
    expect(ws.getCell("L8").value?.hyperlink).toBe("https://res.cloudinary.com/demo/image/upload/v1/hk_dusting.jpg");
    expect(ws.getCell("M8").value?.hyperlink).toBe("https://res.cloudinary.com/demo/image/upload/v1/hk_area_2.jpg");
    expect(ws.getCell("N8").value).toBe("Completed on schedule");
  });

  it("also includes the Checklist Execution Report tab inside the full multi-tab Excel workbook", async () => {
    const buf = await generateExcelWorkbookBuffer(sampleReportData, { embedImages: false });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);

    expect(wb.getWorksheet("Checklist Execution Report")).toBeDefined();
    expect(wb.getWorksheet("Executed Checksheets")).toBeDefined();
    expect(wb.getWorksheet("Photo Evidence")).toBeDefined();
  });

  it("creates separate department-wise Excel tabs when All Departments has multiple departments", async () => {
    const multiDeptData = {
      ...sampleReportData,
      departmentName: "",
      submissions: [
        ...sampleReportData.submissions,
        {
          _id: "sub_2",
          checkSheet: {
            code: "MS-01",
            title: "Lathe Area",
            category: "Machine Shop",
            area: "Bay 2",
          },
          department: { name: "Machine Shop" },
          shift: { name: "First Shift", startTime: "06:30", endTime: "15:30" },
          submittedBy: { name: "Suresh Gaikwad" },
          notes: "Machine bay clean",
          responses: [
            { fieldId: "m1", label: "Oil Tray Check", fieldType: "boolean", value: "Yes", isConforming: true },
          ],
          photos: [],
        },
      ],
    };

    const buf = await generateChecklistMatrixWorkbookBuffer(multiDeptData, { embedImages: false });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);

    const hkSheet = wb.getWorksheet("House Keeping");
    const msSheet = wb.getWorksheet("Machine Shop");
    expect(hkSheet).toBeDefined();
    expect(msSheet).toBeDefined();
    expect(hkSheet.getCell("A3").value).toContain("House Keeping");
    expect(hkSheet.getCell("I7").value).toBe("Dusting");
    expect(msSheet.getCell("A3").value).toContain("Machine Shop");
    expect(msSheet.getCell("I7").value).toBe("Oil Tray Check");
  });

  it("creates a single department-only sheet when filtered to House Keeping", async () => {
    const filteredData = {
      ...sampleReportData,
      departmentName: "House Keeping",
    };

    const buf = await generateChecklistMatrixWorkbookBuffer(filteredData, { embedImages: false });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);

    expect(wb.worksheets).toHaveLength(1);
    const ws = wb.getWorksheet("Checklist Execution Report");
    expect(ws).toBeDefined();
    expect(ws.getCell("A3").value).toContain("(House Keeping)");
  });

  it("splits full Excel workbook into separate department tabs and always shows Breakfast/Lunch/Snacks/Dinner in Meal Counters", async () => {
    const multiDeptData = {
      ...sampleReportData,
      departmentName: "",
      counterLogs: [],
      submissions: [
        ...sampleReportData.submissions,
        {
          _id: "sub_2",
          checkSheet: {
            code: "EA-01",
            title: "CS-01",
            category: "Electrical Kitchen Equipment",
            area: "CS-01",
          },
          department: { name: "Engine Assembly" },
          shift: { name: "First Shift", startTime: "06:30", endTime: "15:30" },
          submittedBy: { name: "Suresh Gaikwad" },
          responses: [
            { fieldId: "e1", label: "Guard Check", fieldType: "boolean", value: "Yes", isConforming: true },
          ],
          photos: [],
        },
      ],
    };

    const buf = await generateExcelWorkbookBuffer(multiDeptData, { embedImages: false });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);

    expect(wb.getWorksheet("House Keeping")).toBeDefined();
    expect(wb.getWorksheet("Engine Assembly")).toBeDefined();
    expect(wb.getWorksheet("Checklist Execution Report")).toBeUndefined();

    const mealSheet = wb.getWorksheet("Meal Counters");
    expect(mealSheet).toBeDefined();
    expect(mealSheet.getCell("A2").value).toBe("Breakfast");
    expect(mealSheet.getCell("A3").value).toBe("Lunch");
    expect(mealSheet.getCell("A4").value).toBe("Snacks");
    expect(mealSheet.getCell("A5").value).toBe("Dinner");
    expect(mealSheet.getCell("A6").value).toBe("TOTAL");
  });

  it("displays From-To date range for Monthly reports and per-row Date across all checksheets", async () => {
    const monthlyData = {
      ...sampleReportData,
      date: "2026-12",
      periodType: "MONTHLY",
    };

    const buf = await generateExcelWorkbookBuffer(monthlyData, { embedImages: false });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);

    const matrixSheet = wb.getWorksheet("Checklist Execution Report");
    expect(matrixSheet).toBeDefined();
    expect(matrixSheet.getCell("A5").value).toBe("Date Range: 01/12/2026 to 31/12/2026");
    expect(matrixSheet.getCell("A6").value).toBe("Execution Period: 01/12/2026 to 31/12/2026");
    expect(matrixSheet.getCell("D7").value).toBe("Date");
    expect(matrixSheet.getCell("D8").value).toBe("13/12/2026");

    const execSheet = wb.getWorksheet("Executed Checksheets");
    expect(execSheet).toBeDefined();
    expect(execSheet.getCell("F1").value).toBe("Date");
    expect(execSheet.getCell("F2").value).toBe("13/12/2026");
  });

  it("stacks distinct checksheets vertically so every checksheet starts its checkpoints at Column I without horizontal staircase", async () => {
    const multiChecksheetDeptData = {
      date: "2026-12-20",
      departmentName: "House Keeping",
      summary: { totalChecksheets: 3, filledChecksheets: 3, pendingChecksheets: 0, fillupPercentage: 100 },
      submissions: [
        {
          _id: "hk_1",
          checkSheet: { _id: "cs_handwash", code: "HK-HW", title: "HAND WASH AREA", category: "HK", area: "HAND WASH AREA" },
          department: { name: "House Keeping" },
          shift: { name: "Shift 1", startTime: "06:30", endTime: "15:30" },
          submittedBy: { name: "Ram Kale" },
          responses: [
            { fieldId: "hw1", label: "HAND WASH BASIN-01", fieldType: "boolean", value: "Yes", isConforming: true },
            { fieldId: "hw2", label: "MIRROR-01", fieldType: "boolean", value: "Yes", isConforming: true },
          ],
          photos: [],
        },
        {
          _id: "hk_2",
          checkSheet: { _id: "cs_dining", code: "HK-DT", title: "DINING TABLE & CHAIRS", category: "HK", area: "DINING TABLE & CHAIRS" },
          department: { name: "House Keeping" },
          shift: { name: "Shift 1", startTime: "06:30", endTime: "15:30" },
          submittedBy: { name: "Ram Kale" },
          responses: [
            { fieldId: "dt1", label: "DINING TABLE CLEANED -01", fieldType: "boolean", value: "Yes", isConforming: true },
            { fieldId: "dt2", label: "CHAIRS CLEANED-01", fieldType: "boolean", value: "NA", isConforming: true },
          ],
          photos: [],
        },
        {
          _id: "hk_3",
          checkSheet: { _id: "cs_dining", code: "HK-DT", title: "DINING TABLE & CHAIRS", category: "HK", area: "DINING TABLE & CHAIRS" },
          department: { name: "House Keeping" },
          shift: { name: "Shift 2", startTime: "15:30", endTime: "00:30" },
          submittedBy: { name: "Ram Kale" },
          responses: [
            { fieldId: "dt1", label: "DINING TABLE CLEANED -01", fieldType: "boolean", value: "Yes", isConforming: true },
            { fieldId: "dt2", label: "CHAIRS CLEANED-01", fieldType: "boolean", value: "Yes", isConforming: true },
          ],
          photos: [],
        },
      ],
      teaLogs: [],
      counterLogs: [],
      overtimeLogs: [],
      garbageLogs: [],
    };

    const buf = await generateChecklistMatrixWorkbookBuffer(multiChecksheetDeptData, { embedImages: false });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);

    const ws = wb.getWorksheet("Checklist Execution Report");
    expect(ws).toBeDefined();

    // Section 1: HAND WASH AREA -> header on row 7, data on row 8, checkpoints start at Column I (col 9)
    expect(ws.getCell("I7").value).toBe("HAND WASH BASIN-01");
    expect(ws.getCell("J7").value).toBe("MIRROR-01");
    expect(ws.getCell("B8").value).toBe("HAND WASH AREA");
    expect(ws.getCell("I8").value).toBe("Yes");
    expect(ws.getCell("K7").value).toBe("Work Completion Image 1");

    // Row 9 is blank spacer row
    expect(ws.getCell("A9").value).toBeNull();

    // Section 2: DINING TABLE & CHAIRS -> header on row 10, both submissions on rows 11-12, checkpoints ALSO start at Column I (col 9)
    expect(ws.getCell("A10").value).toBe("User Name");
    expect(ws.getCell("I10").value).toBe("DINING TABLE CLEANED -01");
    expect(ws.getCell("J10").value).toBe("CHAIRS CLEANED-01");
    expect(ws.getCell("B11").value).toBe("DINING TABLE & CHAIRS");
    expect(ws.getCell("I11").value).toBe("Yes");
    expect(ws.getCell("J11").value).toBe("NA");
    expect(ws.getCell("B12").value).toBe("DINING TABLE & CHAIRS");
    expect(ws.getCell("J12").value).toBe("Yes");
  });
});
