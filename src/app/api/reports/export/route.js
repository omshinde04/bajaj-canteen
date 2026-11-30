import { NextResponse } from "next/server";
import {
  getOperationalAuditData,
  generateExcelBuffer,
  generateExcelWorkbookBuffer,
  generatePdfBuffer,
} from "@/lib/report-generator";
import { authenticateRequest } from "@/lib/rbac";

export async function GET(req) {
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(req.url);
    const date = searchParams.get("date") || new Date().toISOString().split("T")[0];
    const format = (searchParams.get("format") || "pdf").toLowerCase();
    const isInline = searchParams.get("inline") === "true";

    const reportData = await getOperationalAuditData(date);

    if (format === "excel" || format === "xlsx") {
      const buffer = await generateExcelWorkbookBuffer(reportData);
      const filename = `Bajaj_Canteen_Ledger_${date}.xlsx`;
      const disposition = isInline ? `inline; filename="${filename}"` : `attachment; filename="${filename}"`;

      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": disposition,
          "Cache-Control": "public, max-age=60, s-maxage=60",
        },
      });
    }

    if (format === "csv") {
      const buffer = generateExcelBuffer(reportData);
      const filename = `Bajaj_Canteen_Ledger_${date}.csv`;
      const disposition = isInline ? `inline; filename="${filename}"` : `attachment; filename="${filename}"`;

      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": disposition,
          "Cache-Control": "public, max-age=60, s-maxage=60",
        },
      });
    }

    // Default: PDF format
    const buffer = await generatePdfBuffer(reportData);
    const filename = `Bajaj_Canteen_Audit_${date}.pdf`;
    const disposition = isInline ? `inline; filename="${filename}"` : `attachment; filename="${filename}"`;

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": disposition,
        "Cache-Control": "public, max-age=60, s-maxage=60",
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
