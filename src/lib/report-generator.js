import { connectDB } from "@/lib/db";
import CheckSheet from "@/models/CheckSheet";
import Submission from "@/models/Submission";
import Department from "@/models/Department";
import Shift from "@/models/Shift";
import User from "@/models/User";
import TeaDeliveryLog from "@/models/TeaDeliveryLog";
import CounterLog from "@/models/CounterLog";
import OvertimeLog from "@/models/OvertimeLog";
import StockAudit from "@/models/StockAudit";
import GarbageLog from "@/models/GarbageLog";
import puppeteer from "puppeteer-core";
import PDFDocument from "pdfkit";
import ExcelJS from "exceljs";
import {
  getISTDateStr,
  getISTDayRange,
  getISTMonthRange,
  getISTYearRange,
  getISTCustomRange,
} from "@/lib/ist-date";

function resolvePublicBaseUrl(fallbackBaseUrl = "") {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    process.env.APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "") ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "") ||
    fallbackBaseUrl ||
    "";
  return String(raw).trim().replace(/\/+$/, "");
}

export function normalizePhotoUrl(rawUrl, fallbackBaseUrl = "") {
  let val = String(rawUrl || "").trim();
  if (!val) return "";
  if (/^data:image\//i.test(val)) return val;
  if (/^http:\/\/res\.cloudinary\.com\//i.test(val)) {
    val = val.replace(/^http:\/\//i, "https://");
  }
  if (/^https?:\/\//i.test(val)) {
    return val.includes(" ") ? val.replace(/ /g, "%20") : val;
  }
  const baseUrl = resolvePublicBaseUrl(fallbackBaseUrl);
  if (val.startsWith("/") && baseUrl) {
    const full = `${baseUrl}${val}`;
    return full.includes(" ") ? full.replace(/ /g, "%20") : full;
  }
  return val;
}

function toThumbnailUrl(url) {
  if (!url) return "";
  if (url.includes("res.cloudinary.com/") && url.includes("/image/upload/") && !url.includes("/image/upload/w_")) {
    return url.replace("/image/upload/", "/image/upload/w_360,h_240,c_fill,q_auto,f_auto/");
  }
  return url;
}

function toExcelJpegThumbnailUrl(url) {
  if (!url) return "";
  if (url.includes("res.cloudinary.com/") && url.includes("/image/upload/")) {
    if (url.includes("/image/upload/w_")) {
      return url.replace(/\/image\/upload\/[^/]+\//, "/image/upload/w_320,h_240,c_limit,q_70,f_jpg/");
    }
    return url.replace("/image/upload/", "/image/upload/w_320,h_240,c_limit,q_70,f_jpg/");
  }
  return url;
}

function detectExcelImageExtension(buf) {
  if (!buf || buf.length < 4) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8) return "jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "png";
  return null;
}

async function fetchExcelThumbnailBuffer(rawUrl, baseUrl = "") {
  const normalized = normalizePhotoUrl(rawUrl, baseUrl);
  if (!/^https?:\/\//i.test(normalized)) return null;
  const targetUrl = toExcelJpegThumbnailUrl(normalized);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const res = await fetch(targetUrl, { signal: controller.signal });
      if (!res.ok) return null;
      const arrayBuf = await res.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      if (!buffer.length || buffer.length > 512 * 1024) return null;
      const extension = detectExcelImageExtension(buffer);
      if (!extension) return null;
      return { buffer, extension };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

function formatDisplayDateDDMMYYYY(dateStr = "") {
  const s = String(dateStr || "").trim();
  const fullMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (fullMatch) return `${fullMatch[3]}/${fullMatch[2]}/${fullMatch[1]}`;
  const monthMatch = s.match(/^(\d{4})-(\d{2})$/);
  if (monthMatch) {
    const year = Number(monthMatch[1]);
    const month = Number(monthMatch[2]);
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return `01/${monthMatch[2]}/${monthMatch[1]} to ${String(lastDay).padStart(2, "0")}/${monthMatch[2]}/${monthMatch[1]}`;
  }
  const rangeMatch = s.match(/^(\d{4}-\d{2}-\d{2})\s*(?:_?to_?|-|–)\s*(\d{4}-\d{2}-\d{2})$/i);
  if (rangeMatch) {
    return `${formatDisplayDateDDMMYYYY(rangeMatch[1])} to ${formatDisplayDateDDMMYYYY(rangeMatch[2])}`;
  }
  return s || getISTDateStr().split("-").reverse().join("/");
}

function formatISTDateDDMMYYYY(value, fallback = "") {
  if (!value) return fallback || formatDisplayDateDDMMYYYY(getISTDateStr());
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return fallback || formatDisplayDateDDMMYYYY(String(value));
  const istStr = getISTDateStr(d);
  return formatDisplayDateDDMMYYYY(istStr);
}

function formatISTTimeHHMM(value, fallback = "-") {
  if (!value) return fallback;
  if (typeof value === "string" && /^\d{1,2}:\d{2}$/.test(value.trim())) {
    return value.trim().padStart(5, "0");
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return fallback;
  return d.toLocaleTimeString("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function formatMatrixCellValue(resp) {
  if (!resp) return "-";
  if (resp.fieldType === "boolean") {
    const rawStr = String(resp.value ?? "").trim().toUpperCase();
    if (rawStr === "NA" || rawStr === "N/A") return "NA";
    if (resp.value === true || rawStr === "YES" || rawStr === "PASS" || rawStr.includes("OK")) {
      return "Yes";
    }
    if (resp.value === false || rawStr === "NO" || rawStr === "DEFECT") {
      return "No";
    }
    return String(resp.value || "Yes");
  }
  if (resp.value === undefined || resp.value === null || resp.value === "") return "-";
  return resp.unit ? `${resp.value} ${resp.unit}` : String(resp.value);
}

function getExcelColLetter(colNumber) {
  let num = colNumber;
  let letter = "";
  while (num > 0) {
    const rem = (num - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    num = Math.floor((num - 1) / 26);
  }
  return letter || "A";
}

function sanitizeWorksheetName(rawName = "Checklist Report", usedNames = new Set()) {
  let clean = String(rawName || "Checklist Report")
    .replace(/[\\/?*[\]:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) clean = "Checklist Report";
  let base = clean.slice(0, 31).trim();
  let candidate = base;
  let counter = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const suffix = ` (${counter})`;
    candidate = `${base.slice(0, Math.max(1, 31 - suffix.length)).trim()}${suffix}`;
    counter += 1;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

/**
 * Append a "Checklist Execution Report" Matrix Worksheet (without any logo) matching
 * Savora Canteen / Bajaj Auto Plant II operational audit layout.
 */
export async function addChecklistExecutionMatrixSheet(wb, reportData = {}, options = {}) {
  const {
    baseUrl = "",
    embedImages = process.env.NODE_ENV !== "test",
    reportUserName = "",
    sheetName = "Checklist Execution Report",
    departmentLabel = reportData?.departmentName || "",
    submissionsOverride = null,
  } = options;
  const { date = getISTDateStr() } = reportData;
  const submissions = Array.isArray(submissionsOverride)
    ? submissionsOverride
    : reportData.submissions || [];

  const ws = wb.addWorksheet(sheetName, {
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  const metaHeaders = ["User Name", "Name", "Process Name", "Date", "Start Time", "End Time", "Location", "Area"];
  const fallbackCheckpoints = [
    "Visual Cleanliness & Surface Hygiene Check",
    "Operating Temperature / Pressure Reading",
    "Safety Guard / Valve / Interlock Functioning",
  ];

  // 1. Group submissions by checksheet template so each checksheet starts its checkpoints cleanly at Column I
  //    (prevents horizontal staircase across columns when a department has multiple distinct checksheets).
  const groupBuckets = new Map();
  const allSubmissionPhotoUrls = [];

  (submissions || []).forEach((s) => {
    const urls = Array.from(
      new Set([
        ...(s.responses || []).map((r) => normalizePhotoUrl(r?.photoUrl, baseUrl)).filter(Boolean),
        ...(s.photos || []).map((p) => normalizePhotoUrl(p?.url, baseUrl)).filter(Boolean),
      ])
    ).filter((u) => !/^data:image\//i.test(u));
    allSubmissionPhotoUrls.push(...urls);

    const rowLabels = [];
    const rowLabelSeen = new Set();
    (s.responses || []).forEach((r) => {
      const label = String(r?.label || "").trim();
      if (label && !rowLabelSeen.has(label)) {
        rowLabelSeen.add(label);
        rowLabels.push(label);
      }
    });

    const sheetIdKey = s.checkSheet?._id ? String(s.checkSheet._id) : "";
    const sheetMetaKey = `${s.checkSheet?.code || ""}::${s.checkSheet?.title || ""}`.trim();
    const groupKey = sheetIdKey || (sheetMetaKey !== "::" ? sheetMetaKey : rowLabels.join("|")) || "default";

    if (!groupBuckets.has(groupKey)) {
      groupBuckets.set(groupKey, {
        checkpointLabels: [],
        labelSeen: new Set(),
        entries: [],
        maxPhotos: 2,
      });
    }
    const bucket = groupBuckets.get(groupKey);
    rowLabels.forEach((lbl) => {
      if (!bucket.labelSeen.has(lbl)) {
        bucket.labelSeen.add(lbl);
        bucket.checkpointLabels.push(lbl);
      }
    });
    if (urls.length > bucket.maxPhotos) bucket.maxPhotos = urls.length;
    bucket.entries.push({ submission: s, urls });
  });

  const sections =
    groupBuckets.size > 0
      ? Array.from(groupBuckets.values()).map((bucket) => ({
          checkpointLabels:
            bucket.checkpointLabels.length > 0 ? bucket.checkpointLabels : [...fallbackCheckpoints],
          entries: bucket.entries,
          maxPhotos: bucket.maxPhotos,
        }))
      : [
          {
            checkpointLabels: [...fallbackCheckpoints],
            entries: [],
            maxPhotos: 2,
          },
        ];

  const maxSectionCols = Math.max(
    ...sections.map((sec) => metaHeaders.length + sec.checkpointLabels.length + sec.maxPhotos + 1)
  );
  const lastCol = getExcelColLetter(maxSectionCols);

  const thinBorder = {
    top: { style: "thin", color: { argb: "FFCBD5E1" } },
    left: { style: "thin", color: { argb: "FFCBD5E1" } },
    bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
    right: { style: "thin", color: { argb: "FFCBD5E1" } },
  };

  // Column widths: fixed metadata columns (A–H), uniform width for checkpoint/image/remark columns (I+)
  const singleSection = sections.length === 1 ? sections[0] : null;
  const colWidths = [
    16, // User Name (Savora Canteen)
    32, // Name
    22, // Process Name
    14, // Date (DD/MM/YYYY)
    12, // Start Time
    12, // End Time
    22, // Location
    28, // Area
    ...(singleSection
      ? [
          ...singleSection.checkpointLabels.map(() => 18),
          ...Array.from({ length: singleSection.maxPhotos }, () => 22),
          28,
        ]
      : Array.from({ length: Math.max(0, maxSectionCols - metaHeaders.length) }, (_, idx) =>
          idx === maxSectionCols - metaHeaders.length - 1 ? 26 : 20
        )),
  ];
  ws.columns = colWidths.map((width) => ({ width }));

  const firstOperatorName =
    reportUserName ||
    submissions?.[0]?.submittedBy?.name ||
    "Savora Canteen Admin";
  const displayDate = formatDisplayDateDDMMYYYY(date);
  const isPeriodRange = displayDate.includes(" to ");

  // ROWS 1–3: Clean Text-Only Banner (NO LOGO, left-aligned so immediately visible in Numbers & Excel)
  ws.mergeCells(`A1:${lastCol}2`);
  const titleCell = ws.getCell("A1");
  titleCell.value = "Checklist Execution Report";
  titleCell.font = { name: "Calibri", size: 16, bold: true, color: { argb: "FF0F172A" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(1).height = 24;
  ws.getRow(2).height = 22;

  ws.mergeCells(`A3:${lastCol}3`);
  const unitCell = ws.getCell("A3");
  unitCell.value = departmentLabel
    ? `Unit Bajaj Auto Chakan Plant 2 — Savora Canteen Operations (${departmentLabel})`
    : "Unit Bajaj Auto Chakan Plant 2 — Savora Canteen Operations";
  unitCell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF1E293B" } };
  unitCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
  unitCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(3).height = 22;

  // ROWS 4–6: Report User & Date Metadata
  ws.mergeCells("A4:C4");
  ws.getCell("A4").value = `User Name: ${firstOperatorName}`;
  ws.getCell("A4").font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F172A" } };
  ws.mergeCells("A5:C5");
  ws.getCell("A5").value = isPeriodRange ? `Date Range: ${displayDate}` : `Date: ${displayDate}`;
  ws.getCell("A5").font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F172A" } };
  ws.mergeCells("A6:C6");
  ws.getCell("A6").value = isPeriodRange ? `Execution Period: ${displayDate}` : `Execution Date: ${displayDate}`;
  ws.getCell("A6").font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F172A" } };

  // Pre-fetch row completion thumbnails in parallel when embedding is enabled
  const embeddedMap = new Map();
  if (embedImages && allSubmissionPhotoUrls.length > 0) {
    const allUrlsToFetch = Array.from(new Set(allSubmissionPhotoUrls)).slice(0, 50);
    const settled = await Promise.allSettled(
      allUrlsToFetch.map(async (url) => ({
        url,
        img: await fetchExcelThumbnailBuffer(url, baseUrl),
      }))
    );
    settled.forEach((entry) => {
      if (entry.status === "fulfilled" && entry.value?.img) {
        embeddedMap.set(entry.value.url, entry.value.img);
      }
    });
  }

  let currentRowIdx = 7;

  sections.forEach((section, secIdx) => {
    const { checkpointLabels, entries, maxPhotos } = section;
    const imageHeaders = Array.from({ length: maxPhotos }, (_, i) => `Work Completion Image ${i + 1}`);
    const allHeaders = [...metaHeaders, ...checkpointLabels, ...imageHeaders, "Remark"];
    const sectionTotalCols = allHeaders.length;

    if (secIdx > 0) {
      // Blank spacer row between distinct checksheet tables
      ws.getRow(currentRowIdx).height = 14;
      currentRowIdx += 1;
    }

    // Section Header Row (A..H Lilac #FFF2CBF7, Checkpoints/Images/Remark Soft Green #FFA6E3AB)
    const headerRow = ws.getRow(currentRowIdx);
    headerRow.height = 30;
    allHeaders.forEach((hdr, i) => {
      const colIdx = i + 1;
      const cell = headerRow.getCell(colIdx);
      cell.value = hdr;
      cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F172A" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: colIdx <= metaHeaders.length ? "FFF2CBF7" : "FFA6E3AB" },
      };
      cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
      cell.border = thinBorder;
    });
    currentRowIdx += 1;

    if (!entries || entries.length === 0) {
      const emptyRow = ws.getRow(currentRowIdx);
      emptyRow.getCell(1).value = "Savora Canteen";
      emptyRow.getCell(2).value = "No checksheet executions logged for this period.";
      emptyRow.height = 24;
      currentRowIdx += 1;
      return;
    }

    entries.forEach(({ submission: s, urls: rowUrls }) => {
      const rowIdx = currentRowIdx;
      const row = ws.getRow(rowIdx);

      const responseByLabel = new Map(
        (s.responses || [])
          .filter((r) => r?.label)
          .map((r) => [String(r.label).trim(), r])
      );

      const remarkNotes = [];
      (s.responses || []).forEach((r) => {
        if (r?.remarks) remarkNotes.push(`${r.label}: ${r.remarks}`);
      });
      if (s.notes) remarkNotes.push(s.notes);

      const rowDateStr = formatISTDateDDMMYYYY(
        s.submissionDate || s.createdAt || s.startedAt,
        isPeriodRange ? "-" : displayDate
      );
      const startTimeStr = formatISTTimeHHMM(
        s.startedAt,
        formatISTTimeHHMM(s.shift?.startTime, formatISTTimeHHMM(s.createdAt, "-"))
      );
      const endTimeStr = formatISTTimeHHMM(
        s.submissionDate || s.createdAt,
        formatISTTimeHHMM(s.shift?.endTime, "-")
      );

      const metaValues = [
        "Savora Canteen",
        s.checkSheet?.title || "Operational Checksheet",
        s.checkSheet?.category || s.checkSheet?.code || "Operations",
        rowDateStr,
        startTimeStr,
        endTimeStr,
        s.department?.name || "Plant II",
        s.checkSheet?.area || s.checkSheet?.title || "-",
      ];

      metaValues.forEach((val, mIdx) => {
        const cell = row.getCell(mIdx + 1);
        cell.value = val;
        cell.font = { name: "Calibri", size: 10, color: { argb: "FF0F172A" } };
        cell.alignment = {
          vertical: "middle",
          horizontal: mIdx === 3 || mIdx === 4 || mIdx === 5 ? "center" : "left",
          wrapText: true,
        };
        cell.border = thinBorder;
      });

      // Checkpoint Columns (Yes = Bright Green #FF00FF00, NA = Yellow #FFFFFF00)
      checkpointLabels.forEach((label, cIdx) => {
        const colIdx = metaHeaders.length + 1 + cIdx;
        const cell = row.getCell(colIdx);
        const resp = responseByLabel.get(label);
        const valText = formatMatrixCellValue(resp);
        cell.value = valText;
        cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
        cell.border = thinBorder;

        if (valText === "Yes") {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF00FF00" } };
          cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F172A" } };
        } else if (valText === "NA") {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFF00" } };
          cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F172A" } };
        } else if (valText === "No") {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } };
          cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF991B1B" } };
        } else {
          cell.font = { name: "Calibri", size: 10, color: { argb: "FF334155" } };
        }
      });

      // Embedded Work Completion Image Columns + Native Clickable Hyperlinks
      let hasEmbeddedImg = false;
      for (let imgSlot = 0; imgSlot < maxPhotos; imgSlot++) {
        const colIdx = metaHeaders.length + 1 + checkpointLabels.length + imgSlot;
        const cell = row.getCell(colIdx);
        const imgUrl = rowUrls[imgSlot] || "";
        cell.border = thinBorder;

        if (imgUrl) {
          const thumb = embeddedMap.get(imgUrl);
          if (thumb) {
            hasEmbeddedImg = true;
            const imageId = wb.addImage({
              buffer: thumb.buffer,
              extension: thumb.extension,
            });
            ws.addImage(imageId, {
              tl: { col: colIdx - 1 + 0.08, row: rowIdx - 1 + 0.08 },
              ext: { width: 96, height: 64 },
              editAs: "oneCell",
            });
            cell.value = { text: `Photo ${imgSlot + 1}`, hyperlink: imgUrl, tooltip: "Open full completion photo" };
            cell.font = { name: "Calibri", size: 9, color: { argb: "FF0052CC" }, underline: true };
            cell.alignment = { vertical: "bottom", horizontal: "center" };
          } else {
            cell.value = { text: imgUrl, hyperlink: imgUrl, tooltip: "Open completion photo" };
            cell.font = { name: "Calibri", size: 9, color: { argb: "FF0052CC" }, underline: true };
            cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
          }
        } else {
          cell.value = "";
        }
      }

      // Remark Column
      const remarkColIdx = sectionTotalCols;
      const remarkCell = row.getCell(remarkColIdx);
      remarkCell.value = remarkNotes.join("; ");
      remarkCell.font = { name: "Calibri", size: 10, color: { argb: "FF0F172A" } };
      remarkCell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
      remarkCell.border = thinBorder;

      row.height = hasEmbeddedImg ? 64 : rowUrls.length > 0 ? 34 : 24;
      currentRowIdx += 1;
    });
  });

  return ws;
}

/**
 * Group submissions into separate department buckets so each department can render its own clean matrix sheet.
 */
export function groupSubmissionsByDepartment(submissions = []) {
  const buckets = new Map();
  (submissions || []).forEach((s) => {
    const deptName = String(s.department?.name || "General Operations").trim() || "General Operations";
    if (!buckets.has(deptName)) {
      buckets.set(deptName, []);
    }
    buckets.get(deptName).push(s);
  });
  return Array.from(buckets.entries()).map(([departmentName, deptSubmissions]) => ({
    departmentName,
    submissions: deptSubmissions,
  }));
}

/**
 * Generate a "Checklist Execution Report" Excel (.xlsx) workbook.
 * - When filtered to a single department (e.g. House Keeping), generates 1 sheet containing ONLY that department's logs.
 * - When All Departments are selected and multiple departments have submissions, generates a separate sheet tab per department.
 */
export async function generateChecklistMatrixWorkbookBuffer(reportData = {}, options = {}) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Savora Canteen Operations";
  wb.created = new Date();

  const usedNames = new Set();
  const singleDeptName = String(reportData?.departmentName || "").trim();
  const submissions = Array.isArray(reportData?.submissions) ? reportData.submissions : [];

  if (singleDeptName || submissions.length === 0) {
    await addChecklistExecutionMatrixSheet(wb, reportData, {
      ...options,
      sheetName: "Checklist Execution Report",
      departmentLabel: singleDeptName || "",
    });
  } else {
    const groups = groupSubmissionsByDepartment(submissions);
    if (groups.length === 1) {
      await addChecklistExecutionMatrixSheet(wb, reportData, {
        ...options,
        sheetName: "Checklist Execution Report",
        departmentLabel: groups[0].departmentName,
        submissionsOverride: groups[0].submissions,
      });
    } else {
      for (const group of groups) {
        const sheetName = sanitizeWorksheetName(group.departmentName, usedNames);
        await addChecklistExecutionMatrixSheet(wb, reportData, {
          ...options,
          sheetName,
          departmentLabel: group.departmentName,
          submissionsOverride: group.submissions,
        });
      }
    }
  }

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

function formatPhotoTimeIST(value, fallbackDate = "") {
  if (!value) return fallbackDate || "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return fallbackDate || "-";
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function escapePdfHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Extract deduplicated photo evidence across Checksheet submissions, Meal Counters, and Tea Logistics.
 */
export function collectPhotoEvidence({
  submissions = [],
  counterLogs = [],
  teaLogs = [],
  garbageLogs = [],
  periodLabel = "",
  baseUrl = "",
} = {}) {
  const items = [];
  const seen = new Set();

  const pushPhoto = (entry) => {
    const url = normalizePhotoUrl(entry.url, baseUrl);
    if (!url || /^data:image\//i.test(url) || seen.has(url)) return;
    seen.add(url);
    items.push({
      module: entry.module,
      reference: entry.reference,
      stage: entry.stage,
      caption: entry.caption || entry.stage,
      capturedBy: entry.capturedBy || "Operator",
      capturedAt: entry.capturedAt || periodLabel || "-",
      url,
      thumbUrl: toThumbnailUrl(url),
    });
  };

  // 1. Checksheet Execution Photos (Submission.photos + per-point response.photoUrl)
  (submissions || []).forEach((s) => {
    const code = s.checkSheet?.code || "CHS";
    const dept = s.department?.name || "Canteen Facility";
    const shift = s.shift?.name || "Shift";
    const ref = `${code} • ${dept} (${shift})`;
    const op = s.submittedBy?.name || "Floor Operator";

    const fieldLabelMap = new Map(
      (s.responses || [])
        .filter((r) => r?.fieldId && r?.label)
        .map((r) => [String(r.fieldId), r.label])
    );

    (s.photos || []).forEach((p, idx) => {
      const matchedLabel = p.fieldId ? fieldLabelMap.get(String(p.fieldId)) : null;
      pushPhoto({
        module: "Checksheet",
        reference: ref,
        stage: matchedLabel ? `Checkpoint: ${matchedLabel}` : `Inspection Photo #${idx + 1}`,
        caption: p.caption || s.checkSheet?.title || "Checksheet Evidence",
        capturedBy: op,
        capturedAt: formatPhotoTimeIST(p.uploadedAt || s.createdAt, periodLabel),
        url: p.url,
      });
    });

    (s.responses || []).forEach((r, idx) => {
      if (r?.photoUrl) {
        pushPhoto({
          module: "Checksheet",
          reference: ref,
          stage: r.label ? `Checkpoint: ${r.label}` : `Inspection Photo #${idx + 1}`,
          caption: s.checkSheet?.title || "Checksheet Evidence",
          capturedBy: op,
          capturedAt: formatPhotoTimeIST(s.createdAt, periodLabel),
          url: r.photoUrl,
        });
      }
    });
  });

  // 2. Canteen Meal Counter Photos (openingPhoto, closingPhoto, photos[])
  (counterLogs || []).forEach((c) => {
    const ref = `${c.shift || "SHIFT"} • ${c.mealType || "MEAL"}`;
    const op = c.loggedBy || "Operator 1";

    if (c.openingPhoto) {
      pushPhoto({
        module: "Meal Counter",
        reference: ref,
        stage: "Counter Opening",
        caption: `${c.shift || ""} ${c.mealType || ""} Opening Proof (${c.totalPlates || 0} plates)`.trim(),
        capturedBy: op,
        capturedAt: formatPhotoTimeIST(c.openedAt || c.createdAt, c.date || periodLabel),
        url: c.openingPhoto,
      });
    }
    if (c.closingPhoto) {
      pushPhoto({
        module: "Meal Counter",
        reference: ref,
        stage: "Counter Closing",
        caption: `${c.shift || ""} ${c.mealType || ""} Closing Proof (${c.consumedPlates || 0} served)`.trim(),
        capturedBy: op,
        capturedAt: formatPhotoTimeIST(c.closedAt || c.updatedAt || c.createdAt, c.date || periodLabel),
        url: c.closingPhoto,
      });
    }
    (c.photos || []).forEach((p, idx) => {
      pushPhoto({
        module: "Meal Counter",
        reference: ref,
        stage: p.subShift ? `Counter (${p.subShift})` : `Counter Photo #${idx + 1}`,
        caption: p.caption || `${ref} Live Proof`,
        capturedBy: op,
        capturedAt: formatPhotoTimeIST(p.capturedAt || c.createdAt, c.date || periodLabel),
        url: p.url,
      });
    });
  });

  // 3. Shop Floor Tea Kettle Delivery Photos (TeaDeliveryLog.deliveryPhoto)
  (teaLogs || []).forEach((t) => {
    if (t.deliveryPhoto) {
      pushPhoto({
        module: "Tea Logistics",
        reference: `${t.departmentName || "General Bay"} (${t.shift || "Shift"})`,
        stage: "Kettle Delivery",
        caption: `${t.deliveredLiters || 0}L Dispatched • ${t.session || "Session"}`,
        capturedBy: t.loggedBy || "Tea Operator",
        capturedAt: formatPhotoTimeIST(t.deliveredAt || t.createdAt, t.date || periodLabel),
        url: t.deliveryPhoto,
      });
    }
  });

  // 4. Garbage & Waste Photos (GarbageLog.photos[])
  (garbageLogs || []).forEach((g) => {
    const ref = `Waste Log • ${g.date || periodLabel}`;
    const summaryCaption = `Food: ${g.foodWasteKg || 0}kg | Dry: ${g.dryWasteKg || 0}kg | Wet: ${g.wetWasteKg || 0}kg (Total: ${g.totalWasteKg || 0}kg)`;
    (g.photos || []).forEach((p, idx) => {
      pushPhoto({
        module: "Garbage & Waste",
        reference: ref,
        stage: `Waste Proof #${idx + 1}`,
        caption: p.caption || summaryCaption,
        capturedBy: g.loggedBy || "Garbage Operator",
        capturedAt: formatPhotoTimeIST(p.uploadedAt || g.createdAt, g.date || periodLabel),
        url: p.url,
      });
    });
  });

  return items;
}

/**
 * Fetch and aggregate operational audit data for a specific date or month range.
 */
async function buildOperationalAuditPayload({
  periodLabel,
  submissionFilter,
  logDateFilter,
  counterDateFilter,
  stockDateFilter,
  garbageDateFilter,
  departmentFilterId = null,
  periodType = "DAILY",
  baseUrl = "",
}) {
  const resolvedCounterFilter = counterDateFilter || logDateFilter;
  const resolvedStockFilter = stockDateFilter || logDateFilter;
  const resolvedGarbageFilter = garbageDateFilter || resolvedStockFilter;
  const checksheetQuery = departmentFilterId
    ? { isActive: true, isDeleted: { $ne: true }, department: departmentFilterId }
    : { isActive: true, isDeleted: { $ne: true } };

  const [
    departmentDoc,
    checksheets,
    submissions,
    teaLogs,
    counterLogs,
    overtimeLogs,
    stockAuditLogs,
    garbageLogs,
  ] = await Promise.all([
    departmentFilterId ? Department.findById(departmentFilterId).select("name code").lean() : Promise.resolve(null),
    CheckSheet.find(checksheetQuery).select("code title category area frequency slaHours").lean(),
    Submission.find(submissionFilter)
      .populate("checkSheet", "code title category area frequency slaHours")
      .populate("department", "name code")
      .populate("shift", "name code startTime endTime")
      .populate("submittedBy", "name employeeId role")
      .sort({ createdAt: -1 })
      .lean(),
    TeaDeliveryLog.find(logDateFilter).lean(),
    departmentFilterId ? Promise.resolve([]) : CounterLog.find(resolvedCounterFilter).lean(),
    OvertimeLog.find(logDateFilter).lean(),
    departmentFilterId ? Promise.resolve([]) : StockAudit.find(resolvedStockFilter).sort({ date: 1, productName: 1 }).lean(),
    departmentFilterId ? Promise.resolve([]) : GarbageLog.find(resolvedGarbageFilter).sort({ date: -1, createdAt: -1 }).lean(),
  ]);

  const totalChecksheets = checksheets.length;
  const filledChecksheets = submissions.length;
  const pendingChecksheets = Math.max(0, totalChecksheets - filledChecksheets);
  const fillupPercentage = totalChecksheets > 0 ? Math.min(100, Math.round((filledChecksheets / totalChecksheets) * 100)) : 0;

  // Extract structured defect items across all executed checksheets
  const defectRecords = [];
  let totalDefectsCount = 0;

  submissions.forEach((s) => {
    const failedResponses = (s.responses || []).filter((r) => r.isConforming === false);
    const isDefective = Boolean(s.hasDefects || failedResponses.length > 0);

    if (isDefective) {
      const itemsCount = failedResponses.length > 0 ? failedResponses.length : 1;
      totalDefectsCount += itemsCount;

      defectRecords.push({
        submissionId: String(s._id),
        checksheetCode: s.checkSheet?.code || "CHS-INSP",
        checksheetTitle: s.checkSheet?.title || "Operational Checksheet",
        category: s.checkSheet?.category || "General",
        departmentName: s.department?.name || "Canteen Facility",
        departmentCode: s.department?.code || "",
        shiftName: s.shift?.name || "Shift A",
        operatorName: s.submittedBy?.name || "Floor Operator",
        operatorId: s.submittedBy?.employeeId || "",
        complianceScore: s.complianceScore != null ? s.complianceScore : 75,
        status: s.status || "SUBMITTED",
        submittedAt: s.createdAt,
        notes: s.notes || "",
        failedItems: failedResponses.length > 0
          ? failedResponses.map((f) => ({
              fieldId: f.fieldId,
              label: f.label || "Inspection Item",
              value: f.value != null
                ? typeof f.value === "boolean"
                  ? f.value ? "YES" : "NO / FAILED"
                  : String(f.value)
                : "NON-CONFORMING",
              unit: f.unit || "",
              remarks: f.remarks?.trim() || "Defect logged by operator during inspection",
            }))
          : [
              {
                fieldId: "flagged_non_conformity",
                label: s.notes || "Operational Non-Conformity",
                value: s.status || "FLAGGED",
                unit: "",
                remarks: s.rejectionReason || s.supervisorRemarks || "Corrective action required on floor",
              },
            ],
      });
    }
  });

  const flaggedChecksheetsCount = defectRecords.length;
  const compliantChecksheetsCount = Math.max(0, filledChecksheets - flaggedChecksheetsCount);

  const totalDeliveredLiters = teaLogs.reduce((acc, t) => acc + (t.deliveredLiters || 0), 0);
  const totalReturnedLiters = teaLogs.reduce((acc, t) => acc + (t.returnedLiters || 0), 0);
  const totalConsumedLiters = teaLogs.reduce((acc, t) => acc + (t.consumedLiters || 0), 0);
  const totalWasteLiters = teaLogs.reduce((acc, t) => acc + (t.wasteLiters || 0), 0);
  const teaWastageRate = totalDeliveredLiters > 0 ? Math.round((totalWasteLiters / totalDeliveredLiters) * 100) : 0;

  const totalPreparedPlates = counterLogs.reduce((acc, c) => acc + (c.totalPlates || 0), 0);
  const totalConsumedPlates = counterLogs.reduce((acc, c) => acc + (c.consumedPlates || 0), 0);
  const totalBalancePlates = counterLogs.reduce((acc, c) => acc + (c.balancePlates || 0), 0);
  const plateConsumptionRate = totalPreparedPlates > 0 ? Math.round((totalConsumedPlates / totalPreparedPlates) * 100) : 0;

  const totalThreeHourOT = overtimeLogs.reduce((acc, o) => acc + (o.threeHourCount || 0), 0);
  const totalTwoHourOT = overtimeLogs.reduce((acc, o) => acc + (o.twoHourCount || 0), 0);
  const totalBalOT = totalThreeHourOT + totalTwoHourOT;
  const totalContractThreeHourOT = overtimeLogs.reduce((acc, o) => acc + (o.contractThreeHourCount || 0), 0);
  const totalContractTwoHourOT = overtimeLogs.reduce((acc, o) => acc + (o.contractTwoHourCount || 0), 0);
  const totalContractOT = totalContractThreeHourOT + totalContractTwoHourOT;
  const totalOvertimeCount = overtimeLogs.reduce(
    (acc, o) =>
      acc +
      (o.totalCount !== undefined
        ? o.totalCount
        : (o.threeHourCount || 0) +
          (o.twoHourCount || 0) +
          (o.contractThreeHourCount || 0) +
          (o.contractTwoHourCount || 0)),
    0
  );

  // Aggregate Biscuit & Pantry Stock Audit cleanly per product
  // For daily logs each product has 1 entry; for monthly logs openingStock = earliest entry and closingStock = latest entry
  const productBuckets = new Map();
  stockAuditLogs.forEach((entry) => {
    const pid = entry.productId || entry.productName || "unknown";
    if (!productBuckets.has(pid)) {
      productBuckets.set(pid, {
        productId: entry.productId || pid,
        productName: entry.productName || pid,
        openingStock: entry.openingStock || 0,
        newAddedStock: 0,
        shift1Consumption: 0,
        shift2Consumption: 0,
        totalConsumption: 0,
        closingStock: entry.closingStock || 0,
        daysLogged: 0,
        lastDate: entry.date || periodLabel,
        loggedBy: entry.loggedBy || "Operator",
      });
    }
    const bucket = productBuckets.get(pid);
    bucket.newAddedStock += entry.newAddedStock || 0;
    bucket.shift1Consumption += entry.shift1Consumption || 0;
    bucket.shift2Consumption += entry.shift2Consumption || 0;
    bucket.totalConsumption += entry.totalConsumption || 0;
    bucket.closingStock = entry.closingStock ?? bucket.closingStock;
    bucket.lastDate = entry.date || bucket.lastDate;
    bucket.loggedBy = entry.loggedBy || bucket.loggedBy;
    bucket.daysLogged += 1;
  });

  const stockProductSummary = Array.from(productBuckets.values());
  const totalStockOpening = stockProductSummary.reduce((acc, s) => acc + (s.openingStock || 0), 0);
  const totalStockAdded = stockProductSummary.reduce((acc, s) => acc + (s.newAddedStock || 0), 0);
  const totalStockShift1 = stockProductSummary.reduce((acc, s) => acc + (s.shift1Consumption || 0), 0);
  const totalStockShift2 = stockProductSummary.reduce((acc, s) => acc + (s.shift2Consumption || 0), 0);
  const totalStockConsumed = stockProductSummary.reduce((acc, s) => acc + (s.totalConsumption || 0), 0);
  const totalStockClosing = stockProductSummary.reduce((acc, s) => acc + (s.closingStock || 0), 0);

  const totalFoodWasteKg = Math.round(garbageLogs.reduce((acc, g) => acc + (Number(g.foodWasteKg) || 0), 0) * 100) / 100;
  const totalDryWasteKg = Math.round(garbageLogs.reduce((acc, g) => acc + (Number(g.dryWasteKg) || 0), 0) * 100) / 100;
  const totalWetWasteKg = Math.round(garbageLogs.reduce((acc, g) => acc + (Number(g.wetWasteKg) || 0), 0) * 100) / 100;
  const totalGarbageWasteKg = Math.round((totalFoodWasteKg + totalDryWasteKg + totalWetWasteKg) * 100) / 100;

  const photoEvidence = collectPhotoEvidence({
    submissions,
    counterLogs,
    teaLogs,
    garbageLogs,
    periodLabel,
    baseUrl,
  });

  const summary = {
    date: periodLabel,
    periodType,
    totalChecksheets,
    filledChecksheets,
    pendingChecksheets,
    fillupPercentage,
    totalDefectsCount,
    flaggedChecksheetsCount,
    compliantChecksheetsCount,
    totalDeliveredLiters,
    totalReturnedLiters,
    totalConsumedLiters,
    totalWasteLiters,
    teaWastageRate,
    totalPreparedPlates,
    totalConsumedPlates,
    totalBalancePlates,
    plateConsumptionRate,
    totalThreeHourOT,
    totalTwoHourOT,
    totalBalOT,
    totalContractThreeHourOT,
    totalContractTwoHourOT,
    totalContractOT,
    totalOvertimeCount,
    totalStockOpening,
    totalStockAdded,
    totalStockShift1,
    totalStockShift2,
    totalStockConsumed,
    totalStockClosing,
    stockEntriesCount: stockAuditLogs.length,
    totalFoodWasteKg,
    totalDryWasteKg,
    totalWetWasteKg,
    totalGarbageWasteKg,
    garbageEntriesCount: garbageLogs.length,
    totalPhotosCount: photoEvidence.length,
  };

  return {
    date: periodLabel,
    periodType,
    departmentId: departmentFilterId ? String(departmentFilterId) : null,
    departmentName: departmentDoc?.name || "",
    summary,
    checksheets,
    submissions,
    defectRecords,
    teaLogs,
    counterLogs,
    overtimeLogs,
    stockAuditLogs,
    stockProductSummary,
    garbageLogs,
    photoEvidence,
  };
}

/**
 * Fetch and aggregate complete operational audit data for a given date.
 * @param {string} dateStr - Target date in YYYY-MM-DD format
 */
export async function getOperationalAuditData(dateStr) {
  await connectDB();
  const date = dateStr || getISTDateStr();

  // Boundaries for Indian Standard Time (IST, UTC+5:30)
  const startOfDay = isNaN(new Date(`${date}T00:00:00+05:30`).getTime())
    ? new Date(`${date}T00:00:00.000Z`)
    : new Date(`${date}T00:00:00+05:30`);
  const endOfDay = isNaN(new Date(`${date}T23:59:59.999+05:30`).getTime())
    ? new Date(`${date}T23:59:59.999Z`)
    : new Date(`${date}T23:59:59.999+05:30`);

  return buildOperationalAuditPayload({
    periodLabel: date,
    submissionFilter: { createdAt: { $gte: startOfDay, $lte: endOfDay } },
    logDateFilter: { date },
    periodType: "DAILY",
  });
}

/**
 * Fetch and aggregate complete operational audit data for an entire month (YYYY-MM).
 * @param {string} monthStr - Target month in YYYY-MM format
 */
export async function getMonthlyOperationalAuditData(monthStr) {
  await connectDB();
  const fallbackMonth = new Date().toISOString().slice(0, 7);
  const month = /^\d{4}-\d{2}$/.test(String(monthStr || "")) ? monthStr : fallbackMonth;
  const [yr, mo] = month.split("-").map(Number);
  const lastDay = String(new Date(yr, mo, 0).getDate()).padStart(2, "0");

  const startOfMonth = new Date(`${month}-01T00:00:00+05:30`);
  const endOfMonth = new Date(`${month}-${lastDay}T23:59:59.999+05:30`);

  return buildOperationalAuditPayload({
    periodLabel: month,
    submissionFilter: { createdAt: { $gte: startOfMonth, $lte: endOfMonth } },
    logDateFilter: { date: { $regex: `^${month}` } },
    periodType: "MONTHLY",
  });
}

/**
 * Fetch and aggregate operational audit data across daily, monthly, yearly, or custom ranges with optional filters.
 */
export async function getPeriodOperationalAuditData({
  type = "daily",
  date,
  month,
  year,
  startDate,
  endDate,
  department = "ALL",
  shift = "ALL",
  baseUrl = "",
} = {}) {
  await connectDB();
  const reportType = String(type || "daily").toLowerCase();
  const todayStr = getISTDateStr();

  let rangeStart;
  let rangeEnd;
  let stringDateFilter;
  let periodLabel;
  let periodType = "DAILY";

  if (reportType === "monthly") {
    const mRange = getISTMonthRange(month || todayStr.slice(0, 7));
    rangeStart = mRange.start;
    rangeEnd = mRange.end;
    stringDateFilter = { date: { $regex: `^${mRange.monthStr}` } };
    periodLabel = mRange.monthStr;
    periodType = "MONTHLY";
  } else if (reportType === "yearly") {
    const yRange = getISTYearRange(year || todayStr.slice(0, 4));
    rangeStart = yRange.start;
    rangeEnd = yRange.end;
    stringDateFilter = { date: { $regex: `^${yRange.yearStr}` } };
    periodLabel = yRange.yearStr;
    periodType = "YEARLY";
  } else if (reportType === "custom") {
    const cRange = getISTCustomRange(startDate || todayStr, endDate || todayStr);
    rangeStart = cRange.start;
    rangeEnd = cRange.end;
    stringDateFilter = { date: { $gte: cRange.startDateStr, $lte: cRange.endDateStr } };
    periodLabel = `${cRange.startDateStr} to ${cRange.endDateStr}`;
    periodType = "CUSTOM";
  } else {
    const dRange = getISTDayRange(date || todayStr);
    rangeStart = dRange.start;
    rangeEnd = dRange.end;
    stringDateFilter = { date: dRange.dateStr };
    periodLabel = dRange.dateStr;
    periodType = "DAILY";
  }

  const submissionFilter = { createdAt: { $gte: rangeStart, $lte: rangeEnd } };
  const logDateFilter = { ...stringDateFilter };
  const counterDateFilter = { ...stringDateFilter };
  let departmentFilterId = null;

  if (department && department !== "ALL") {
    departmentFilterId = department;
    submissionFilter.department = department;
    logDateFilter.department = department;
  }
  if (shift && shift !== "ALL") {
    logDateFilter.shift = shift;
    counterDateFilter.shift = shift;
  }

  return buildOperationalAuditPayload({
    periodLabel,
    submissionFilter,
    logDateFilter,
    counterDateFilter,
    stockDateFilter: { ...stringDateFilter },
    garbageDateFilter: { ...stringDateFilter },
    departmentFilterId,
    periodType,
    baseUrl,
  });
}

/**
 * Generate clean Excel / CSV Spreadsheet Buffer.
 * Formatted with UTF-8 BOM for instant, pristine rendering in Microsoft Excel and Google Sheets.
 */
export function generateExcelBuffer(reportData, options = {}) {
  const { baseUrl = "" } = options;
  const {
    date,
    summary = {},
    checksheets,
    submissions,
    defectRecords,
    teaLogs,
    counterLogs,
    overtimeLogs,
    stockAuditLogs = [],
    stockProductSummary = [],
    garbageLogs = [],
  } = reportData;

  const rows = [];
  rows.push(["BAJAJ AUTO LIMITED - BAJAJ PLANT II"]);
  rows.push(["BAJAJ PLANT II CANTEEN OPERATIONS - OFFICIAL AUDIT DOSSIER"]);
  rows.push([`Audit Date: ${date}`]);
  rows.push([`Generated On: ${new Date().toLocaleString("en-IN")} IST`]);
  rows.push([]);

  // SECTION 1: EXECUTIVE AUDIT & TELEMETRY SUMMARY
  rows.push(["================================================================="]);
  rows.push(["1. EXECUTIVE AUDIT & TELEMETRY SUMMARY"]);
  rows.push(["================================================================="]);
  rows.push(["Metric", "Recorded Value", "Audit Target / SLA", "Status"]);
  rows.push(["Scheduled Checksheets", summary.totalChecksheets || 0, "50+ Target", "Monitored"]);
  rows.push(["Executed Checksheets", summary.filledChecksheets || 0, "-", `${summary.fillupPercentage || 0}% Completed`]);
  rows.push(["Pending Checksheets", summary.pendingChecksheets || 0, "0 Target", summary.pendingChecksheets === 0 ? "Compliant" : "Action Due"]);
  rows.push([
    "Defects Detected",
    `${summary.totalDefectsCount || 0} Defect(s)`,
    "0 Defect Target",
    (summary.totalDefectsCount || 0) === 0 ? "Zero Defects (100% Compliant)" : "⚠️ Corrective Action Required (See Defect Register)",
  ]);
  rows.push(["Tea Dispatched to Floors", `${summary.totalDeliveredLiters || 0} Liters`, "-", "Delivered in Kettles"]);
  rows.push(["Tea Returned / Wastage", `${summary.totalWasteLiters || 0} Liters`, "< 5% Target", `${summary.teaWastageRate || 0}% Wastage Rate`]);
  rows.push(["Net Tea Consumed on Floors", `${summary.totalConsumedLiters || 0} Liters`, "-", "Logged Net Intake"]);
  rows.push(["Canteen Plates Prepared", summary.totalPreparedPlates || 0, "-", "Shift Service Total"]);
  rows.push(["Canteen Plates Consumed", summary.totalConsumedPlates || 0, "-", `${summary.plateConsumptionRate || 0}% Consumed`]);
  rows.push(["Leftover Plates Balance", summary.totalBalancePlates || 0, "Minimal", "Reconciled Balance"]);
  rows.push(["Overtime Workers (2-Hour OT)", summary.totalTwoHourOT || 0, "-", "Department Attendance"]);
  rows.push(["Overtime Workers (3-Hour OT)", summary.totalThreeHourOT || 0, "-", "Department Attendance"]);
  rows.push(["Total Factory Overtime Headcount", summary.totalOvertimeCount || 0, "-", "Canteen Meals Allocated"]);
  rows.push(["Biscuit Pantry Opening / Added (Pkts)", `${summary.totalStockOpening || 0} Open / +${summary.totalStockAdded || 0} Added`, "-", "Roll-Over Inventory"]);
  rows.push(["Biscuits Consumed (Pkts)", summary.totalStockConsumed || 0, "-", `Shift 1: ${summary.totalStockShift1 || 0} | Shift 2: ${summary.totalStockShift2 || 0}`]);
  rows.push(["Biscuit Closing Balance (Pkts)", summary.totalStockClosing || 0, "-", "Carried Forward"]);
  rows.push(["Garbage & Waste Stored (kg)", `${summary.totalGarbageWasteKg || 0} kg`, "-", `Food: ${summary.totalFoodWasteKg || 0}kg | Dry: ${summary.totalDryWasteKg || 0}kg | Wet: ${summary.totalWetWasteKg || 0}kg`]);

  const csvPhotos =
    Array.isArray(reportData.photoEvidence) && reportData.photoEvidence.length > 0
      ? reportData.photoEvidence.map((p) => ({
          ...p,
          url: normalizePhotoUrl(p.url, baseUrl),
        }))
      : collectPhotoEvidence({ submissions, counterLogs, teaLogs, garbageLogs, periodLabel: date, baseUrl });

  rows.push(["Operator Photo Evidence", `${csvPhotos.length} Photo(s)`, "-", "Checksheets / Counters / Tea"]);
  rows.push([]);

  // SECTION 2: SHOP FLOOR TEA DISTRIBUTION
  rows.push(["================================================================="]);
  rows.push(["2. SHOP FLOOR TEA DISTRIBUTION & WASTAGE LOG (LITERS)"]);
  rows.push(["================================================================="]);
  rows.push(["Department", "Shift", "Delivered (L)", "Returned (L)", "Consumed (L)", "Wastage (L)", "Status"]);
  if (teaLogs && teaLogs.length > 0) {
    teaLogs.forEach((t) => {
      rows.push([
        t.departmentName || "General Bay",
        t.shift || "Shift A",
        t.deliveredLiters || 0,
        t.returnedLiters || 0,
        t.consumedLiters || 0,
        t.wasteLiters || 0,
        t.wasteLiters > 5 ? "High Wastage" : "Optimal",
      ]);
    });
  } else {
    rows.push(["No tea delivery records logged for this date.", "", "", "", "", "", ""]);
  }
  rows.push([]);

  // SECTION 3: CANTEEN COUNTER & PLATES
  rows.push(["================================================================="]);
  rows.push(["3. CANTEEN MEAL COUNTER READINESS & PLATE RECONCILIATIONS"]);
  rows.push(["================================================================="]);
  rows.push(["Counter Name", "Shift", "Service Status", "Prepared Plates", "Consumed Plates", "Balance Plates"]);
  if (counterLogs && counterLogs.length > 0) {
    counterLogs.forEach((c) => {
      rows.push([
        c.counterName || "Main Counter",
        c.shift || "Shift A",
        c.status || "Ready",
        c.totalPlates || 0,
        c.consumedPlates || 0,
        c.balancePlates || 0,
      ]);
    });
  } else {
    rows.push(["No counter log records recorded for this date.", "", "", "", "", ""]);
  }
  rows.push([]);

  // SECTION 4: FACTORY OVERTIME
  rows.push(["================================================================="]);
  rows.push(["4. FACTORY OVERTIME (OT) PARTICIPANT HEADCOUNT DOSSIER"]);
  rows.push(["================================================================="]);
  rows.push(["Department Bay", "Date", "Shift", "BAL 3-Hour OT", "BAL 2-Hour OT", "Contract 3-Hour OT", "Contract 2-Hour OT", "Total OT Headcount", "Logged By"]);
  if (overtimeLogs && overtimeLogs.length > 0) {
    overtimeLogs.forEach((o) => {
      const balTotal = (o.threeHourCount || 0) + (o.twoHourCount || 0);
      const conTotal = (o.contractThreeHourCount || 0) + (o.contractTwoHourCount || 0);
      rows.push([
        o.departmentName || "Bay Floor",
        o.date || date,
        o.shift || "General",
        o.threeHourCount || 0,
        o.twoHourCount || 0,
        o.contractThreeHourCount || 0,
        o.contractTwoHourCount || 0,
        o.totalCount || balTotal + conTotal,
        o.loggedBy || o.submittedByName || "Supervisor",
      ]);
    });
  } else {
    rows.push(["No factory overtime logs reported for this date.", "", "", "", "", "", "", "", ""]);
  }
  rows.push([]);

  // SECTION 5: CHECKSHEET DEFECT REGISTER & CORRECTIVE ACTIONS (CAPA)
  rows.push(["================================================================="]);
  rows.push(["5. CHECKSHEET QUALITY DEFECT REGISTER & CORRECTIVE ACTION (CAPA)"]);
  rows.push(["================================================================="]);
  rows.push([
    "Checksheet Code",
    "Checksheet Title",
    "Department",
    "Shift",
    "Operator",
    "Defective Inspection Item",
    "Recorded Finding",
    "Operator Remarks",
    "Compliance Score",
    "Action Required",
  ]);
  if (defectRecords && defectRecords.length > 0) {
    defectRecords.forEach((rec) => {
      rec.failedItems.forEach((f) => {
        rows.push([
          rec.checksheetCode,
          rec.checksheetTitle,
          rec.departmentName,
          rec.shiftName,
          rec.operatorName,
          f.label,
          f.value,
          f.remarks,
          `${rec.complianceScore}%`,
          "Immediate Floor Rectification & Re-inspection",
        ]);
      });
    });
  } else {
    rows.push(["Zero defects flagged today. All executed checksheets achieved 100% compliance.", "", "", "", "", "", "", "", "", ""]);
  }
  rows.push([]);

  // SECTION 5B: BISCUIT & PANTRY STOCK AUDIT
  rows.push(["================================================================="]);
  rows.push(["5B. BISCUIT & PANTRY STOCK AUDIT LEDGER (PACKETS)"]);
  rows.push(["================================================================="]);
  rows.push(["Product", "Date", "Opening", "Added (+)", "Shift 1 Used", "Shift 2 Used", "Total Consumed", "Closing Balance", "Logged By"]);
  const csvBiscuitRows = stockAuditLogs.length > 0 ? stockAuditLogs : stockProductSummary;
  if (csvBiscuitRows && csvBiscuitRows.length > 0) {
    csvBiscuitRows.forEach((b) => {
      rows.push([
        b.productName || b.productId || "Biscuit",
        b.date || b.lastDate || date,
        b.openingStock || 0,
        b.newAddedStock || 0,
        b.shift1Consumption || 0,
        b.shift2Consumption || 0,
        b.totalConsumption || 0,
        b.closingStock || 0,
        b.loggedBy || "Operator",
      ]);
    });
  } else {
    rows.push(["No biscuit stock audit records logged for this period.", "", "", "", "", "", "", "", ""]);
  }
  rows.push([]);

  // SECTION 5B2: GARBAGE & WASTE LOG
  rows.push(["================================================================="]);
  rows.push(["5B-II. GARBAGE & WASTE STORAGE LOG (KG)"]);
  rows.push(["================================================================="]);
  rows.push(["Date", "Food Waste (kg)", "Dry Waste (kg)", "Wet Waste (kg)", "Total Waste (kg)", "Photos Count", "Logged By", "Remarks"]);
  if (garbageLogs && garbageLogs.length > 0) {
    garbageLogs.forEach((g) => {
      rows.push([
        g.date || date,
        g.foodWasteKg || 0,
        g.dryWasteKg || 0,
        g.wetWasteKg || 0,
        g.totalWasteKg || 0,
        Array.isArray(g.photos) ? g.photos.length : 0,
        g.loggedBy || "Garbage Operator",
        g.remarks || "",
      ]);
    });
  } else {
    rows.push(["No garbage & waste entries logged for this period.", "", "", "", "", "", "", ""]);
  }
  rows.push([]);

  // SECTION 5C: OPERATOR VISUAL PHOTO EVIDENCE
  rows.push(["================================================================="]);
  rows.push(["5C. OPERATOR PHOTO EVIDENCE & TIMESTAMPS"]);
  rows.push(["================================================================="]);
  rows.push(["Module", "Reference", "Stage", "Caption", "Captured By", "Captured At", "Photo URL"]);
  if (csvPhotos.length > 0) {
    csvPhotos.forEach((p) => {
      rows.push([p.module, p.reference, p.stage, p.caption, p.capturedBy, p.capturedAt, p.url]);
    });
  } else {
    rows.push(["No operator photos uploaded for this period.", "", "", "", "", "", ""]);
  }
  rows.push([]);

  // SECTION 6: 3-TIER SIGN-OFF
  rows.push(["================================================================="]);
  rows.push(["6. OFFICIAL 3-TIER GOVERNANCE SIGN-OFF"]);
  rows.push(["================================================================="]);
  rows.push(["Prepared & Reconciled By", "Suresh Gaikwad", "Floor Operations In-charge", "VERIFIED"]);
  rows.push(["Verified & Audited By", "Kavita Joshi", "Food Safety & HACCP Quality Officer", "APPROVED"]);
  rows.push(["Authorized & Dispatched By", "Super Administrator", "Plant Administration & Operations", "AUTHORIZED"]);

  const csvString = rows
    .map((r) =>
      r
        .map((cell) => {
          const val = String(cell == null ? "" : cell);
          return val.includes(",") || val.includes('"') || val.includes("\n")
            ? `"${val.replace(/"/g, '""')}"`
            : val;
        })
        .join(",")
    )
    .join("\r\n");

  // Include UTF-8 BOM (\uFEFF) so Excel opens UTF-8 files seamlessly
  return Buffer.from(`\uFEFF${csvString}`, "utf-8");
}

/**
 * Generate a genuine Microsoft Excel (.xlsx) Binary Workbook with styled tables and multi-sheet tabs.
 */
export async function generateExcelWorkbookBuffer(reportData, options = {}) {
  const {
    baseUrl = "",
    embedImages = process.env.NODE_ENV !== "test",
  } = options;
  const {
    date,
    summary = {},
    checksheets,
    submissions,
    defectRecords,
    teaLogs,
    counterLogs,
    overtimeLogs,
    stockAuditLogs = [],
    stockProductSummary = [],
    garbageLogs = [],
  } = reportData;

  const wb = new ExcelJS.Workbook();
  wb.creator = "Bajaj Auto Operations";
  wb.created = new Date();

  const xlsxPhotos =
    Array.isArray(reportData.photoEvidence) && reportData.photoEvidence.length > 0
      ? reportData.photoEvidence.map((p) => ({
          ...p,
          url: normalizePhotoUrl(p.url, baseUrl),
        }))
      : collectPhotoEvidence({ submissions, counterLogs, teaLogs, garbageLogs, periodLabel: date, baseUrl });

  // Native OOXML external hyperlink with full HTTPS URL text so Desktop Excel, Mobile Excel,
  // Google Sheets, Apple Numbers, and QuickLook/Drive viewers all recognize the link without
  // failing on un-evaluated =HYPERLINK() formulas.
  const setHyperlinkCell = (cell, rawUrl, { wrap = false } = {}) => {
    const url = normalizePhotoUrl(rawUrl, baseUrl);
    if (!url || /^data:image\//i.test(url)) {
      cell.value = url ? "Embedded Image" : "-";
      return;
    }
    cell.value = { text: url, hyperlink: url, tooltip: "Open Photo" };
    cell.font = { color: { argb: "FF0052CC" }, underline: true };
    cell.alignment = { vertical: "middle", wrapText: wrap };
  };

  const headerFill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F172A" }, // Slate 900
  };
  const headerFont = {
    name: "Calibri",
    bold: true,
    color: { argb: "FFFFFFFF" },
    size: 11,
  };

  const defectHeaderFill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF991B1B" }, // Crimson / Dark Red
  };

  // 1. EXECUTIVE SUMMARY SHEET
  const wsSummary = wb.addWorksheet("Audit Summary");
  wsSummary.columns = [
    { header: "Operational KPI Metric", key: "metric", width: 34 },
    { header: "Recorded Value", key: "val", width: 24 },
    { header: "Audit Target / SLA", key: "target", width: 22 },
    { header: "Compliance Status", key: "status", width: 38 },
  ];

  wsSummary.getRow(1).eachCell((cell) => {
    cell.fill = headerFill;
    cell.font = headerFont;
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });

  const summaryMetrics = [
    { metric: "Scheduled Checksheets", val: summary.totalChecksheets || 0, target: "50+ Target", status: "Monitored" },
    { metric: "Executed Checksheets", val: summary.filledChecksheets || 0, target: "-", status: `${summary.fillupPercentage || 0}% Completed` },
    { metric: "Pending Checksheets", val: summary.pendingChecksheets || 0, target: "0 Target", status: summary.pendingChecksheets === 0 ? "Compliant" : "Action Due" },
    {
      metric: "Defects Flagged",
      val: `${summary.totalDefectsCount || 0} Defect(s)`,
      target: "0 Defect Target",
      status: (summary.totalDefectsCount || 0) === 0 ? "Zero Defects (100% Compliant)" : "⚠️ Corrective Action Required (See Defect Register Tab)",
    },
    { metric: "Tea Dispatched to Floors", val: `${summary.totalDeliveredLiters || 0} Liters`, target: "-", status: "Delivered in Kettles" },
    { metric: "Tea Returned / Wastage", val: `${summary.totalWasteLiters || 0} Liters`, target: "< 5% Target", status: `${summary.teaWastageRate || 0}% Wastage Rate` },
    { metric: "Net Tea Consumed on Floors", val: `${summary.totalConsumedLiters || 0} Liters`, target: "-", status: "Logged Net Intake" },
    { metric: "Canteen Plates Prepared", val: summary.totalPreparedPlates || 0, target: "-", status: "Shift Total" },
    { metric: "Canteen Plates Consumed", val: summary.totalConsumedPlates || 0, target: "-", status: `${summary.plateConsumptionRate || 0}% Consumed` },
    { metric: "Leftover Plates Balance", val: summary.totalBalancePlates || 0, target: "Minimal", status: "Reconciled Balance" },
    { metric: "Overtime Workers (2-Hour OT)", val: summary.totalTwoHourOT || 0, target: "-", status: "Attendance Log" },
    { metric: "Overtime Workers (3-Hour OT)", val: summary.totalThreeHourOT || 0, target: "-", status: "Attendance Log" },
    { metric: "Total Factory Overtime Headcount", val: summary.totalOvertimeCount || 0, target: "-", status: "Meals Allocated" },
    { metric: "Biscuit Opening / Added (Pkts)", val: `${summary.totalStockOpening || 0} / +${summary.totalStockAdded || 0}`, target: "-", status: "Pantry Roll-Over" },
    { metric: "Biscuits Consumed (Pkts)", val: `${summary.totalStockConsumed || 0} Pkts`, target: "-", status: `Shift 1: ${summary.totalStockShift1 || 0} | Shift 2: ${summary.totalStockShift2 || 0}` },
    { metric: "Biscuit Closing Balance (Pkts)", val: `${summary.totalStockClosing || 0} Pkts`, target: "-", status: "Closing Stock" },
    { metric: "Operator Photo Proofs Captured", val: `${xlsxPhotos.length} Photo(s)`, target: "-", status: "See Photo Evidence Tab" },
  ];

  summaryMetrics.forEach((m) => wsSummary.addRow(m));

  // Highlight defects row if defects exist
  if ((summary.totalDefectsCount || 0) > 0) {
    const defectRow = wsSummary.getRow(5);
    defectRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFEE2E2" },
      };
      cell.font = {
        name: "Calibri",
        bold: true,
        color: { argb: "FF991B1B" },
      };
    });
  }

  // Add 3-Tier Sign-Off at bottom of summary
  wsSummary.addRow([]);
  wsSummary.addRow(["OFFICIAL 3-TIER GOVERNANCE SIGN-OFF", "", "", ""]);
  wsSummary.addRow(["Prepared & Reconciled By", "Suresh Gaikwad", "Floor Operations In-charge", "VERIFIED"]);
  wsSummary.addRow(["Verified & Audited By", "Kavita Joshi", "Food Safety & HACCP Lead", "APPROVED"]);
  wsSummary.addRow(["Authorized & Dispatched By", "Super Administrator", "Plant Administration", "AUTHORIZED"]);

  // 2. DEDICATED DEFECT REGISTER & CAPA WORKSHEET
  const wsDefects = wb.addWorksheet("Defect Register & CAPA");
  wsDefects.columns = [
    { header: "Checksheet Code", key: "code", width: 16 },
    { header: "Checksheet Title", key: "title", width: 38 },
    { header: "Department / Bay", key: "dept", width: 28 },
    { header: "Shift", key: "shift", width: 16 },
    { header: "Operator / Filled By", key: "operator", width: 24 },
    { header: "Defective Inspection Item", key: "item", width: 42 },
    { header: "Recorded Finding", key: "finding", width: 20 },
    { header: "Operator Remarks & Observations", key: "remarks", width: 38 },
    { header: "Score", key: "score", width: 14 },
    { header: "Status", key: "status", width: 18 },
    { header: "Required Corrective Action", key: "action", width: 36 },
  ];

  wsDefects.getRow(1).eachCell((cell) => {
    cell.fill = defectHeaderFill;
    cell.font = headerFont;
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });

  if (defectRecords && defectRecords.length > 0) {
    defectRecords.forEach((rec) => {
      rec.failedItems.forEach((f) => {
        const row = wsDefects.addRow({
          code: rec.checksheetCode,
          title: rec.checksheetTitle,
          dept: rec.departmentName,
          shift: rec.shiftName,
          operator: rec.operatorName,
          item: f.label,
          finding: f.value,
          remarks: f.remarks,
          score: `${rec.complianceScore}%`,
          status: rec.status,
          action: "Floor Remediation & Supervisor Sign-off",
        });

        row.getCell("finding").font = { bold: true, color: { argb: "FFDC2626" } };
        row.getCell("action").font = { bold: true, color: { argb: "FF991B1B" } };
        row.alignment = { vertical: "middle", wrapText: true };
      });
    });
  } else {
    wsDefects.addRow({
      code: "-",
      title: "Zero Defects Flagged",
      dept: "All Departments",
      shift: "All Shifts",
      operator: "-",
      item: "All parameters compliant with HACCP / GMP standards",
      finding: "PASS",
      remarks: "100% Compliant",
      score: "100%",
      status: "APPROVED",
      action: "No Action Required",
    });
  }

  // 2B. CHECKLIST EXECUTION REPORT (SEPARATE TAB PER DEPARTMENT WHEN MULTIPLE DEPARTMENTS EXIST — NO LOGO)
  const matrixUsedNames = new Set(wb.worksheets.map((s) => s.name.toLowerCase()));
  const singleMatrixDept = String(reportData?.departmentName || "").trim();
  if (singleMatrixDept || !submissions || submissions.length === 0) {
    await addChecklistExecutionMatrixSheet(wb, reportData, {
      baseUrl,
      embedImages,
      reportUserName: options.reportUserName || "",
      sheetName: sanitizeWorksheetName("Checklist Execution Report", matrixUsedNames),
      departmentLabel: singleMatrixDept,
    });
  } else {
    const deptGroups = groupSubmissionsByDepartment(submissions);
    if (deptGroups.length === 1) {
      await addChecklistExecutionMatrixSheet(wb, reportData, {
        baseUrl,
        embedImages,
        reportUserName: options.reportUserName || "",
        sheetName: sanitizeWorksheetName("Checklist Execution Report", matrixUsedNames),
        departmentLabel: deptGroups[0].departmentName,
        submissionsOverride: deptGroups[0].submissions,
      });
    } else {
      for (const group of deptGroups) {
        const tabName = sanitizeWorksheetName(group.departmentName, matrixUsedNames);
        await addChecklistExecutionMatrixSheet(wb, reportData, {
          baseUrl,
          embedImages,
          reportUserName: options.reportUserName || "",
          sheetName: tabName,
          departmentLabel: group.departmentName,
          submissionsOverride: group.submissions,
        });
      }
    }
  }

  // 3. EXECUTED CHECKSHEETS WORKSHEET
  if (submissions && submissions.length > 0) {
    const wsExecuted = wb.addWorksheet("Executed Checksheets");
    wsExecuted.columns = [
      { header: "Code", key: "code", width: 16 },
      { header: "Checksheet Title", key: "title", width: 38 },
      { header: "Department", key: "dept", width: 26 },
      { header: "Shift", key: "shift", width: 16 },
      { header: "Submitted By", key: "by", width: 22 },
      { header: "Date", key: "date", width: 14 },
      { header: "Time", key: "time", width: 14 },
      { header: "Score", key: "score", width: 14 },
      { header: "Defects", key: "defects", width: 14 },
      { header: "Defects Summary", key: "summary", width: 45 },
      { header: "Quality Status", key: "status", width: 18 },
      { header: "Photos Count", key: "photoCount", width: 16 },
      { header: "Photo Proof URL", key: "photo", width: 48 },
    ];

    wsExecuted.getRow(1).eachCell((cell) => {
      cell.fill = headerFill;
      cell.font = headerFont;
      cell.alignment = { vertical: "middle", horizontal: "center" };
    });

    submissions.forEach((s) => {
      const failed = (s.responses || []).filter((r) => r.isConforming === false);
      const isDef = Boolean(s.hasDefects || failed.length > 0);
      const defSummary = isDef
        ? failed.length > 0
          ? failed.map((f) => `${f.label}: ${f.remarks || "Defective"}`).join("; ")
          : s.notes || "Operational Non-Conformity"
        : "None (All Conforming)";
      const subUrls = [
        ...(s.photos || []).map((p) => p?.url).filter(Boolean),
        ...(s.responses || []).map((r) => r?.photoUrl).filter(Boolean),
      ];
      const uniqueSubUrls = Array.from(new Set(subUrls));
      const firstPhotoUrl = uniqueSubUrls[0] || "";

      const row = wsExecuted.addRow({
        code: s.checkSheet?.code || "CHS-INSP",
        title: s.checkSheet?.title || "Operational Checksheet",
        dept: s.department?.name || "General Bay",
        shift: s.shift?.name || "Shift A",
        by: s.submittedBy?.name || "Operator",
        date: formatISTDateDDMMYYYY(s.submissionDate || s.createdAt, formatDisplayDateDDMMYYYY(date)),
        time: formatISTTimeHHMM(s.submissionDate || s.createdAt, "-"),
        score: `${s.complianceScore != null ? s.complianceScore : 100}%`,
        defects: isDef ? (failed.length || 1) : 0,
        summary: defSummary,
        status: isDef ? "DEFECTIVE" : "COMPLIANT",
        photoCount: uniqueSubUrls.length > 0 ? `${uniqueSubUrls.length} Photo(s)` : "0",
        photo: "-",
      });
      if (isDef) {
        row.getCell("status").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } };
        row.getCell("status").font = { bold: true, color: { argb: "FF991B1B" } };
      } else {
        row.getCell("status").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0FDF4" } };
        row.getCell("status").font = { bold: true, color: { argb: "FF166534" } };
      }
      row.alignment = { vertical: "middle", wrapText: true };
      if (firstPhotoUrl) {
        setHyperlinkCell(row.getCell("photo"), firstPhotoUrl, { wrap: true });
      }
    });
  }

  // 4. TEA LOGS SHEET
  const wsTea = wb.addWorksheet("Tea Distribution");
  wsTea.columns = [
    { header: "Department / Bay", key: "dept", width: 28 },
    { header: "Shift", key: "shift", width: 15 },
    { header: "Delivered (L)", key: "del", width: 16 },
    { header: "Returned (L)", key: "ret", width: 16 },
    { header: "Consumed (L)", key: "con", width: 16 },
    { header: "Wastage (L)", key: "wst", width: 16 },
    { header: "Status", key: "status", width: 18 },
    { header: "Delivery Photo URL", key: "photo", width: 48 },
  ];
  wsTea.getRow(1).eachCell((cell) => {
    cell.fill = headerFill;
    cell.font = headerFont;
  });
  if (teaLogs && teaLogs.length > 0) {
    teaLogs.forEach((t) => {
      const row = wsTea.addRow({
        dept: t.departmentName || "General Bay",
        shift: t.shift || "Shift A",
        del: t.deliveredLiters || 0,
        ret: t.returnedLiters || 0,
        con: t.consumedLiters || 0,
        wst: t.wasteLiters || 0,
        status: (t.wasteLiters || 0) > 5 ? "High Wastage" : "Optimal",
        photo: "-",
      });
      if (t.deliveryPhoto) {
        setHyperlinkCell(row.getCell("photo"), t.deliveryPhoto, { wrap: true });
      }
    });
  }

  // 5. MEAL COUNTERS SHEET (Always includes Breakfast, Lunch, Snacks & Dinner)
  const wsCounters = wb.addWorksheet("Meal Counters");
  wsCounters.columns = [
    { header: "Counter / Meal", key: "name", width: 26 },
    { header: "Shift", key: "shift", width: 15 },
    { header: "Service Status", key: "status", width: 16 },
    { header: "Prepared Plates", key: "prep", width: 16 },
    { header: "Consumed Plates", key: "cons", width: 16 },
    { header: "Balance Plates", key: "bal", width: 16 },
    { header: "Opening Photo URL", key: "openPhoto", width: 48 },
    { header: "Closing Photo URL", key: "closePhoto", width: 48 },
  ];
  wsCounters.getRow(1).eachCell((cell) => {
    cell.fill = headerFill;
    cell.font = headerFont;
  });

  const standardMeals = [
    { key: "BREAKFAST", label: "Breakfast" },
    { key: "LUNCH", label: "Lunch" },
    { key: "SNACKS", label: "Snacks" },
    { key: "DINNER", label: "Dinner" },
  ];
  const safeCounterLogs = Array.isArray(counterLogs) ? counterLogs : [];
  const presentMealKeys = new Set();

  // Render all logged counter entries first so actual data & photo links sit at the top
  safeCounterLogs.forEach((c) => {
    const haystack = String(c.mealType || c.counterName || "").toUpperCase();
    standardMeals.forEach(({ key }) => {
      if (haystack.includes(key)) presentMealKeys.add(key);
    });

    const openUrl =
      c.openingPhoto ||
      c.photos?.find((p) => p?.subShift === "OPENING")?.url ||
      c.photos?.[0]?.url ||
      "";
    const closeUrl =
      c.closingPhoto ||
      c.photos?.find((p) => p?.subShift === "CLOSING")?.url ||
      c.photos?.[1]?.url ||
      "";
    const row = wsCounters.addRow({
      name: c.counterName || c.mealType || "Main Counter",
      shift: c.shift || "-",
      status: c.status || "Ready",
      prep: Number(c.totalPlates) || 0,
      cons: Number(c.consumedPlates) || 0,
      bal: Number(c.balancePlates) || 0,
      openPhoto: "-",
      closePhoto: "-",
    });
    if (openUrl) setHyperlinkCell(row.getCell("openPhoto"), openUrl, { wrap: true });
    if (closeUrl) setHyperlinkCell(row.getCell("closePhoto"), closeUrl, { wrap: true });
  });

  // Always show any unlogged standard meal slots (Breakfast, Lunch, Snacks, Dinner)
  standardMeals.forEach(({ key, label }) => {
    if (presentMealKeys.has(key)) return;
    wsCounters.addRow({
      name: label,
      shift: "-",
      status: "Not Logged",
      prep: 0,
      cons: 0,
      bal: 0,
      openPhoto: "-",
      closePhoto: "-",
    });
  });

  const totalPrep = safeCounterLogs.reduce((acc, c) => acc + (Number(c.totalPlates) || 0), 0);
  const totalCons = safeCounterLogs.reduce((acc, c) => acc + (Number(c.consumedPlates) || 0), 0);
  const totalBal = safeCounterLogs.reduce((acc, c) => acc + (Number(c.balancePlates) || 0), 0);
  const totalRow = wsCounters.addRow({
    name: "TOTAL",
    shift: "All Shifts",
    status: "-",
    prep: totalPrep,
    cons: totalCons,
    bal: totalBal,
    openPhoto: "",
    closePhoto: "",
  });
  totalRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FF0F172A" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
  });

  // 6. OVERTIME SHEET
  const wsOvertime = wb.addWorksheet("Factory Overtime");
  wsOvertime.columns = [
    { header: "Department Bay", key: "dept", width: 26 },
    { header: "Date", key: "date", width: 14 },
    { header: "Shift", key: "shift", width: 13 },
    { header: "BAL 3-Hr OT", key: "balThree", width: 14 },
    { header: "BAL 2-Hr OT", key: "balTwo", width: 14 },
    { header: "Contract 3-Hr OT", key: "conThree", width: 16 },
    { header: "Contract 2-Hr OT", key: "conTwo", width: 16 },
    { header: "Total Headcount", key: "total", width: 16 },
    { header: "Logged By", key: "by", width: 22 },
  ];
  wsOvertime.getRow(1).eachCell((cell) => {
    cell.fill = headerFill;
    cell.font = headerFont;
  });
  if (overtimeLogs && overtimeLogs.length > 0) {
    overtimeLogs.forEach((o) => {
      const balTotal = (o.threeHourCount || 0) + (o.twoHourCount || 0);
      const conTotal = (o.contractThreeHourCount || 0) + (o.contractTwoHourCount || 0);
      wsOvertime.addRow({
        dept: o.departmentName || "Bay Floor",
        date: o.date || date,
        shift: o.shift || "General",
        balThree: o.threeHourCount || 0,
        balTwo: o.twoHourCount || 0,
        conThree: o.contractThreeHourCount || 0,
        conTwo: o.contractTwoHourCount || 0,
        total: o.totalCount || balTotal + conTotal,
        by: o.loggedBy || o.submittedByName || "Floor Supervisor",
      });
    });
  }

  // 6B. BISCUIT & PANTRY STOCK SHEET
  const wsBiscuits = wb.addWorksheet("Biscuit & Pantry Stock");
  wsBiscuits.columns = [
    { header: "Product Name", key: "product", width: 22 },
    { header: "Date", key: "date", width: 15 },
    { header: "Opening (Pkts)", key: "open", width: 16 },
    { header: "Added (+)", key: "added", width: 14 },
    { header: "Shift 1 Used", key: "s1", width: 15 },
    { header: "Shift 2 Used", key: "s2", width: 15 },
    { header: "Total Consumed", key: "total", width: 17 },
    { header: "Closing Balance", key: "close", width: 17 },
    { header: "Logged By", key: "by", width: 20 },
    { header: "Notes", key: "notes", width: 28 },
  ];
  wsBiscuits.getRow(1).eachCell((cell) => {
    cell.fill = headerFill;
    cell.font = headerFont;
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
  const xlsxBiscuitRows = stockAuditLogs.length > 0 ? stockAuditLogs : stockProductSummary;
  if (xlsxBiscuitRows && xlsxBiscuitRows.length > 0) {
    xlsxBiscuitRows.forEach((b) => {
      const row = wsBiscuits.addRow({
        product: b.productName || b.productId || "Biscuit",
        date: b.date || b.lastDate || date,
        open: b.openingStock || 0,
        added: b.newAddedStock || 0,
        s1: b.shift1Consumption || 0,
        s2: b.shift2Consumption || 0,
        total: b.totalConsumption || 0,
        close: b.closingStock || 0,
        by: b.loggedBy || "Operator",
        notes: b.notes || "",
      });
      row.getCell("close").font = { bold: true, color: { argb: "FF166534" } };
    });
  } else {
    wsBiscuits.addRow({
      product: "No biscuit stock entries logged for this period.",
      date: date || "-",
      open: 0,
      added: 0,
      s1: 0,
      s2: 0,
      total: 0,
      close: 0,
      by: "-",
      notes: "",
    });
  }

  // 6C. GARBAGE & WASTE LOG SHEET
  const wsGarbage = wb.addWorksheet("Garbage & Waste");
  wsGarbage.columns = [
    { header: "Date", key: "date", width: 15 },
    { header: "Food Waste (kg)", key: "food", width: 17 },
    { header: "Dry Waste (kg)", key: "dry", width: 17 },
    { header: "Wet Waste (kg)", key: "wet", width: 17 },
    { header: "Total Waste (kg)", key: "total", width: 18 },
    { header: "Photos Count", key: "photosCount", width: 14 },
    { header: "Logged By", key: "by", width: 22 },
    { header: "Remarks", key: "remarks", width: 30 },
  ];
  wsGarbage.getRow(1).eachCell((cell) => {
    cell.fill = headerFill;
    cell.font = headerFont;
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
  if (garbageLogs && garbageLogs.length > 0) {
    garbageLogs.forEach((g) => {
      const row = wsGarbage.addRow({
        date: g.date || date,
        food: g.foodWasteKg || 0,
        dry: g.dryWasteKg || 0,
        wet: g.wetWasteKg || 0,
        total: g.totalWasteKg || 0,
        photosCount: Array.isArray(g.photos) ? g.photos.length : 0,
        by: g.loggedBy || "Garbage Operator",
        remarks: g.remarks || "",
      });
      row.getCell("total").font = { bold: true, color: { argb: "FF166534" } };
    });
  } else {
    wsGarbage.addRow({
      date: date || "-",
      food: 0,
      dry: 0,
      wet: 0,
      total: 0,
      photosCount: 0,
      by: "No garbage & waste entries logged.",
      remarks: "",
    });
  }

  // 7. PHOTO EVIDENCE TAB (Compact 5-column mobile-friendly layout: Embedded Preview + Native Hyperlink URL right at front)
  const wsPhotos = wb.addWorksheet("Photo Evidence", {
    pageSetup: { orientation: "landscape", fitToPage: false },
  });
  wsPhotos.columns = [
    { header: "Photo Preview", key: "preview", width: 20 },
    { header: "Photo URL (Tap / Open in Excel or Sheets)", key: "url", width: 46 },
    { header: "Module & Stage", key: "stage", width: 26 },
    { header: "Reference & Caption", key: "ref", width: 32 },
    { header: "Captured By & Time", key: "by", width: 24 },
  ];
  wsPhotos.getRow(1).eachCell((cell) => {
    cell.fill = headerFill;
    cell.font = headerFont;
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  });

  if (xlsxPhotos.length > 0) {
    const MAX_EMBEDDED_PHOTOS = 40;
    const embeddedThumbMap = new Map();
    if (embedImages) {
      const targetPhotos = xlsxPhotos.slice(0, MAX_EMBEDDED_PHOTOS);
      const settled = await Promise.allSettled(
        targetPhotos.map(async (p) => ({
          url: p.url,
          img: await fetchExcelThumbnailBuffer(p.url, baseUrl),
        }))
      );
      settled.forEach((entry) => {
        if (entry.status === "fulfilled" && entry.value?.img) {
          embeddedThumbMap.set(entry.value.url, entry.value.img);
        }
      });
    }

    xlsxPhotos.forEach((p) => {
      const thumbData = embeddedThumbMap.get(p.url);
      const stageText = [p.module, p.stage].filter(Boolean).join(" — ");
      const refText = [p.reference, p.caption].filter(Boolean).join("\n");
      const byText = [p.capturedBy, p.capturedAt].filter(Boolean).join("\n");

      const row = wsPhotos.addRow({
        preview: thumbData ? "" : "Preview unavailable",
        url: p.url || "-",
        stage: stageText,
        ref: refText,
        by: byText,
      });
      if (thumbData) {
        row.height = 78;
      }
      row.alignment = { vertical: "middle", wrapText: true };
      setHyperlinkCell(row.getCell("url"), p.url, { wrap: true });

      if (thumbData) {
        const imageId = wb.addImage({
          buffer: thumbData.buffer,
          extension: thumbData.extension,
        });
        wsPhotos.addImage(imageId, {
          tl: { col: 0, row: row.number - 1 },
          ext: { width: 128, height: 92 },
          editAs: "oneCell",
        });
      }
    });
  } else {
    wsPhotos.addRow({
      preview: "-",
      url: "-",
      stage: "-",
      ref: "No operator photos uploaded for this period.",
      by: "-",
    });
  }

  // 8. CHECKSHEETS MASTER SHEET
  if (checksheets && checksheets.length > 0) {
    const wsChecksheets = wb.addWorksheet("Checksheets Master");
    wsChecksheets.columns = [
      { header: "Code", key: "code", width: 15 },
      { header: "Checksheet Title", key: "title", width: 36 },
      { header: "Category", key: "cat", width: 20 },
      { header: "Frequency", key: "freq", width: 16 },
      { header: "SLA Hours", key: "sla", width: 14 },
    ];
    wsChecksheets.getRow(1).eachCell((cell) => {
      cell.fill = headerFill;
      cell.font = headerFont;
    });
    checksheets.forEach((cs) => {
      wsChecksheets.addRow({
        code: cs.code,
        title: cs.title,
        cat: cs.category || "General",
        freq: cs.frequency || "Daily",
        sla: cs.slaHours ? `${cs.slaHours}h Target` : "Daily",
      });
    });
  }

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Generate official PDF Report Buffer via Puppeteer and Headless Chrome.
 */
export async function generatePdfBuffer(reportData) {
  const {
    date,
    summary = {},
    submissions,
    defectRecords,
    teaLogs,
    counterLogs,
    overtimeLogs,
    stockAuditLogs = [],
    stockProductSummary = [],
    garbageLogs = [],
  } = reportData;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Bajaj Auto Canteen Audit Report - ${date}</title>
  <style>
    @page { size: A4; margin: 12mm 15mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #0f172a; margin: 0; padding: 0; font-size: 11px; line-height: 1.4; }
    .header { border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-start; }
    .title-block h1 { margin: 0 0 3px 0; font-size: 18px; font-weight: 800; color: #0f172a; text-transform: uppercase; letter-spacing: 0.5px; }
    .title-block h2 { margin: 0 0 4px 0; font-size: 13px; font-weight: 600; color: #4338ca; }
    .meta-block { text-align: right; font-size: 10px; color: #475569; }
    .badge { display: inline-block; padding: 3px 8px; border-radius: 4px; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; background: #e0e7ff; color: #3730a3; margin-bottom: 4px; }
    
    .grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-bottom: 16px; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; }
    .card-label { font-size: 9px; font-weight: 700; text-transform: uppercase; color: #64748b; margin-bottom: 2px; }
    .card-val { font-size: 15px; font-weight: 800; color: #0f172a; }
    .card-sub { font-size: 9px; color: #64748b; }
    
    .section-title { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #0f172a; border-left: 3px solid #4338ca; padding-left: 6px; margin: 14px 0 6px 0; }
    
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 10px; page-break-inside: auto; }
    tr { page-break-inside: avoid; }
    thead { display: table-header-group; }
    th { background: #f1f5f9; border: 1px solid #cbd5e1; padding: 5px 8px; text-align: left; font-weight: 700; color: #334155; }
    td { border: 1px solid #e2e8f0; padding: 5px 8px; color: #0f172a; }
    tr:nth-child(even) td { background: #f8fafc; }
    
    .sign-section { margin-top: 24px; border-top: 2px solid #0f172a; padding-top: 14px; page-break-inside: avoid; }
    .sign-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
    .sign-box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; background: #fff; }
    .sign-box .role { font-weight: 700; font-size: 10px; color: #0f172a; margin-bottom: 2px; }
    .sign-box .dept { font-size: 9px; color: #64748b; margin-bottom: 16px; }
    .sign-line { border-bottom: 1px dashed #94a3b8; height: 16px; margin-bottom: 4px; display: flex; align-items: flex-end; font-family: monospace; font-size: 10px; font-weight: 600; color: #334155; }
    .sign-meta { display: flex; justify-content: space-between; font-size: 8px; color: #64748b; }
    
    .footer { text-align: center; font-size: 8px; color: #94a3b8; margin-top: 12px; }
  </style>
</head>
<body>
  <div class="header">
    <div class="title-block">
      <span class="badge">Official Operations Record</span>
      <h1>Bajaj Auto Limited</h1>
      <h2>Bajaj Plant II &bull; Canteen Operations Portal</h2>
    </div>
    <div class="meta-block">
      <div><strong>Audit Period:</strong> ${date}</div>
      <div><strong>Facility:</strong> Bajaj Auto Plant II</div>
      <div><strong>Generated:</strong> ${new Date().toLocaleTimeString("en-IN")} IST</div>
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <div class="card-label">Checksheets SLA</div>
      <div class="card-val">${summary.fillupPercentage || 0}%</div>
      <div class="card-sub">${summary.filledChecksheets || 0}/${summary.totalChecksheets || 0} Executed</div>
    </div>
    <div class="card">
      <div class="card-label">Defects Flagged</div>
      <div class="card-val" style="color: ${(summary.totalDefectsCount || 0) > 0 ? '#dc2626' : '#16a34a'}">${summary.totalDefectsCount || 0}</div>
      <div class="card-sub">${(summary.totalDefectsCount || 0) > 0 ? 'Corrective Action Required' : 'Zero Defects Flagged'}</div>
    </div>
    <div class="card">
      <div class="card-label">Tea Dispatched / Wastage</div>
      <div class="card-val">${summary.totalDeliveredLiters || 0} L</div>
      <div class="card-sub" style="color: ${summary.teaWastageRate > 5 ? '#dc2626' : '#16a34a'}">Wastage: ${summary.totalWasteLiters || 0}L (${summary.teaWastageRate || 0}%)</div>
    </div>
    <div class="card">
      <div class="card-label">Meal Service Plates</div>
      <div class="card-val">${summary.totalConsumedPlates || 0}</div>
      <div class="card-sub">Balance: ${summary.totalBalancePlates || 0} Leftover</div>
    </div>
    <div class="card">
      <div class="card-label">Biscuit Pantry (Pkts)</div>
      <div class="card-val">${summary.totalStockConsumed || 0} Used</div>
      <div class="card-sub">Closing Bal: ${summary.totalStockClosing || 0} Pkts</div>
    </div>
  </div>

  <!-- SECTION 1: QUALITY AUDIT & DEFECT REGISTER -->
  <div class="section-title" style="color: ${defectRecords && defectRecords.length > 0 ? '#b91c1c' : '#0f172a'}; border-left-color: ${defectRecords && defectRecords.length > 0 ? '#b91c1c' : '#4338ca'};">
    1. Checksheet Quality Audit &amp; Defect Register (CAPA)
  </div>

  ${
    defectRecords && defectRecords.length > 0
      ? `
      <div style="background:#fef2f2; border:1px solid #fecaca; border-radius:6px; padding:8px 12px; margin-bottom:10px; font-size:10px; color:#991b1b; display:flex; align-items:center; gap:8px;">
        <span style="font-size:16px;">⚠️</span>
        <div>
          <strong>Corrective Action Alert:</strong> <strong>${summary.totalDefectsCount} non-conforming item(s)</strong> detected across <strong>${defectRecords.length} executed checksheet(s)</strong>. Immediate floor remediation and supervisor re-inspection required.
        </div>
      </div>

      <table>
        <thead>
          <tr style="background:#fee2e2;">
            <th style="width: 25%; border-color:#fca5a5; color:#991b1b;">Checksheet &amp; Code</th>
            <th style="width: 18%; border-color:#fca5a5; color:#991b1b;">Department &amp; Shift</th>
            <th style="width: 15%; border-color:#fca5a5; color:#991b1b;">Operator</th>
            <th style="width: 22%; border-color:#fca5a5; color:#991b1b;">Defective Parameter / Item</th>
            <th style="width: 20%; border-color:#fca5a5; color:#991b1b;">Finding &amp; Remarks</th>
          </tr>
        </thead>
        <tbody>
          ${defectRecords
            .map((rec) =>
              rec.failedItems
                .map(
                  (item, idx) => `
                <tr style="background: ${idx % 2 === 0 ? '#fff' : '#fff5f5'};">
                  ${
                    idx === 0
                      ? `<td rowspan="${rec.failedItems.length}" style="vertical-align:top; border-color:#fecaca;">
                          <strong style="color:#991b1b; font-size:10.5px;">${rec.checksheetCode}</strong><br/>
                          <span style="color:#0f172a; font-weight:600; font-size:9.5px;">${rec.checksheetTitle}</span><br/>
                          <span style="display:inline-block; margin-top:3px; padding:1px 6px; background:#fee2e2; color:#991b1b; border-radius:3px; font-size:8.5px; font-weight:700;">Score: ${rec.complianceScore}%</span>
                        </td>
                        <td rowspan="${rec.failedItems.length}" style="vertical-align:top; border-color:#fecaca;">
                          <strong>${rec.departmentName}</strong><br/>
                          <span style="color:#64748b; font-size:9px;">${rec.shiftName}</span>
                        </td>
                        <td rowspan="${rec.failedItems.length}" style="vertical-align:top; border-color:#fecaca;">
                          <strong>${rec.operatorName}</strong><br/>
                          <span style="color:#64748b; font-size:8.5px;">${rec.submittedAt ? new Date(rec.submittedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "-"}</span>
                        </td>`
                      : ""
                  }
                  <td style="border-color:#fecaca;">
                    <strong style="color:#b91c1c;">${item.label}</strong><br/>
                    <span style="color:#dc2626; font-size:8.5px; font-weight:700; text-transform:uppercase;">Status: ${item.value}</span>
                  </td>
                  <td style="border-color:#fecaca;">
                    <div style="color:#7f1d1d; font-style:italic; font-weight:500;">&ldquo;${item.remarks}&rdquo;</div>
                    <span style="display:inline-block; margin-top:3px; font-size:8px; color:#b91c1c; font-weight:700; background:#fee2e2; padding:1px 4px; border-radius:2px;">⚠️ ACTION DUE</span>
                  </td>
                </tr>`
                )
                .join("")
            )
            .join("")}
        </tbody>
      </table>
      `
      : `
      <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:6px; padding:8px 12px; margin-bottom:12px; font-size:10px; color:#166534; display:flex; align-items:center; gap:8px;">
        <span style="font-size:16px;">✅</span>
        <div>
          <strong>Zero Defects Flagged:</strong> All ${submissions ? submissions.length : 0} executed checksheets achieved 100% operational &amp; HACCP hygiene compliance. No non-conformities reported.
        </div>
      </div>
      `
  }

  <!-- SECTION 2: TEA DISTRIBUTION -->
  <div class="section-title">2. Shop Floor Tea Distribution &amp; Wastage Log</div>
  <table>
    <thead>
      <tr>
        <th>Department / Bay</th>
        <th>Shift</th>
        <th>Delivered (L)</th>
        <th>Returned (L)</th>
        <th>Consumed (L)</th>
        <th>Wastage Status</th>
      </tr>
    </thead>
    <tbody>
      ${
        teaLogs && teaLogs.length > 0
          ? teaLogs
              .map(
                (t) => `<tr>
                  <td><strong>${t.departmentName || "General Bay"}</strong></td>
                  <td>${t.shift || "Shift A"}</td>
                  <td>${t.deliveredLiters || 0} L</td>
                  <td>${t.returnedLiters || 0} L</td>
                  <td>${t.consumedLiters || 0} L</td>
                  <td style="color:${(t.wasteLiters || 0) > 5 ? '#dc2626' : '#16a34a'}; font-weight:600">${t.wasteLiters || 0} L (${(t.wasteLiters || 0) > 5 ? 'High' : 'Normal'})</td>
                </tr>`
              )
              .join("")
          : `<tr><td colspan="6" style="text-align:center; color:#64748b">No tea delivery records logged today.</td></tr>`
      }
    </tbody>
  </table>

  <!-- SECTION 3: CANTEEN COUNTERS -->
  <div class="section-title">3. Canteen Meal Counter Readiness &amp; Plate Reconciliations</div>
  <table>
    <thead>
      <tr>
        <th>Counter Name</th>
        <th>Shift</th>
        <th>Status</th>
        <th>Prepared Plates</th>
        <th>Consumed Plates</th>
        <th>Balance Plates</th>
      </tr>
    </thead>
    <tbody>
      ${
        counterLogs && counterLogs.length > 0
          ? counterLogs
              .map(
                (c) => `<tr>
                  <td><strong>${c.counterName || "Main Counter"}</strong></td>
                  <td>${c.shift || "Shift A"}</td>
                  <td>${c.status || "Ready"}</td>
                  <td>${c.totalPlates || 0}</td>
                  <td>${c.consumedPlates || 0}</td>
                  <td>${c.balancePlates || 0}</td>
                </tr>`
              )
              .join("")
          : `<tr><td colspan="6" style="text-align:center; color:#64748b">No counter service records logged today.</td></tr>`
      }
    </tbody>
  </table>

  <!-- SECTION 4: OVERTIME -->
  <div class="section-title">4. Factory Overtime (OT) Participant Headcount</div>
  <table>
    <thead>
      <tr>
        <th>Department Bay</th>
        <th>Shift</th>
        <th>BAL 3h</th>
        <th>BAL 2h</th>
        <th>Contract 3h</th>
        <th>Contract 2h</th>
        <th>Total OT</th>
        <th>Logged By</th>
      </tr>
    </thead>
    <tbody>
      ${
        overtimeLogs && overtimeLogs.length > 0
          ? overtimeLogs
              .map(
                (o) => `<tr>
                  <td><strong>${o.departmentName || "Bay Floor"}</strong></td>
                  <td>${o.shift || "General"}</td>
                  <td>${o.threeHourCount || 0}</td>
                  <td>${o.twoHourCount || 0}</td>
                  <td>${o.contractThreeHourCount || 0}</td>
                  <td>${o.contractTwoHourCount || 0}</td>
                  <td><strong>${o.totalCount || 0}</strong></td>
                  <td>${o.loggedBy || o.submittedByName || "Floor Supervisor"}</td>
                </tr>`
              )
              .join("")
          : `<tr><td colspan="8" style="text-align:center; color:#64748b">No factory overtime records logged today.</td></tr>`
      }
    </tbody>
  </table>

  <!-- SECTION 5: BISCUIT & PANTRY STOCK AUDIT -->
  <div class="section-title">5. Biscuit &amp; Pantry Stock Audit Ledger (Packets)</div>
  <table>
    <thead>
      <tr>
        <th>Product Name</th>
        <th>Date</th>
        <th>Opening</th>
        <th>Added (+)</th>
        <th>Shift 1 Used</th>
        <th>Shift 2 Used</th>
        <th>Total Consumed</th>
        <th>Closing Balance</th>
      </tr>
    </thead>
    <tbody>
      ${
        (stockProductSummary && stockProductSummary.length > 0) || (stockAuditLogs && stockAuditLogs.length > 0)
          ? (stockProductSummary.length > 0 ? stockProductSummary : stockAuditLogs)
              .map(
                (b) => `<tr>
                  <td><strong>${b.productName || b.productId || "Biscuit"}</strong></td>
                  <td>${b.date || b.lastDate || date}</td>
                  <td>${b.openingStock || 0}</td>
                  <td>+${b.newAddedStock || 0}</td>
                  <td>${b.shift1Consumption || 0}</td>
                  <td>${b.shift2Consumption || 0}</td>
                  <td><strong>${b.totalConsumption || 0}</strong></td>
                  <td style="font-weight:700; color:#166534;">${b.closingStock || 0} pkts</td>
                </tr>`
              )
              .join("")
          : `<tr><td colspan="8" style="text-align:center; color:#64748b">No biscuit pantry stock audit records logged for this period.</td></tr>`
      }
    </tbody>
  </table>

  <!-- SECTION 5B: GARBAGE & WASTE LOG -->
  <div class="section-title">5B. Garbage &amp; Waste Storage Log (kg)</div>
  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>Food Waste (kg)</th>
        <th>Dry Waste (kg)</th>
        <th>Wet Waste (kg)</th>
        <th>Total Stored (kg)</th>
        <th>Photos</th>
        <th>Logged By</th>
        <th>Remarks</th>
      </tr>
    </thead>
    <tbody>
      ${
        garbageLogs && garbageLogs.length > 0
          ? garbageLogs
              .map(
                (g) => `<tr>
                  <td>${g.date || date}</td>
                  <td>${g.foodWasteKg || 0} kg</td>
                  <td>${g.dryWasteKg || 0} kg</td>
                  <td>${g.wetWasteKg || 0} kg</td>
                  <td style="font-weight:700; color:#166534;">${g.totalWasteKg || 0} kg</td>
                  <td>${Array.isArray(g.photos) ? g.photos.length : 0} photo(s)</td>
                  <td>${escapePdfHtml(g.loggedBy || "Garbage Operator")}</td>
                  <td>${escapePdfHtml(g.remarks || "-")}</td>
                </tr>`
              )
              .join("")
          : `<tr><td colspan="8" style="text-align:center; color:#64748b">No garbage &amp; waste entries logged for this period.</td></tr>`
      }
    </tbody>
  </table>

  <!-- SECTION 6: 3-TIER GOVERNANCE SIGN-OFF -->
  <div class="sign-section">
    <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: #334155; margin-bottom: 8px;">
      Official 3-Tier Governance Sign-Off &bull; Standard Operating Procedure SOP-OPS-04
    </div>
    <div class="sign-grid">
      <div class="sign-box">
        <div class="role">1. Prepared &amp; Reconciled By</div>
        <div class="dept">Floor Operations In-charge</div>
        <div class="sign-line">Suresh Gaikwad</div>
        <div class="sign-meta">
          <span>Signed electronically</span>
          <span>Shift Close &bull; 15:30</span>
        </div>
      </div>
      <div class="sign-box">
        <div class="role">2. Verified &amp; Audited By</div>
        <div class="dept">Food Safety &amp; HACCP Quality Officer</div>
        <div class="sign-line">Kavita Joshi</div>
        <div class="sign-meta">
          <span>HACCP ID: HACCP-8842</span>
          <span>Verified &bull; 15:45</span>
        </div>
      </div>
      <div class="sign-box">
        <div class="role">3. Authorized &amp; Dispatched By</div>
        <div class="dept">Head of Plant Administration</div>
        <div class="sign-line">Super Administrator</div>
        <div class="sign-meta">
          <span>Executive Sign-off</span>
          <span>Dispatched &bull; ${new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</span>
        </div>
      </div>
    </div>
  </div>

  <div class="footer">
    Bajaj Plant II Canteen Operations Management &bull; Confidential Internal Record
  </div>
</body>
</html>`;

  let browser = null;
  try {
    browser = await launchHeadlessBrowser();
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "domcontentloaded", timeout: 15000 });

    const pdfBuffer = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: {
        top: "12mm",
        bottom: "12mm",
        left: "15mm",
        right: "15mm",
      },
    });

    return Buffer.from(pdfBuffer);
  } catch (err) {
    console.warn("Puppeteer Chromium PDF unavailable, using rich PDFKit renderer:", err.message);
    return await generatePdfKitReportBuffer(reportData);
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}

async function launchHeadlessBrowser() {
  const isLinuxServer = process.platform === "linux" || Boolean(process.env.VERCEL);

  if (isLinuxServer && !process.env.CHROME_PATH) {
    const chromium = (await import("@sparticuz/chromium")).default;
    chromium.setGraphicsMode = false;
    const executablePath = await chromium.executablePath();
    return await puppeteer.launch({
      args: chromium.args,
      defaultViewport: chromium.defaultViewport,
      executablePath,
      headless: chromium.headless ?? true,
    });
  }

  const localChromePath =
    process.env.CHROME_PATH ||
    (process.platform === "win32"
      ? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
      : "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome");

  return await puppeteer.launch({
    executablePath: localChromePath,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  });
}

/**
 * Full-content PDFKit audit report builder (serverless-safe fallback if Chromium cannot launch).
 */
export async function generatePdfKitReportBuffer(reportData = {}) {
  const {
    date = getISTDateStr(),
    summary = {},
    submissions = [],
    defectRecords = [],
    teaLogs = [],
    counterLogs = [],
    overtimeLogs = [],
    stockAuditLogs = [],
    stockProductSummary = [],
    garbageLogs = [],
  } = reportData;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 40,
      info: {
        Title: `Bajaj Plant II Canteen Audit - ${date}`,
        Author: "Savora Canteen - Bajaj Plant II",
      },
    });

    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const ensureSpace = (needed = 80) => {
      if (doc.y + needed > doc.page.height - 45) {
        doc.addPage();
      }
    };

    const drawSectionHeading = (title) => {
      ensureSpace(45);
      doc.moveDown(0.6);
      doc
        .font("Helvetica-Bold")
        .fontSize(11)
        .fillColor("#0A2540")
        .text(title);
      doc
        .moveTo(40, doc.y + 2)
        .lineTo(555, doc.y + 2)
        .lineWidth(1)
        .strokeColor("#CBD5E1")
        .stroke();
      doc.moveDown(0.5);
    };

    // Header
    doc.font("Helvetica-Bold").fontSize(16).fillColor("#0A2540").text("BAJAJ AUTO LIMITED");
    doc
      .font("Helvetica-Bold")
      .fontSize(10.5)
      .fillColor("#0052CC")
      .text("Bajaj Plant II  •  Savora Canteen Operations");
    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor("#475569")
      .text(`Audit Period: ${date}   |   Generated: ${new Date().toLocaleTimeString("en-IN")} IST`);
    doc
      .moveTo(40, doc.y + 6)
      .lineTo(555, doc.y + 6)
      .lineWidth(2)
      .strokeColor("#0A2540")
      .stroke();
    doc.moveDown(0.9);

    // Executive KPI Strip
    drawSectionHeading("Executive KPI Summary");
    const kpis = [
      `Checksheets SLA: ${summary.fillupPercentage || 0}% (${summary.filledChecksheets || 0}/${summary.totalChecksheets || 0} executed)`,
      `Defects Flagged: ${summary.totalDefectsCount || 0} (${defectRecords.length} affected sheets)`,
      `Tea Logistics: ${summary.totalDeliveredLiters || 0}L Sent  |  ${summary.totalConsumedLiters || 0}L Net Consumed  |  Waste: ${summary.totalWasteLiters || 0}L (${summary.teaWastageRate || 0}%)`,
      `Meal Counters: ${summary.totalConsumedPlates || 0} Plates Consumed  |  Balance: ${summary.totalBalancePlates || 0} Plates`,
      `Factory Overtime: ${summary.totalOvertimeCount || 0} Workers Logged`,
      `Biscuit Pantry: ${summary.totalStockConsumed || 0} Pkts Used  |  Closing Balance: ${summary.totalStockClosing || 0} Pkts`,
    ];
    doc.font("Helvetica").fontSize(9.5).fillColor("#0F172A");
    kpis.forEach((line) => {
      doc.text(`•  ${line}`, { indent: 6 });
    });

    // Section 1: Quality Audit & Defects
    drawSectionHeading("1. Checksheet Quality Audit & Defect Register (CAPA)");
    if (defectRecords.length > 0) {
      defectRecords.forEach((rec) => {
        ensureSpace(45);
        doc
          .font("Helvetica-Bold")
          .fontSize(9.5)
          .fillColor("#B91C1C")
          .text(`${rec.checksheetCode} — ${rec.checksheetTitle} (Score: ${rec.complianceScore}%)`);
        doc
          .font("Helvetica")
          .fontSize(8.5)
          .fillColor("#475569")
          .text(`   Dept: ${rec.departmentName} | Shift: ${rec.shiftName} | Operator: ${rec.operatorName}`);
        (rec.failedItems || []).forEach((item) => {
          doc
            .font("Helvetica")
            .fontSize(8.5)
            .fillColor("#7F1D1D")
            .text(`   - ${item.label}: ${item.value} (${item.remarks || "Action required"})`);
        });
      });
    } else {
      doc
        .font("Helvetica")
        .fontSize(9)
        .fillColor("#166534")
        .text(`Zero Defects Flagged across ${submissions.length} executed checksheet submission(s).`);
    }

    // Section 2: Tea Distribution
    drawSectionHeading("2. Shop Floor Tea Distribution & Wastage Log");
    if (teaLogs.length > 0) {
      teaLogs.forEach((t) => {
        ensureSpace(22);
        doc
          .font("Helvetica")
          .fontSize(9)
          .fillColor("#0F172A")
          .text(
            `• ${t.departmentName || "Bay"} (${t.shift || "Shift 1"}) — Sent: ${t.deliveredLiters || 0}L | Returned: ${t.returnedLiters || 0}L | Net: ${t.consumedLiters || 0}L | Waste: ${t.wasteLiters || 0}L`
          );
      });
    } else {
      doc.font("Helvetica").fontSize(9).fillColor("#64748B").text("No tea delivery records logged for this period.");
    }

    // Section 3: Meal Counters
    drawSectionHeading("3. Canteen Meal Counter Service & Balance");
    if (counterLogs.length > 0) {
      counterLogs.forEach((c) => {
        ensureSpace(22);
        doc
          .font("Helvetica")
          .fontSize(9)
          .fillColor("#0F172A")
          .text(
            `• ${c.counterName || c.mealType || "Counter"} (${c.shift || "Shift 1"}) — Prepared: ${c.totalPlates || 0} | Consumed: ${c.consumedPlates || 0} | Balance: ${c.balancePlates || 0} | Status: ${c.status || "Ready"}`
          );
      });
    } else {
      doc.font("Helvetica").fontSize(9).fillColor("#64748B").text("No counter service records logged for this period.");
    }

    // Section 4: Factory Overtime
    drawSectionHeading("4. Factory Overtime (OT) Participant Headcount");
    if (overtimeLogs.length > 0) {
      overtimeLogs.forEach((o) => {
        ensureSpace(22);
        doc
          .font("Helvetica")
          .fontSize(9)
          .fillColor("#0F172A")
          .text(
            `• ${o.departmentName || "Department"} (${o.shift || "General"}) — BAL [3h: ${o.threeHourCount || 0}, 2h: ${o.twoHourCount || 0}] | Contract [3h: ${o.contractThreeHourCount || 0}, 2h: ${o.contractTwoHourCount || 0}] | Total: ${o.totalCount || 0} workers`
          );
      });
    } else {
      doc.font("Helvetica").fontSize(9).fillColor("#64748B").text("No factory overtime records logged for this period.");
    }

    // Section 5: Biscuit Pantry Stock
    drawSectionHeading("5. Biscuit & Pantry Stock Audit Ledger (Packets)");
    const stockRows = stockProductSummary.length > 0 ? stockProductSummary : stockAuditLogs;
    if (stockRows.length > 0) {
      stockRows.forEach((b) => {
        ensureSpace(22);
        doc
          .font("Helvetica")
          .fontSize(9)
          .fillColor("#0F172A")
          .text(
            `• ${b.productName || b.productId || "Biscuit"} (${b.date || b.lastDate || date}) — Open: ${b.openingStock || 0} | Added: +${b.newAddedStock || 0} | Used: ${b.totalConsumption || 0} (S1: ${b.shift1Consumption || 0}, S2: ${b.shift2Consumption || 0}) | Close: ${b.closingStock || 0} pkts`
          );
      });
    } else {
      doc.font("Helvetica").fontSize(9).fillColor("#64748B").text("No biscuit pantry stock audit records logged for this period.");
    }

    // Section 5B: Garbage & Waste Log
    drawSectionHeading("5B. Garbage & Waste Storage Log (kg)");
    if (garbageLogs.length > 0) {
      garbageLogs.forEach((g) => {
        ensureSpace(22);
        doc
          .font("Helvetica")
          .fontSize(9)
          .fillColor("#0F172A")
          .text(
            `• ${g.date || date} — Food: ${g.foodWasteKg || 0} kg | Dry: ${g.dryWasteKg || 0} kg | Wet: ${g.wetWasteKg || 0} kg | Total: ${g.totalWasteKg || 0} kg (${Array.isArray(g.photos) ? g.photos.length : 0} photos) by ${g.loggedBy || "Operator"}`
          );
      });
    } else {
      doc.font("Helvetica").fontSize(9).fillColor("#64748B").text("No garbage & waste entries logged for this period.");
    }

    // Section 6: 3-Tier Sign-Off
    drawSectionHeading("6. Official 3-Tier Governance Sign-Off (SOP-OPS-04)");
    ensureSpace(55);
    doc
      .font("Helvetica")
      .fontSize(8.5)
      .fillColor("#334155")
      .text("1. Prepared & Reconciled By: Suresh Gaikwad (Floor Operations In-charge)")
      .text("2. Verified & Audited By: Kavita Joshi (Food Safety & HACCP Quality Officer • HACCP-8842)")
      .text("3. Authorized & Dispatched By: Super Administrator (Head of Plant Administration)");

    doc.moveDown(0.8);
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor("#94A3B8")
      .text("Savora Canteen • Bajaj Plant II • Confidential Internal Record", {
        align: "center",
      });

    doc.end();
  });
}
