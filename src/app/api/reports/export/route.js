import { NextResponse } from "next/server";
import {
  getPeriodOperationalAuditData,
  generateExcelBuffer,
  generateExcelWorkbookBuffer,
  generateChecklistMatrixWorkbookBuffer,
  generatePdfBuffer,
} from "@/lib/report-generator";
import { authenticateRequest } from "@/lib/rbac";
import { getISTDateStr } from "@/lib/ist-date";

function getRequestOrigin(req) {
  try {
    const url = new URL(req.url);
    const proto = req.headers.get("x-forwarded-proto") || url.protocol.replace(":", "") || "https";
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || url.host;
    return host ? `${proto}://${host}` : url.origin;
  } catch {
    return "";
  }
}

export async function GET(req) {
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(req.url);
    const type = (searchParams.get("type") || "daily").toLowerCase();
    const date = searchParams.get("date") || getISTDateStr();
    const month = searchParams.get("month") || date.slice(0, 7);
    const year = searchParams.get("year") || date.slice(0, 4);
    const startDate = searchParams.get("startDate") || date;
    const endDate = searchParams.get("endDate") || date;
    const department = searchParams.get("department") || "ALL";
    const shift = searchParams.get("shift") || "ALL";
    const format = (searchParams.get("format") || "pdf").toLowerCase();
    const mode = (searchParams.get("mode") || "").toLowerCase();
    const isInline = searchParams.get("inline") === "true";

    const origin = getRequestOrigin(req);
    const reportData = await getPeriodOperationalAuditData({
      type,
      date,
      month,
      year,
      startDate,
      endDate,
      department,
      shift,
      baseUrl: origin,
    });
    const periodLabel = String(reportData.date || date).replace(/[\s/:]+/g, "_");
    const deptSlug = reportData.departmentName
      ? `_${String(reportData.departmentName)
          .trim()
          .replace(/[^a-zA-Z0-9]+/g, "_")
          .replace(/^_+|_+$/g, "")}`
      : "";

    if (format === "excel" || format === "xlsx") {
      const isMatrixMode = mode === "checklist-matrix" || mode === "matrix";
      const buffer = isMatrixMode
        ? await generateChecklistMatrixWorkbookBuffer(reportData, {
            baseUrl: origin,
            reportUserName: auth.user?.name || "Savora Canteen Operations",
          })
        : await generateExcelWorkbookBuffer(reportData, {
            baseUrl: origin,
            reportUserName: auth.user?.name || "Savora Canteen Operations",
          });
      const filename = isMatrixMode
        ? `Checklist_Execution_Report${deptSlug || "_All_Departments"}_${periodLabel}.xlsx`
        : `Bajaj_Canteen${deptSlug}_Ledger_${periodLabel}.xlsx`;
      const disposition = isInline ? `inline; filename="${filename}"` : `attachment; filename="${filename}"`;

      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": disposition,
          "Cache-Control": "no-store",
        },
      });
    }

    if (format === "csv") {
      const buffer = generateExcelBuffer(reportData, { baseUrl: origin });
      const filename = `Bajaj_Canteen${deptSlug}_Ledger_${periodLabel}.csv`;
      const disposition = isInline ? `inline; filename="${filename}"` : `attachment; filename="${filename}"`;

      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": disposition,
          "Cache-Control": "no-store",
        },
      });
    }

    // Default: PDF format
    const buffer = await generatePdfBuffer(reportData);
    const filename = `Bajaj_Canteen${deptSlug}_Audit_${periodLabel}.pdf`;
    const disposition = isInline ? `inline; filename="${filename}"` : `attachment; filename="${filename}"`;

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": disposition,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error?.digest === "NEXT_PRERENDER_INTERRUPTED") throw error;
    console.error("Report Export API Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to generate report export" },
      { status: 500 }
    );
  }
}
