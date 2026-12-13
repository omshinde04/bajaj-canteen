"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Spinner, LoaderBlock } from "@/components/ui/loader";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import Pagination from "@/components/Pagination";
import {
  FileText,
  FileDown,
  Printer,
  Calendar,
  Building2,
  Coffee,
  CheckCircle2,
  Clock,
  RefreshCw,
  Sparkles,
  FileSpreadsheet,
  UtensilsCrossed,
  Package,
  Radio,
  Filter,
  Layers,
  Search,
  Download,
  ShieldCheck,
  AlertTriangle,
  TrendingUp,
  SlidersHorizontal,
  ChevronDown,
  CheckCheck,
  Share2,
  Camera,
  ExternalLink,
  Trash2,
} from "lucide-react";
import { getISTDateStr } from "@/lib/ist-date";

function ReportSectionHeader({ icon: Icon, iconTone, title, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <span className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${iconTone}`}>
          <Icon className="w-3.5 h-3.5" />
        </span>
        <h3 className="font-bold text-navy text-[13px] sm:text-sm truncate">
          {title}
        </h3>
      </div>
      {children}
    </div>
  );
}

function ModuleEmptyState({ icon: Icon, iconTone, title, subtitle }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs px-3.5 py-3 flex items-center justify-between gap-3 print:p-2.5 print:my-1.5 print:rounded-none print:border-dashed">
      <div className="flex items-center gap-3 min-w-0">
        <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 opacity-85 ${iconTone}`}>
          <Icon className="w-4 h-4" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-700 truncate">{title}</p>
          <p className="text-[11px] text-slate-400 truncate">{subtitle}</p>
        </div>
      </div>
      <span className="text-[10px] font-mono font-semibold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full shrink-0 print:hidden">
        0 logs
      </span>
    </div>
  );
}

export default function ReportsAndDownloadsPage() {
  // 1. Report Period State: "daily", "monthly", "yearly", "custom"
  const [reportType, setReportType] = useState("daily");
  const [date, setDate] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("2026");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // 2. Filter States
  const [selectedDepartment, setSelectedDepartment] = useState("ALL");
  const [selectedShift, setSelectedShift] = useState("ALL");
  const [selectedModule, setSelectedModule] = useState("ALL"); // ALL, TEA, COUNTERS, CHECKSHEETS, OVERTIME, BISCUITS
  const [tableSearch, setTableSearch] = useState("");

  // 3. Data & Loading States
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generatedTimestamp, setGeneratedTimestamp] = useState("");
  const [currentYear, setCurrentYear] = useState("2026");
  const [isPrinting, setIsPrinting] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportingMatrix, setExportingMatrix] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState(null);

  // 4. Pagination States for Individual Tables
  const [teaPage, setTeaPage] = useState(1);
  const [teaPageSize, setTeaPageSize] = useState(10);
  const [counterPage, setCounterPage] = useState(1);
  const [counterPageSize, setCounterPageSize] = useState(10);
  const [otPage, setOtPage] = useState(1);
  const [otPageSize, setOtPageSize] = useState(10);
  const [biscuitPage, setBiscuitPage] = useState(1);
  const [biscuitPageSize, setBiscuitPageSize] = useState(10);
  const [checksheetPage, setChecksheetPage] = useState(1);
  const [checksheetPageSize, setChecksheetPageSize] = useState(10);

  // Listen to browser print events (Cmd+P, Ctrl+P, browser menu)
  useEffect(() => {
    const handleBeforePrint = () => setIsPrinting(true);
    const handleAfterPrint = () => setIsPrinting(false);

    window.addEventListener("beforeprint", handleBeforePrint);
    window.addEventListener("afterprint", handleAfterPrint);

    return () => {
      window.removeEventListener("beforeprint", handleBeforePrint);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, []);

  // Initialize IST dates on mount (respecting optional ?date=YYYY-MM-DD query param)
  useEffect(() => {
    const now = new Date();
    const today = getISTDateStr(now);
    const params = new URLSearchParams(window.location.search);
    const paramDate = params.get("date");
    const resolvedDate =
      paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate) && paramDate <= today
        ? paramDate
        : today;

    setDate(resolvedDate);
    setMonth(resolvedDate.substring(0, 7));
    setYear(resolvedDate.substring(0, 4));
    setStartDate(resolvedDate);
    setEndDate(resolvedDate);
    setGeneratedTimestamp(
      `${now.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric" })} at ${now.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" })} IST`
    );
    setCurrentYear(today.substring(0, 4));
  }, []);

  // Fetch Report Data from API
  const fetchReports = async () => {
    if (!date && !month && !year) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("type", reportType);

      if (reportType === "daily") params.set("date", date);
      else if (reportType === "monthly") params.set("month", month);
      else if (reportType === "yearly") params.set("year", year);
      else if (reportType === "custom") {
        params.set("startDate", startDate);
        params.set("endDate", endDate);
      }

      if (selectedDepartment !== "ALL") params.set("department", selectedDepartment);
      if (selectedShift !== "ALL") params.set("shift", selectedShift);

      const res = await fetch(`/api/reports/summary?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (json.success) {
        setData(json);
      }
    } catch (e) {
      console.error("Failed to load reports summary:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [reportType, date, month, year, startDate, endDate, selectedDepartment, selectedShift]);

  // Helper Labels
  const getCounterTitle = (c) => {
    if (c.shift === "VIP") {
      return c.mealType === "BREAKFAST" ? "VIP Breakfast Counter" : "VIP Lunch Counter";
    }
    if (c.shift === "SHIFT_1_GEN") {
      return c.mealType === "BREAKFAST" ? "Breakfast Counter" : "Lunch Counter";
    }
    if (c.shift === "SHIFT_2") {
      return c.mealType === "SNACKS" ? "Snacks Counter" : "Dinner Counter";
    }
    return `${c.mealType ? c.mealType.charAt(0) + c.mealType.slice(1).toLowerCase() : "Main"} Counter`;
  };

  const getShiftLabel = (shift) => {
    switch (shift) {
      case "SHIFT_1":
        return "Shift 1 (Morning)";
      case "GENERAL":
        return "General Shift";
      case "SHIFT_1_GEN":
        return "Shift 1 & General";
      case "SHIFT_2":
        return "Shift 2 (Afternoon)";
      case "SHIFT_3":
        return "Shift 3 (Night)";
      case "VIP":
        return "VIP Dining Suite";
      default:
        return shift || "General";
    }
  };

  // Filtered Tables based on search
  const filteredTeaLogs = useMemo(() => {
    const logs = data?.teaDeliveryLogs || [];
    if (!tableSearch.trim()) return logs;
    const q = tableSearch.toLowerCase();
    return logs.filter(
      (l) =>
        (l.departmentName || "").toLowerCase().includes(q) ||
        (l.shift || "").toLowerCase().includes(q) ||
        (l.status || "").toLowerCase().includes(q)
    );
  }, [data?.teaDeliveryLogs, tableSearch]);

  const filteredCounterLogs = useMemo(() => {
    const logs = data?.counterLogs || [];
    if (!tableSearch.trim()) return logs;
    const q = tableSearch.toLowerCase();
    return logs.filter(
      (c) =>
        (c.shift || "").toLowerCase().includes(q) ||
        (c.mealType || "").toLowerCase().includes(q) ||
        getCounterTitle(c).toLowerCase().includes(q)
    );
  }, [data?.counterLogs, tableSearch]);

  const filteredOvertimeLogs = useMemo(() => {
    const logs = data?.overtimeLogs || [];
    if (!tableSearch.trim()) return logs;
    const q = tableSearch.toLowerCase();
    return logs.filter(
      (o) =>
        (o.departmentName || "").toLowerCase().includes(q) ||
        (o.shift || "").toLowerCase().includes(q) ||
        (o.loggedBy || "").toLowerCase().includes(q)
    );
  }, [data?.overtimeLogs, tableSearch]);

  const filteredStockLogs = useMemo(() => {
    const logs = data?.stockAuditLogs || [];
    if (!tableSearch.trim()) return logs;
    const q = tableSearch.toLowerCase();
    return logs.filter(
      (s) =>
        (s.productName || "").toLowerCase().includes(q) ||
        (s.date || "").toLowerCase().includes(q) ||
        (s.loggedBy || "").toLowerCase().includes(q)
    );
  }, [data?.stockAuditLogs, tableSearch]);

  const filteredGarbageLogs = useMemo(() => {
    const logs = data?.garbageLogs || [];
    if (!tableSearch.trim()) return logs;
    const q = tableSearch.toLowerCase();
    return logs.filter(
      (g) =>
        (g.date || "").toLowerCase().includes(q) ||
        (g.loggedBy || "").toLowerCase().includes(q) ||
        (g.remarks || "").toLowerCase().includes(q)
    );
  }, [data?.garbageLogs, tableSearch]);

  const filteredChecksheets = useMemo(() => {
    const sheets = data?.checksheets || [];
    if (!tableSearch.trim()) return sheets;
    const q = tableSearch.toLowerCase();
    return sheets.filter(
      (cs) =>
        (cs.title || "").toLowerCase().includes(q) ||
        (cs.code || "").toLowerCase().includes(q) ||
        (cs.category || "").toLowerCase().includes(q)
    );
  }, [data?.checksheets, tableSearch]);

  const filteredPhotos = useMemo(() => {
    const photos = data?.photoEvidence || [];
    const byModule = photos.filter((p) => {
      if (selectedModule === "ALL" || selectedModule === "PHOTOS") return true;
      if (selectedModule === "TEA") return p.module === "Tea Logistics";
      if (selectedModule === "COUNTERS") return p.module === "Meal Counter";
      if (selectedModule === "CHECKSHEETS") return p.module === "Checksheet";
      if (selectedModule === "GARBAGE") return p.module === "Garbage & Waste";
      return false;
    });
    if (!tableSearch.trim()) return byModule;
    const q = tableSearch.toLowerCase();
    return byModule.filter(
      (p) =>
        (p.module || "").toLowerCase().includes(q) ||
        (p.reference || "").toLowerCase().includes(q) ||
        (p.stage || "").toLowerCase().includes(q) ||
        (p.caption || "").toLowerCase().includes(q) ||
        (p.capturedBy || "").toLowerCase().includes(q)
    );
  }, [data?.photoEvidence, selectedModule, tableSearch]);

  const selectedDeptName = useMemo(() => {
    if (selectedDepartment === "ALL") return "";
    const match = (data?.allDepartments || []).find(
      (d) => String(d._id) === String(selectedDepartment)
    );
    return match?.name || "";
  }, [data?.allDepartments, selectedDepartment]);

  const buildExportParams = (format) => {
    const params = new URLSearchParams();
    params.set("format", format);
    params.set("type", reportType);
    if (reportType === "daily") params.set("date", date || getISTDateStr());
    else if (reportType === "monthly") params.set("month", month);
    else if (reportType === "yearly") params.set("year", year);
    else if (reportType === "custom") {
      params.set("startDate", startDate);
      params.set("endDate", endDate);
    }
    if (selectedDepartment !== "ALL") params.set("department", selectedDepartment);
    if (selectedShift !== "ALL") params.set("shift", selectedShift);
    return params;
  };

  // Export genuine multi-tab Excel (.xlsx) workbook or standalone Checklist Matrix (.xlsx)
  const downloadExcelByMode = async ({ matrixOnly = false } = {}) => {
    if (!data) return;
    if (matrixOnly && exportingMatrix) return;
    if (!matrixOnly && exportingExcel) return;

    if (matrixOnly) setExportingMatrix(true);
    else setExportingExcel(true);

    try {
      const params = buildExportParams("excel");
      if (matrixOnly) params.set("mode", "checklist-matrix");
      const res = await fetch(`/api/reports/export?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to generate Excel workbook");
      const blob = await res.blob();
      const safePeriod = (data.period || date || getISTDateStr()).replace(/[\s/:]+/g, "_");
      const deptSlug = selectedDeptName
        ? `_${selectedDeptName.trim().replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "")}`
        : "";
      const filename = matrixOnly
        ? `Checklist_Execution_Report${deptSlug || "_All_Departments"}_${safePeriod}.xlsx`
        : `Bajaj_Canteen${deptSlug}_Ledger_${safePeriod}.xlsx`;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (e) {
      console.error("Excel download failed:", e);
      alert(e?.message || "Failed to download Excel file. Please try again.");
    } finally {
      if (matrixOnly) setExportingMatrix(false);
      else setExportingExcel(false);
    }
  };

  const handleDownloadExcel = () => downloadExcelByMode({ matrixOnly: false });
  const handleDownloadMatrixExcel = () => downloadExcelByMode({ matrixOnly: true });

  // Export Raw Structured JSON format via Blob URL (works reliably across mobile & desktop)
  const handleDownloadJSON = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Bajaj_Canteen_${reportType.toUpperCase()}_Audit_${(data.period || date || getISTDateStr()).replace(/[\s/:]+/g, "_")}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  // Trigger Native PDF Print
  const handlePrintPDF = () => {
    setIsPrinting(true);
    // Give React time to flush all table rows into the DOM before print snapshot
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        setIsPrinting(false);
      }, 500);
    }, 150);
  };

  // Native Mobile Share Sheet / Direct PDF Export
  const handleSharePdf = async () => {
    try {
      const targetPeriod = (data?.period || date || getISTDateStr()).replace(/[\s/:]+/g, "_");
      const params = buildExportParams("pdf");
      const res = await fetch(`/api/reports/export?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to prepare PDF");
      const blob = await res.blob();
      const filename = `Bajaj_Canteen_Audit_${targetPeriod}.pdf`;
      const file = new File([blob], filename, { type: "application/pdf" });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Bajaj Canteen Audit (${targetPeriod})`,
          text: `Operational & Food Safety Audit Report (${targetPeriod})`,
          files: [file],
        });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
      }
    } catch (e) {
      if (e?.name !== "AbortError") {
        handlePrintPDF();
      }
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5 w-full min-w-0 max-w-7xl mx-auto pb-2 font-sans print:bg-white print:text-black print:pb-0 print:space-y-4 print:max-w-none print:w-full print:m-0 print:p-0">
      {/* ========================================================================= */}
      {/* TOP HEADER & ACTION CONTROLS (HIDDEN DURING PDF PRINT)                    */}
      {/* ========================================================================= */}
      <div className="space-y-3 border-b border-slate-200/80 pb-3.5 sm:pb-5 print:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-navy text-white flex items-center justify-center shrink-0 shadow-xs">
              <FileDown className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 truncate">
                Reports &amp; Exports
              </h1>
              <p className="text-xs text-slate-500 mt-0.5 hidden sm:block">
                Audit dossiers across checksheets, tea liters, meal counters, biscuits, and overtime.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadJSON}
              className="h-9 px-2.5 rounded-xl border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer gap-1"
              title="Export raw structured audit JSON"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span className="text-[11px] font-bold">JSON</span>
            </Button>

            <Button
              variant="outline"
              size="icon"
              onClick={fetchReports}
              disabled={loading}
              title="Refresh Data"
              className="h-9 w-9 rounded-xl border-slate-200 bg-white cursor-pointer shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-brand" : "text-slate-600"}`} />
            </Button>
          </div>
        </div>

        {/* Clean Single-Row Action Bar with Department-Wise Download Selector */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2">
          <div className="relative col-span-2 sm:w-56">
            <select
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              aria-label="Filter export by department"
              className="w-full h-9 appearance-none bg-white border border-emerald-200 rounded-xl pl-3 pr-8 text-xs font-bold text-slate-800 focus:outline-none focus:border-emerald-500 cursor-pointer shadow-2xs"
            >
              <option value="ALL">Download: All Depts (Separate Tabs)</option>
              {(data?.allDepartments || []).map((d) => (
                <option key={d._id} value={d._id}>
                  Only {d.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-emerald-700 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <Button
            variant="default"
            size="sm"
            onClick={handleDownloadExcel}
            disabled={exportingExcel || loading}
            className="h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs cursor-pointer gap-1.5"
            title="Download full Excel (.xlsx) workbook with Checklist Matrix & Photo Evidence"
          >
            {exportingExcel ? <Spinner size="sm" /> : <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />}
            <span className="truncate">
              {exportingExcel
                ? "Exporting..."
                : selectedDeptName
                ? `Excel: ${selectedDeptName}`
                : "Excel (All Depts)"}
            </span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadMatrixExcel}
            disabled={exportingMatrix || loading}
            className="h-9 rounded-xl border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-800 font-semibold shadow-xs cursor-pointer gap-1.5"
            title="Download Checklist Execution Report Matrix (.xlsx) — separate tab per department when All Depts, or single department sheet"
          >
            {exportingMatrix ? <Spinner size="sm" /> : <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />}
            <span className="truncate">
              {exportingMatrix
                ? "Exporting..."
                : selectedDeptName
                ? `Matrix: ${selectedDeptName}`
                : "Matrix (Dept Tabs)"}
            </span>
          </Button>

          <Button
            variant="default"
            size="sm"
            onClick={handlePrintPDF}
            className="h-9 rounded-xl bg-brand hover:bg-primary-hover text-white font-semibold shadow-xs cursor-pointer gap-1.5"
            title="Open print dialog to save as official high-resolution PDF"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span>Save PDF</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleSharePdf}
            className="lg:hidden h-9 rounded-xl border-slate-200 bg-white text-slate-800 hover:bg-slate-50 cursor-pointer gap-1.5 font-semibold"
            title="Share or download PDF report"
          >
            <Share2 className="w-3.5 h-3.5 text-brand shrink-0" />
            <span>Share</span>
          </Button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* NATIVE MOBILE / DESKTOP FILTER COCKPIT (HIDDEN DURING PDF PRINT)          */}
      {/* ========================================================================= */}
      <Card className="p-3 sm:p-4 bg-white border-slate-200/90 shadow-2xs space-y-2.5 min-w-0 overflow-hidden print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 min-w-0">
          {/* iOS / Android Native Segmented Control */}
          <div className="bg-slate-200/75 p-1 rounded-xl grid grid-cols-4 sm:inline-grid sm:w-auto gap-1 w-full">
            {[
              { id: "daily", label: "Daily" },
              { id: "monthly", label: "Monthly" },
              { id: "yearly", label: "Yearly" },
              { id: "custom", label: "Custom" },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => setReportType(p.id)}
                className={`py-1.5 px-2 sm:px-3.5 rounded-lg text-xs transition cursor-pointer ${
                  reportType === p.id
                    ? "bg-white text-slate-900 font-bold shadow-xs"
                    : "text-slate-600 hover:text-slate-900 font-medium"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Date Picker Inputs according to frequency */}
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto min-w-0">
            {reportType === "daily" && (
              <div className="flex items-center gap-2 w-full sm:w-auto bg-slate-100/80 border border-slate-200/80 rounded-xl px-3 h-10">
                <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="flex-1 sm:flex-none min-w-0 bg-transparent text-slate-900 font-mono text-xs font-semibold focus:outline-none"
                />
              </div>
            )}

            {reportType === "monthly" && (
              <div className="flex items-center gap-2 w-full sm:w-auto bg-slate-100/80 border border-slate-200/80 rounded-xl px-3 h-10">
                <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
                <input
                  type="month"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className="flex-1 sm:flex-none min-w-0 bg-transparent text-slate-900 font-mono text-xs font-semibold focus:outline-none"
                />
              </div>
            )}

            {reportType === "yearly" && (
              <div className="relative w-full sm:w-auto min-w-0">
                <select
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="w-full sm:w-44 h-10 appearance-none bg-slate-100/80 border border-slate-200/80 rounded-xl pl-3 pr-8 text-slate-900 font-mono text-xs font-bold focus:outline-none focus:bg-white focus:border-brand"
                >
                  <option value="2026">2026 (Current Year)</option>
                  <option value="2025">2025 (Previous Year)</option>
                  <option value="2024">2024 (Archive)</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            )}

            {reportType === "custom" && (
              <div className="grid grid-cols-2 gap-2 w-full sm:w-auto">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full min-w-0 h-10 bg-slate-100/80 border border-slate-200/80 rounded-xl px-2.5 text-slate-900 font-mono text-xs focus:outline-none focus:bg-white focus:border-brand"
                />
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full min-w-0 h-10 bg-slate-100/80 border border-slate-200/80 rounded-xl px-2.5 text-slate-900 font-mono text-xs focus:outline-none focus:bg-white focus:border-brand"
                />
              </div>
            )}
          </div>
        </div>

        {/* 2-Column Styled Selects + Scrollable Module Pills + Search */}
        <div className="pt-2.5 border-t border-slate-100 space-y-2.5 min-w-0">
          <div className="grid grid-cols-2 lg:flex lg:items-center gap-2 min-w-0">
            {/* Department Filter */}
            <div className="relative min-w-0 lg:w-56">
              <select
                value={selectedDepartment}
                onChange={(e) => setSelectedDepartment(e.target.value)}
                className="w-full h-10 appearance-none bg-slate-100/80 border border-slate-200/80 rounded-xl pl-3 pr-8 text-xs text-slate-800 font-medium focus:outline-none focus:bg-white focus:border-brand truncate cursor-pointer"
              >
                <option value="ALL">All Depts</option>
                {(data?.allDepartments || []).map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Shift Filter */}
            <div className="relative min-w-0 lg:w-44">
              <select
                value={selectedShift}
                onChange={(e) => setSelectedShift(e.target.value)}
                className="w-full h-10 appearance-none bg-slate-100/80 border border-slate-200/80 rounded-xl pl-3 pr-8 text-xs text-slate-800 font-medium focus:outline-none focus:bg-white focus:border-brand cursor-pointer"
              >
                <option value="ALL">All Shifts</option>
                <option value="SHIFT_1">Shift 1</option>
                <option value="GENERAL">General</option>
                <option value="SHIFT_2">Shift 2</option>
                <option value="SHIFT_3">Shift 3</option>
                <option value="VIP">VIP Suite</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Search Input */}
            <div className="relative col-span-2 lg:flex-1 lg:max-w-xs lg:ml-auto">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Filter report entries..."
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                className="w-full h-10 bg-slate-100/80 border border-slate-200/80 rounded-xl pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-brand"
              />
            </div>
          </div>

          {/* Scrollable Module Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap w-full min-w-0 pb-0.5">
            {[
              { id: "ALL", label: "All Modules" },
              { id: "TEA", label: "Tea (Liters)" },
              { id: "COUNTERS", label: "Plates & Counters" },
              { id: "OVERTIME", label: "Overtime (OT)" },
              { id: "BISCUITS", label: "Biscuit Stock" },
              { id: "GARBAGE", label: "Garbage & Waste" },
              { id: "CHECKSHEETS", label: "Checksheets" },
              { id: "PHOTOS", label: `Photos (${data?.photoEvidence?.length || 0})` },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setSelectedModule(m.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer shrink-0 ${
                  selectedModule === m.id
                    ? "bg-navy text-white shadow-2xs"
                    : "bg-slate-100 text-slate-600 hover:text-slate-900"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* ========================================================================= */}
      {/* PRODUCTION DOSSIER CONTAINER                                              */}
      {/* ========================================================================= */}
      <div className="space-y-4 lg:bg-white lg:rounded-2xl lg:border lg:border-slate-200 lg:p-8 lg:space-y-6 lg:shadow-xs min-w-0 overflow-hidden print:bg-white print:border-none print:shadow-none print:p-0 print:m-0 print:space-y-4">
        {/* Compact Mobile Dossier Strip (< sm) */}
        <div className="sm:hidden print:hidden flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-navy text-white shadow-xs">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-widest text-blue-200">
              Bajaj Auto Plant II
            </div>
            <div className="text-xs font-bold truncate">
              {reportType.toUpperCase()} Audit • {data?.period || "Today"}
            </div>
          </div>
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/15 text-emerald-300 shrink-0">
            HACCP Verified
          </span>
        </div>

        {/* FULL CORPORATE LETTERHEAD (SM+ AND PDF PRINT) */}
        <div className="hidden sm:flex print:flex border-b-2 border-slate-900 pb-4 flex-row items-center justify-between gap-4 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-navy flex items-center justify-center font-extrabold text-white text-xl tracking-wider shadow-sm print:bg-black print:text-white shrink-0">
              B
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-lg font-extrabold text-slate-900 tracking-tight print:text-black">
                  BAJAJ AUTO LIMITED
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-brand border border-blue-200 print:border-black print:text-black">
                  BAJAJ PLANT II
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-600 print:text-black truncate">
                Bajaj Auto Plant II &bull; Factory Canteen &amp; Shop Floor Services
              </p>
              <p className="text-[10px] text-slate-500 font-mono print:text-black truncate">
                ISO 22000 Food Safety &amp; HACCP Compliant Operations Audit Trail
              </p>
            </div>
          </div>

          <div className="text-right border-l border-slate-200 pl-4 space-y-0.5 shrink-0">
            <div className="text-xs font-bold text-slate-900 print:text-black uppercase tracking-wider">
              {reportType.toUpperCase()} Audit Dossier
            </div>
            <div className="text-xs font-mono font-semibold text-brand print:text-black">
              Period: {data?.period || "Today"}
            </div>
            <div className="text-[10px] text-slate-500 font-mono print:text-black">
              Generated: {generatedTimestamp || "Live System Run"}
            </div>
            <div className="text-[10px] text-slate-500 font-mono print:text-black">
              Ref: BAJ-CAN-{(data?.period || "").replace(/[\s/:]+/g, "-")}
            </div>
          </div>
        </div>

        {/* 1. EXECUTIVE KPI SUMMARY STRIP (2-GRID ON MOBILE, 5-COL ON DESKTOP) */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3.5 print:grid-cols-5 print:gap-2">
          {/* Card 1: Checksheets Compliance */}
          <div className="p-3 sm:p-4 rounded-2xl bg-slate-50/90 border border-slate-200/90 print:bg-white print:border-slate-400 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 truncate">Checksheets</span>
              <span className="w-7 h-7 rounded-xl bg-blue-100 text-brand flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
              {data?.summary?.fillupPercentage || 0}%
            </div>
            <div className="text-[11px] text-emerald-700 font-medium truncate">
              {data?.summary?.filledChecksheets || 0} / {data?.summary?.totalChecksheets || 0} Filled
            </div>
            <div className="text-[10px] text-slate-500 truncate">
              Defects: <b className={data?.summary?.totalDefectsCount > 0 ? "text-rose-600" : "text-emerald-600"}>{data?.summary?.totalDefectsCount || 0} flagged</b>
            </div>
          </div>

          {/* Card 2: Tea Logistics in Liters */}
          <div className="p-3 sm:p-4 rounded-2xl bg-slate-50/90 border border-slate-200/90 print:bg-white print:border-slate-400 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 truncate">Tea Sent</span>
              <span className="w-7 h-7 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <Coffee className="w-4 h-4" />
              </span>
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-amber-950 font-mono tabular-nums">
              {data?.summary?.totalDeliveredLiters || 0}<span className="text-xs font-normal ml-0.5">L</span>
            </div>
            <div className="text-[11px] text-emerald-700 font-medium truncate">
              Used: {data?.summary?.totalConsumedLiters || 0} L
            </div>
            <div className="text-[10px] text-rose-600 font-semibold truncate">
              Waste: {data?.summary?.totalWasteLiters || 0}L ({data?.summary?.teaWastageRate || 0}%)
            </div>
          </div>

          {/* Card 3: Canteen Meal Plates */}
          <div className="p-3 sm:p-4 rounded-2xl bg-slate-50/90 border border-slate-200/90 print:bg-white print:border-slate-400 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 truncate">Meal Plates</span>
              <span className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <UtensilsCrossed className="w-4 h-4" />
              </span>
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-emerald-950 font-mono tabular-nums">
              {data?.summary?.totalConsumedPlates || 0}
            </div>
            <div className="text-[11px] text-slate-600 font-medium truncate">
              Prep: {data?.summary?.totalPreparedPlates || 0} ({data?.summary?.plateConsumptionRate || 0}%)
            </div>
            <div className="text-[10px] text-brand font-semibold truncate">
              Leftover: {data?.summary?.totalBalancePlates || 0}
            </div>
          </div>

          {/* Card 4: Factory Overtime Headcount */}
          <div className="p-3 sm:p-4 rounded-2xl bg-slate-50/90 border border-slate-200/90 print:bg-white print:border-slate-400 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 truncate">Overtime</span>
              <span className="w-7 h-7 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </span>
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
              {data?.summary?.totalOvertimeCount || 0}
            </div>
            <div className="text-[11px] text-sky-700 font-medium truncate">
              2-Hr OT: {data?.summary?.totalTwoHourOT || 0}
            </div>
            <div className="text-[10px] text-slate-600 truncate">
              3-Hr OT: {data?.summary?.totalThreeHourOT || 0}
            </div>
          </div>

          {/* Card 5: Biscuit Inventory Balance */}
          <div className="col-span-2 lg:col-span-1 p-3 sm:p-4 rounded-2xl bg-slate-50/90 border border-slate-200/90 print:bg-white print:border-slate-400 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 truncate">Biscuit Pantry</span>
              <span className="w-7 h-7 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
                <Package className="w-4 h-4" />
              </span>
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
              {data?.summary?.totalStockClosing || 0} <span className="text-xs font-normal">pkts</span>
            </div>
            <div className="text-[11px] text-amber-700 font-medium">
              Consumed: {data?.summary?.totalStockConsumed || 0} • Added: +{data?.summary?.totalStockAdded || 0}
            </div>
          </div>
        </div>

        {/* 2. TIME-SERIES PERIODIC BREAKDOWN TABLE (FOR MONTHLY OR YEARLY) */}
        {data?.periodicBreakdown && data.periodicBreakdown.length > 0 && (
          <div className="space-y-2.5 pt-1">
            <ReportSectionHeader
              icon={TrendingUp}
              iconTone="bg-blue-100 text-brand"
              title={reportType === "yearly" ? "Monthly Progression (12 Months)" : "Daily Ledger Breakdown"}
            >
              <span className="text-[11px] text-slate-600 font-mono tabular-nums bg-white px-2.5 py-1 rounded-xl border border-slate-200/80 shadow-2xs print:hidden">
                {data.periodicBreakdown.length} intervals
              </span>
            </ReportSectionHeader>

            {/* Mobile Periodic Cards */}
            <div className="lg:hidden print:hidden bg-white rounded-2xl border border-slate-200/80 shadow-xs divide-y divide-slate-100 overflow-hidden">
              {data.periodicBreakdown.map((row) => (
                <div key={row.periodKey} className="p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 text-xs">{row.label}</span>
                    <span className="text-[11px] font-mono tabular-nums text-brand bg-blue-50 px-2 py-0.5 rounded-full font-semibold">
                      {row.deliveredLiters}L Del.
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-center">
                    <div className="bg-slate-50 rounded-xl py-1.5 px-1.5">
                      <p className="text-[9px] uppercase font-semibold text-slate-400">Tea Used / Waste</p>
                      <p className="text-xs font-bold text-emerald-700 font-mono tabular-nums">
                        {row.consumedLiters}L <span className="text-rose-500 font-medium">/ {row.wasteLiters}L</span>
                      </p>
                    </div>
                    <div className="bg-slate-50 rounded-xl py-1.5 px-1.5">
                      <p className="text-[9px] uppercase font-semibold text-slate-400">Plates</p>
                      <p className="text-xs font-bold text-slate-800 font-mono tabular-nums">
                        {row.consumedPlates}<span className="text-slate-400 font-normal">/{row.preparedPlates}</span>
                      </p>
                    </div>
                    <div className="bg-slate-50 rounded-xl py-1.5 px-1.5">
                      <p className="text-[9px] uppercase font-semibold text-slate-400">OT / Biscuits</p>
                      <p className="text-xs font-bold text-brand font-mono tabular-nums">
                        {row.overtimeHeadcount} <span className="text-slate-600">/ {row.biscuitConsumed}</span>
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden lg:block print:block overflow-x-auto border border-slate-200 rounded-xl bg-white print:overflow-visible print:border-slate-300 print:rounded-none">
              <Table>
                <TableHeader className="bg-slate-50 print:bg-slate-100">
                  <TableRow>
                    <TableHead className="font-bold text-slate-700">Interval</TableHead>
                    <TableHead className="font-bold text-slate-700">Tea Delivered (L)</TableHead>
                    <TableHead className="font-bold text-slate-700">Net Consumed (L)</TableHead>
                    <TableHead className="font-bold text-slate-700">Tea Wastage (L)</TableHead>
                    <TableHead className="font-bold text-slate-700">Plates Prepared</TableHead>
                    <TableHead className="font-bold text-slate-700">Plates Consumed</TableHead>
                    <TableHead className="font-bold text-slate-700">OT Workers</TableHead>
                    <TableHead className="text-right font-bold text-slate-700">Biscuits Used</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.periodicBreakdown.map((row) => (
                    <TableRow key={row.periodKey}>
                      <TableCell className="font-semibold text-slate-900 font-mono text-xs">
                        {row.label}
                      </TableCell>
                      <TableCell className="font-mono text-indigo-700 font-bold">{row.deliveredLiters} L</TableCell>
                      <TableCell className="font-mono text-emerald-700 font-semibold">{row.consumedLiters} L</TableCell>
                      <TableCell className="font-mono text-rose-600 font-semibold">{row.wasteLiters} L</TableCell>
                      <TableCell className="font-mono text-slate-800">{row.preparedPlates}</TableCell>
                      <TableCell className="font-mono text-emerald-700 font-bold">{row.consumedPlates}</TableCell>
                      <TableCell className="font-mono text-blue-700 font-bold">{row.overtimeHeadcount}</TableCell>
                      <TableCell className="text-right font-mono text-purple-700 font-semibold">{row.biscuitConsumed} pkts</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {/* 3. MODULE A: TEA LITERS LOGISTICS & WASTAGE (SHEET 3) */}
        {(selectedModule === "ALL" || selectedModule === "TEA") && (
          <div className="space-y-2.5 pt-1">
            <ReportSectionHeader
              icon={Coffee}
              iconTone="bg-amber-100 text-amber-700"
              title="Tea Delivery & Wastage (Sheet 3)"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums bg-white px-2.5 py-1 rounded-xl border border-slate-200/80 shadow-2xs">
                <span className="text-slate-600">Del: <b>{data?.summary?.totalDeliveredLiters || 0}L</b></span>
                <span className="text-slate-300">&bull;</span>
                <span className="text-rose-600 font-bold">Waste: {data?.summary?.totalWasteLiters || 0}L ({data?.summary?.teaWastageRate || 0}%)</span>
              </div>
            </ReportSectionHeader>

            {filteredTeaLogs.length === 0 ? (
              <ModuleEmptyState
                icon={Coffee}
                iconTone="bg-amber-50 text-amber-600"
                title="No tea dispatches logged"
                subtitle="No shop floor tea logs recorded for this period."
              />
            ) : (
              <>
                {/* Mobile Tea Logistics Grouped List */}
                <div className="lg:hidden print:hidden bg-white rounded-2xl border border-slate-200/80 shadow-xs divide-y divide-slate-100 overflow-hidden">
                  {filteredTeaLogs.map((t, idx) => {
                    const isPageMatch = idx >= (teaPage - 1) * teaPageSize && idx < teaPage * teaPageSize;
                    if (!isPageMatch) return null;
                    return (
                      <div key={t._id} className="p-3.5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="font-bold text-slate-900 text-[13px] truncate">{t.departmentName}</h4>
                            <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                              {t.date} &bull; {t.shift}
                            </p>
                          </div>
                          <Badge variant={t.status === "COMPLETED" ? "success" : "warning"} className="text-[10px] shrink-0">
                            {t.status === "COMPLETED" ? "Reconciled" : "Delivered"}
                          </Badge>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5 text-center">
                          <div className="bg-blue-50/70 rounded-xl py-1.5 px-1">
                            <p className="text-[9px] font-semibold uppercase text-brand">Sent</p>
                            <p className="text-xs font-bold text-brand font-mono tabular-nums">{t.deliveredLiters}L</p>
                          </div>
                          <div className="bg-slate-50 rounded-xl py-1.5 px-1">
                            <p className="text-[9px] font-semibold uppercase text-slate-400">Ret.</p>
                            <p className="text-xs font-bold text-slate-700 font-mono tabular-nums">{t.returnedLiters || 0}L</p>
                          </div>
                          <div className="bg-emerald-50/70 rounded-xl py-1.5 px-1">
                            <p className="text-[9px] font-semibold uppercase text-emerald-600">Used</p>
                            <p className="text-xs font-bold text-emerald-700 font-mono tabular-nums">{t.consumedLiters || 0}L</p>
                          </div>
                          <div className="bg-rose-50/70 rounded-xl py-1.5 px-1">
                            <p className="text-[9px] font-semibold uppercase text-rose-500">Waste</p>
                            <p className="text-xs font-bold text-rose-600 font-mono tabular-nums">{t.wasteLiters || 0}L</p>
                          </div>
                        </div>
                        {t.deliveryPhoto && (
                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewPhoto({
                                  url: t.deliveryPhoto,
                                  module: "Tea Logistics",
                                  stage: "Kettle Delivery",
                                  reference: `${t.departmentName} (${t.shift})`,
                                  caption: `${t.deliveredLiters || 0}L Dispatched`,
                                  capturedBy: t.loggedBy || "Operator",
                                  capturedAt: t.date || "-",
                                })
                              }
                              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand cursor-pointer"
                            >
                              <Camera className="w-3.5 h-3.5" />
                              <span>Preview Delivery Photo</span>
                            </button>
                            <a
                              href={t.deliveryPhoto}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-brand"
                            >
                              <span>Open</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="hidden lg:block print:block overflow-x-auto border border-slate-200 rounded-xl bg-white print:overflow-visible print:border-slate-300 print:rounded-none">
                  <Table>
                    <TableHeader className="bg-slate-50 print:bg-slate-100">
                      <TableRow>
                        <TableHead className="font-bold text-slate-700">Department</TableHead>
                        <TableHead className="font-bold text-slate-700">Date</TableHead>
                        <TableHead className="font-bold text-slate-700">Shift</TableHead>
                        <TableHead className="font-bold text-slate-700">Delivered (L)</TableHead>
                        <TableHead className="font-bold text-slate-700">Returned (L)</TableHead>
                        <TableHead className="font-bold text-slate-700">Net Consumed (L)</TableHead>
                        <TableHead className="font-bold text-slate-700">Wastage (L)</TableHead>
                        <TableHead className="text-right font-bold text-slate-700">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredTeaLogs.map((t, idx) => {
                        const isPageMatch = idx >= (teaPage - 1) * teaPageSize && idx < teaPage * teaPageSize;
                        return (
                          <TableRow key={t._id} className={isPageMatch || isPrinting ? "" : "hidden print:table-row"}>
                            <TableCell className="font-semibold text-slate-900">{t.departmentName}</TableCell>
                            <TableCell className="font-mono text-xs text-slate-600">{t.date}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="font-mono text-[10px]">
                                {t.shift}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-mono font-bold text-indigo-700">{t.deliveredLiters} L</TableCell>
                            <TableCell className="font-mono text-slate-600">{t.returnedLiters || 0} L</TableCell>
                            <TableCell className="font-mono font-bold text-emerald-700">{t.consumedLiters || 0} L</TableCell>
                            <TableCell className="font-mono font-bold text-rose-600">{t.wasteLiters || 0} L</TableCell>
                            <TableCell className="text-right">
                              <Badge variant={t.status === "COMPLETED" ? "success" : "warning"} className="text-[10px]">
                                {t.status === "COMPLETED" ? "Reconciled" : "Delivered"}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>

                {filteredTeaLogs.length > 5 && (
                  <div className="p-3 border border-slate-200/80 rounded-2xl lg:rounded-xl bg-white lg:bg-slate-50/70 print:hidden">
                    <Pagination
                      currentPage={teaPage}
                      totalPages={Math.ceil(filteredTeaLogs.length / teaPageSize) || 1}
                      totalItems={filteredTeaLogs.length}
                      pageSize={teaPageSize}
                      onPageChange={setTeaPage}
                      onPageSizeChange={(newSize) => {
                        setTeaPageSize(newSize);
                        setTeaPage(1);
                      }}
                      pageSizeOptions={[5, 10, 20]}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* 4. MODULE B: CANTEEN COUNTERS & PLATES (SHEETS 1 & 2) */}
        {(selectedModule === "ALL" || selectedModule === "COUNTERS") && (
          <div className="space-y-2.5 pt-1">
            <ReportSectionHeader
              icon={UtensilsCrossed}
              iconTone="bg-emerald-100 text-emerald-700"
              title="Meal Counters & Plates (Sheets 1 & 2)"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums bg-white px-2.5 py-1 rounded-xl border border-slate-200/80 shadow-2xs">
                <span className="text-slate-600">Prep: <b>{data?.summary?.totalPreparedPlates || 0}</b></span>
                <span className="text-slate-300">&bull;</span>
                <span className="text-emerald-700 font-bold">Used: {data?.summary?.totalConsumedPlates || 0}</span>
                <span className="text-slate-300">&bull;</span>
                <span className="text-brand font-bold">Bal: {data?.summary?.totalBalancePlates || 0}</span>
              </div>
            </ReportSectionHeader>

            {filteredCounterLogs.length === 0 ? (
              <ModuleEmptyState
                icon={UtensilsCrossed}
                iconTone="bg-emerald-50 text-emerald-600"
                title="No meal counter audits"
                subtitle="No counter plate reconciliation entries for this period."
              />
            ) : (
              <>
                {/* Mobile Counter Grouped List */}
                <div className="lg:hidden print:hidden bg-white rounded-2xl border border-slate-200/80 shadow-xs divide-y divide-slate-100 overflow-hidden">
                  {filteredCounterLogs.map((c, idx) => {
                    const isPageMatch = idx >= (counterPage - 1) * counterPageSize && idx < counterPage * counterPageSize;
                    if (!isPageMatch) return null;
                    return (
                      <div key={c._id} className="p-3.5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="font-bold text-slate-900 text-[13px] truncate">{getCounterTitle(c)}</h4>
                            <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                              {c.date} &bull; {getShiftLabel(c.shift)}
                            </p>
                          </div>
                          <Badge
                            variant={c.status === "CLOSED" ? "indigo" : c.status === "OPEN" ? "success" : "outline"}
                            className="text-[10px] shrink-0"
                          >
                            {c.status === "CLOSED" ? "Closed" : c.status === "OPEN" ? "Active" : "Awaiting"}
                          </Badge>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 text-center">
                          <div className="bg-slate-50 rounded-xl py-1.5 px-2">
                            <p className="text-[9px] font-semibold uppercase text-slate-400">Prepared</p>
                            <p className="text-xs font-bold text-slate-800 font-mono tabular-nums">{c.totalPlates || 0}</p>
                          </div>
                          <div className="bg-emerald-50/70 rounded-xl py-1.5 px-2">
                            <p className="text-[9px] font-semibold uppercase text-emerald-600">Consumed</p>
                            <p className="text-xs font-bold text-emerald-700 font-mono tabular-nums">{c.consumedPlates || 0}</p>
                          </div>
                          <div className="bg-blue-50/70 rounded-xl py-1.5 px-2">
                            <p className="text-[9px] font-semibold uppercase text-brand">Balance</p>
                            <p className="text-xs font-bold text-brand font-mono tabular-nums">{c.balancePlates || 0}</p>
                          </div>
                        </div>
                        {(c.openingPhoto || c.closingPhoto) && (
                          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
                            {c.openingPhoto && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewPhoto({
                                    url: c.openingPhoto,
                                    module: "Meal Counter",
                                    stage: "Counter Opening",
                                    reference: getCounterTitle(c),
                                    caption: `${c.totalPlates || 0} plates prepared`,
                                    capturedBy: c.loggedBy || "Operator",
                                    capturedAt: c.date || "-",
                                  })
                                }
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-lg cursor-pointer"
                              >
                                <Camera className="w-3 h-3" />
                                <span>Opening Photo</span>
                              </button>
                            )}
                            {c.closingPhoto && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewPhoto({
                                    url: c.closingPhoto,
                                    module: "Meal Counter",
                                    stage: "Counter Closing",
                                    reference: getCounterTitle(c),
                                    caption: `${c.consumedPlates || 0} plates served`,
                                    capturedBy: c.loggedBy || "Operator",
                                    capturedAt: c.date || "-",
                                  })
                                }
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand bg-blue-50 border border-blue-200 px-2 py-1 rounded-lg cursor-pointer"
                              >
                                <Camera className="w-3 h-3" />
                                <span>Closing Photo</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="hidden lg:block print:block overflow-x-auto border border-slate-200 rounded-xl bg-white print:overflow-visible print:border-slate-300 print:rounded-none">
                  <Table>
                    <TableHeader className="bg-slate-50 print:bg-slate-100">
                      <TableRow>
                        <TableHead className="font-bold text-slate-700">Counter Name</TableHead>
                        <TableHead className="font-bold text-slate-700">Date</TableHead>
                        <TableHead className="font-bold text-slate-700">Shift</TableHead>
                        <TableHead className="font-bold text-slate-700">Status</TableHead>
                        <TableHead className="font-bold text-slate-700">Prepared Plates</TableHead>
                        <TableHead className="font-bold text-slate-700">Consumed Plates</TableHead>
                        <TableHead className="text-right font-bold text-slate-700">Leftover Balance</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredCounterLogs.map((c, idx) => {
                        const isPageMatch = idx >= (counterPage - 1) * counterPageSize && idx < counterPage * counterPageSize;
                        return (
                          <TableRow key={c._id} className={isPageMatch || isPrinting ? "" : "hidden print:table-row"}>
                            <TableCell className="font-semibold text-slate-900">{getCounterTitle(c)}</TableCell>
                            <TableCell className="font-mono text-xs text-slate-600">{c.date}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="font-mono text-[10px]">
                                {getShiftLabel(c.shift)}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={c.status === "CLOSED" ? "indigo" : c.status === "OPEN" ? "success" : "outline"}
                                className="text-[10px]"
                              >
                                {c.status === "CLOSED" ? "Closed & Verified" : c.status === "OPEN" ? "Active" : "Awaiting"}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-mono text-slate-800">{c.totalPlates || 0}</TableCell>
                            <TableCell className="font-mono font-bold text-emerald-700">{c.consumedPlates || 0}</TableCell>
                            <TableCell className="font-mono font-bold text-right text-indigo-700">{c.balancePlates || 0}</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>

                {filteredCounterLogs.length > 5 && (
                  <div className="p-3 border border-slate-200/80 rounded-2xl lg:rounded-xl bg-white lg:bg-slate-50/70 print:hidden">
                    <Pagination
                      currentPage={counterPage}
                      totalPages={Math.ceil(filteredCounterLogs.length / counterPageSize) || 1}
                      totalItems={filteredCounterLogs.length}
                      pageSize={counterPageSize}
                      onPageChange={setCounterPage}
                      onPageSizeChange={(newSize) => {
                        setCounterPageSize(newSize);
                        setCounterPage(1);
                      }}
                      pageSizeOptions={[5, 10, 20]}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* 5. MODULE C: FACTORY OVERTIME (OT) HEADCOUNT DOSSIER */}
        {(selectedModule === "ALL" || selectedModule === "OVERTIME") && (
          <div className="space-y-2.5 pt-1">
            <ReportSectionHeader
              icon={Clock}
              iconTone="bg-sky-100 text-sky-700"
              title="Factory Overtime (OT) Roster"
            >
              <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-mono tabular-nums bg-white px-2.5 py-1 rounded-xl border border-slate-200/80 shadow-2xs">
                <span className="text-brand font-bold">Total: {data?.summary?.totalOvertimeCount || 0}</span>
                <span className="text-slate-300">&bull;</span>
                <span className="text-slate-700">BAL: {data?.summary?.totalBalOT ?? ((data?.summary?.totalThreeHourOT || 0) + (data?.summary?.totalTwoHourOT || 0))} (3h: {data?.summary?.totalThreeHourOT || 0} / 2h: {data?.summary?.totalTwoHourOT || 0})</span>
                <span className="text-slate-300">&bull;</span>
                <span className="text-teal-700 font-semibold">Contract: {data?.summary?.totalContractOT || 0}</span>
              </div>
            </ReportSectionHeader>

            {filteredOvertimeLogs.length === 0 ? (
              <ModuleEmptyState
                icon={Clock}
                iconTone="bg-sky-50 text-sky-600"
                title="No overtime rosters"
                subtitle="No BAL or Contract Labour OT attendance submitted yet."
              />
            ) : (
              <>
                {/* Mobile Overtime Grouped List */}
                <div className="lg:hidden print:hidden bg-white rounded-2xl border border-slate-200/80 shadow-xs divide-y divide-slate-100 overflow-hidden">
                  {filteredOvertimeLogs.map((o, idx) => {
                    const isPageMatch = idx >= (otPage - 1) * otPageSize && idx < otPage * otPageSize;
                    if (!isPageMatch) return null;
                    const balSub = (o.threeHourCount || 0) + (o.twoHourCount || 0);
                    const conSub = (o.contractThreeHourCount || 0) + (o.contractTwoHourCount || 0);
                    return (
                      <div key={o._id} className="p-3.5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="font-bold text-slate-900 text-[13px] truncate">{o.departmentName}</h4>
                            <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                              {o.date} &bull; {o.shift} &bull; {o.loggedBy || "Supervisor"}
                            </p>
                          </div>
                          <span className="text-[11px] font-mono tabular-nums font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full shrink-0">
                            {o.totalCount || balSub + conSub} Total
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 text-center">
                          <div className="bg-blue-50/70 border border-blue-100 rounded-xl py-1.5 px-2">
                            <p className="text-[9px] font-bold uppercase text-brand">BAL ({balSub})</p>
                            <p className="text-xs font-bold text-slate-900 font-mono tabular-nums">
                              3h: {o.threeHourCount || 0} &bull; 2h: {o.twoHourCount || 0}
                            </p>
                          </div>
                          <div className="bg-teal-50/70 border border-teal-100 rounded-xl py-1.5 px-2">
                            <p className="text-[9px] font-bold uppercase text-teal-700">Contract ({conSub})</p>
                            <p className="text-xs font-bold text-teal-900 font-mono tabular-nums">
                              3h: {o.contractThreeHourCount || 0} &bull; 2h: {o.contractTwoHourCount || 0}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="hidden lg:block print:block overflow-x-auto border border-slate-200 rounded-xl bg-white print:overflow-visible print:border-slate-300 print:rounded-none">
                  <Table>
                    <TableHeader className="bg-slate-50 print:bg-slate-100">
                      <TableRow>
                        <TableHead className="font-bold text-slate-700">Department Bay</TableHead>
                        <TableHead className="font-bold text-slate-700">Date</TableHead>
                        <TableHead className="font-bold text-slate-700">Shift</TableHead>
                        <TableHead className="font-bold text-brand">BAL 3h</TableHead>
                        <TableHead className="font-bold text-indigo-700">BAL 2h</TableHead>
                        <TableHead className="font-bold text-teal-700">Contract 3h</TableHead>
                        <TableHead className="font-bold text-teal-600">Contract 2h</TableHead>
                        <TableHead className="font-bold text-slate-700">Total OT</TableHead>
                        <TableHead className="text-right font-bold text-slate-700">Supervisor Sign-off</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredOvertimeLogs.map((o, idx) => {
                        const isPageMatch = idx >= (otPage - 1) * otPageSize && idx < otPage * otPageSize;
                        return (
                          <TableRow key={o._id} className={isPageMatch || isPrinting ? "" : "hidden print:table-row"}>
                            <TableCell className="font-semibold text-slate-900">{o.departmentName}</TableCell>
                            <TableCell className="font-mono text-xs text-slate-600">{o.date}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="font-mono text-[10px]">
                                {o.shift}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-mono font-bold text-brand">{o.threeHourCount || 0}</TableCell>
                            <TableCell className="font-mono font-bold text-indigo-700">{o.twoHourCount || 0}</TableCell>
                            <TableCell className="font-mono font-bold text-teal-700">{o.contractThreeHourCount || 0}</TableCell>
                            <TableCell className="font-mono font-bold text-teal-600">{o.contractTwoHourCount || 0}</TableCell>
                            <TableCell className="font-mono font-extrabold text-emerald-700">{o.totalCount || 0}</TableCell>
                            <TableCell className="text-right text-slate-600 text-xs font-medium">{o.loggedBy || "Supervisor"}</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>

                {filteredOvertimeLogs.length > 5 && (
                  <div className="p-3 border border-slate-200/80 rounded-2xl lg:rounded-xl bg-white lg:bg-slate-50/70 print:hidden">
                    <Pagination
                      currentPage={otPage}
                      totalPages={Math.ceil(filteredOvertimeLogs.length / otPageSize) || 1}
                      totalItems={filteredOvertimeLogs.length}
                      pageSize={otPageSize}
                      onPageChange={setOtPage}
                      onPageSizeChange={(newSize) => {
                        setOtPageSize(newSize);
                        setOtPage(1);
                      }}
                      pageSizeOptions={[5, 10, 20]}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* 6. MODULE D: BISCUIT & PANTRY INVENTORY AUDIT (SHEET 4) */}
        {(selectedModule === "ALL" || selectedModule === "BISCUITS") && (
          <div className="space-y-2.5 pt-1">
            <ReportSectionHeader
              icon={Package}
              iconTone="bg-violet-100 text-violet-700"
              title="Biscuit & Pantry Stock (Sheet 4)"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums bg-white px-2.5 py-1 rounded-xl border border-slate-200/80 shadow-2xs">
                <span className="text-slate-600">Open: <b>{data?.summary?.totalStockOpening || 0}</b></span>
                <span className="text-slate-300">&bull;</span>
                <span className="text-brand font-bold">+{data?.summary?.totalStockAdded || 0}</span>
                <span className="text-slate-300">&bull;</span>
                <span className="text-emerald-700 font-bold">Close: {data?.summary?.totalStockClosing || 0} pkts</span>
              </div>
            </ReportSectionHeader>

            {filteredStockLogs.length === 0 ? (
              <ModuleEmptyState
                icon={Package}
                iconTone="bg-violet-50 text-violet-600"
                title="No biscuit pantry audits"
                subtitle="No opening/closing stock roll-overs recorded for this period."
              />
            ) : (
              <>
                {/* Mobile Biscuit Ledger Grouped List */}
                <div className="lg:hidden print:hidden bg-white rounded-2xl border border-slate-200/80 shadow-xs divide-y divide-slate-100 overflow-hidden">
                  {filteredStockLogs.map((s, idx) => {
                    const isPageMatch = idx >= (biscuitPage - 1) * biscuitPageSize && idx < biscuitPage * biscuitPageSize;
                    if (!isPageMatch) return null;
                    return (
                      <div key={s._id} className="p-3.5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="font-bold text-slate-900 text-[13px] truncate">{s.productName}</h4>
                            <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                              {s.date} &bull; S1: {s.shift1Consumption} &bull; S2: {s.shift2Consumption}
                            </p>
                          </div>
                          <span className="text-[11px] font-mono tabular-nums font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full shrink-0">
                            {s.closingStock} pkts
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 text-center">
                          <div className="bg-slate-50 rounded-xl py-1.5 px-2">
                            <p className="text-[9px] font-semibold uppercase text-slate-400">Opening</p>
                            <p className="text-xs font-bold text-slate-800 font-mono tabular-nums">{s.openingStock}</p>
                          </div>
                          <div className="bg-blue-50/70 rounded-xl py-1.5 px-2">
                            <p className="text-[9px] font-semibold uppercase text-brand">Added</p>
                            <p className="text-xs font-bold text-brand font-mono tabular-nums">+{s.newAddedStock}</p>
                          </div>
                          <div className="bg-amber-50/70 rounded-xl py-1.5 px-2">
                            <p className="text-[9px] font-semibold uppercase text-amber-600">Consumed</p>
                            <p className="text-xs font-bold text-amber-700 font-mono tabular-nums">{s.totalConsumption}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="hidden lg:block print:block overflow-x-auto border border-slate-200 rounded-xl bg-white print:overflow-visible print:border-slate-300 print:rounded-none">
                  <Table>
                    <TableHeader className="bg-slate-50 print:bg-slate-100">
                      <TableRow>
                        <TableHead className="font-bold text-slate-700">Product</TableHead>
                        <TableHead className="font-bold text-slate-700">Date</TableHead>
                        <TableHead className="font-bold text-slate-700">Opening Stock</TableHead>
                        <TableHead className="font-bold text-slate-700">Fresh Deliveries</TableHead>
                        <TableHead className="font-bold text-slate-700">Shift 1 Used</TableHead>
                        <TableHead className="font-bold text-slate-700">Shift 2 Used</TableHead>
                        <TableHead className="font-bold text-slate-700">Total Consumed</TableHead>
                        <TableHead className="text-right font-bold text-slate-700">Closing Balance</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredStockLogs.map((s, idx) => {
                        const isPageMatch = idx >= (biscuitPage - 1) * biscuitPageSize && idx < biscuitPage * biscuitPageSize;
                        return (
                          <TableRow key={s._id} className={isPageMatch || isPrinting ? "" : "hidden print:table-row"}>
                            <TableCell className="font-semibold text-slate-900">{s.productName}</TableCell>
                            <TableCell className="font-mono text-xs text-slate-600">{s.date}</TableCell>
                            <TableCell className="font-mono">{s.openingStock}</TableCell>
                            <TableCell className="font-mono text-indigo-700 font-bold">+{s.newAddedStock}</TableCell>
                            <TableCell className="font-mono text-slate-700">{s.shift1Consumption}</TableCell>
                            <TableCell className="font-mono text-slate-700">{s.shift2Consumption}</TableCell>
                            <TableCell className="font-mono font-bold text-amber-700">{s.totalConsumption}</TableCell>
                            <TableCell className="font-mono font-bold text-right text-emerald-700">{s.closingStock} pkts</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>

                {filteredStockLogs.length > 5 && (
                  <div className="p-3 border border-slate-200/80 rounded-2xl lg:rounded-xl bg-white lg:bg-slate-50/70 print:hidden">
                    <Pagination
                      currentPage={biscuitPage}
                      totalPages={Math.ceil(filteredStockLogs.length / biscuitPageSize) || 1}
                      totalItems={filteredStockLogs.length}
                      pageSize={biscuitPageSize}
                      onPageChange={setBiscuitPage}
                      onPageSizeChange={(newSize) => {
                        setBiscuitPageSize(newSize);
                        setBiscuitPage(1);
                      }}
                      pageSizeOptions={[5, 10, 20]}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* 6B. MODULE D2: GARBAGE & WASTE STORAGE LOG */}
        {(selectedModule === "ALL" || selectedModule === "GARBAGE") && (
          <div className="space-y-2.5 pt-1">
            <ReportSectionHeader
              icon={Trash2}
              iconTone="bg-emerald-100 text-emerald-700"
              title="Garbage & Waste Log (kg)"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums bg-white px-2.5 py-1 rounded-xl border border-slate-200/80 shadow-2xs flex-wrap">
                <span className="text-amber-700">Food: <b>{data?.summary?.totalFoodWasteKg || 0}kg</b></span>
                <span className="text-slate-300">&bull;</span>
                <span className="text-blue-700">Dry: <b>{data?.summary?.totalDryWasteKg || 0}kg</b></span>
                <span className="text-slate-300">&bull;</span>
                <span className="text-cyan-700">Wet: <b>{data?.summary?.totalWetWasteKg || 0}kg</b></span>
                <span className="text-slate-300">&bull;</span>
                <span className="text-emerald-700 font-bold">Total: {data?.summary?.totalGarbageWasteKg || 0}kg</span>
              </div>
            </ReportSectionHeader>

            {filteredGarbageLogs.length === 0 ? (
              <ModuleEmptyState
                icon={Trash2}
                iconTone="bg-emerald-50 text-emerald-600"
                title="No garbage entries logged"
                subtitle="No food, dry, or wet waste entries recorded for this period."
              />
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50/80">
                      <TableHead className="text-[11px] font-bold">Date</TableHead>
                      <TableHead className="text-[11px] font-bold">Food (kg)</TableHead>
                      <TableHead className="text-[11px] font-bold">Dry (kg)</TableHead>
                      <TableHead className="text-[11px] font-bold">Wet (kg)</TableHead>
                      <TableHead className="text-[11px] font-bold">Total (kg)</TableHead>
                      <TableHead className="text-[11px] font-bold">Photos</TableHead>
                      <TableHead className="text-[11px] font-bold">Logged By</TableHead>
                      <TableHead className="text-[11px] font-bold">Remarks</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredGarbageLogs.map((g) => (
                      <TableRow key={g._id}>
                        <TableCell className="text-xs font-mono">{g.date}</TableCell>
                        <TableCell className="text-xs font-mono">{g.foodWasteKg || 0} kg</TableCell>
                        <TableCell className="text-xs font-mono">{g.dryWasteKg || 0} kg</TableCell>
                        <TableCell className="text-xs font-mono">{g.wetWasteKg || 0} kg</TableCell>
                        <TableCell className="text-xs font-mono font-bold text-emerald-700">
                          {g.totalWasteKg || 0} kg
                        </TableCell>
                        <TableCell className="text-xs">
                          <div className="flex items-center gap-1 flex-wrap">
                            {(g.photos || []).map((p, idx) => (
                              <a
                                key={p.url + idx}
                                href={p.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold hover:bg-emerald-100"
                              >
                                Photo #{idx + 1}
                              </a>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-slate-700">{g.loggedBy || "Operator"}</TableCell>
                        <TableCell className="text-xs text-slate-500 max-w-xs truncate">{g.remarks || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        )}

        {/* 7. MODULE E: CHECKSHEET COMPLIANCE STATUS BREAKDOWN */}
        {(selectedModule === "ALL" || selectedModule === "CHECKSHEETS") && (
          <div className="space-y-2.5 pt-1">
            <ReportSectionHeader
              icon={CheckCircle2}
              iconTone="bg-blue-100 text-brand"
              title="Checksheets SLA Status (Main & JH)"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums font-semibold text-slate-600 bg-white px-2.5 py-1 rounded-xl border border-slate-200/80 shadow-2xs">
                <span>{data?.summary?.filledChecksheets || 0} Done</span>
                <span className="text-slate-300">&bull;</span>
                <span className="text-amber-700">{data?.summary?.pendingChecksheets || 0} Due</span>
                <span className="text-slate-300">&bull;</span>
                <span className="text-brand font-bold">{data?.summary?.fillupPercentage || 0}% SLA</span>
              </div>
            </ReportSectionHeader>

            {filteredChecksheets.length === 0 ? (
              <div className="p-6 text-center bg-slate-50 rounded-2xl border border-slate-200/80 text-xs text-slate-500 print:p-2.5 print:my-1.5 print:text-[10px] print:bg-white print:border-dashed">
                No checksheets match your current search or filters.
              </div>
            ) : (
              <>
                {/* Mobile Native Grouped List */}
                <div className="lg:hidden print:hidden bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden shadow-xs">
                  {filteredChecksheets
                    .slice((checksheetPage - 1) * checksheetPageSize, checksheetPage * checksheetPageSize)
                    .map((cs) => {
                      const isFilled = (data?.submissions || []).some(
                        (s) =>
                          s.checkSheet?._id === cs._id ||
                          s.checkSheet === cs._id ||
                          s.checkSheet?.code === cs.code
                      );
                      return (
                        <div key={cs._id} className="p-3.5 flex items-center justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-mono font-bold text-brand">{cs.code}</span>
                              <span className="text-[10px] text-slate-400 font-medium uppercase">
                                {cs.frequency || "Daily"} • {cs.slaHours ? `${cs.slaHours}h SLA` : "Daily"}
                              </span>
                            </div>
                            <p className="font-semibold text-slate-900 text-[13px] leading-snug line-clamp-2">
                              {cs.title}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">{cs.category || "Hygiene"}</p>
                          </div>
                          {isFilled ? (
                            <Badge variant="success" className="text-[10px] shrink-0">
                              Executed
                            </Badge>
                          ) : (
                            <Badge variant="warning" className="text-[10px] shrink-0">
                              Due
                            </Badge>
                          )}
                        </div>
                      );
                    })}
                </div>

                {/* Desktop & Print Table */}
                <div className="hidden lg:block print:block overflow-x-auto border border-slate-200 rounded-xl bg-white print:overflow-visible print:border-slate-300 print:rounded-none">
                  <Table>
                    <TableHeader className="bg-slate-50 print:bg-slate-100">
                      <TableRow>
                        <TableHead className="font-bold text-slate-700">Code</TableHead>
                        <TableHead className="font-bold text-slate-700">Check Sheet Title / Machine</TableHead>
                        <TableHead className="font-bold text-slate-700">Category</TableHead>
                        <TableHead className="font-bold text-slate-700">Frequency</TableHead>
                        <TableHead className="font-bold text-slate-700">SLA Target</TableHead>
                        <TableHead className="text-right font-bold text-slate-700">Compliance Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredChecksheets.map((cs, idx) => {
                        const isPageMatch = idx >= (checksheetPage - 1) * checksheetPageSize && idx < checksheetPage * checksheetPageSize;
                        const isFilled = (data?.submissions || []).some(
                          (s) =>
                            s.checkSheet?._id === cs._id ||
                            s.checkSheet === cs._id ||
                            s.checkSheet?.code === cs.code
                        );

                        return (
                          <TableRow key={cs._id} className={isPageMatch || isPrinting ? "" : "hidden print:table-row"}>
                            <TableCell className="font-mono font-bold text-indigo-700 print:text-black">{cs.code}</TableCell>
                            <TableCell className="font-semibold text-slate-900 print:text-black">{cs.title}</TableCell>
                            <TableCell className="text-slate-500 text-xs print:text-slate-700">{cs.category || "Hygiene"}</TableCell>
                            <TableCell className="text-slate-500 text-xs uppercase print:text-slate-700">{cs.frequency || "Daily"}</TableCell>
                            <TableCell className="text-slate-500 text-xs font-mono print:text-slate-700">{cs.slaHours ? `${cs.slaHours}h Target` : "Daily"}</TableCell>
                            <TableCell className="text-right">
                              {isFilled ? (
                                <Badge variant="success" className="text-[10px] print:border print:border-emerald-700 print:text-emerald-900">
                                  Executed &amp; Signed
                                </Badge>
                              ) : (
                                <Badge variant="warning" className="text-[10px] print:border print:border-amber-700 print:text-amber-900">
                                  Action Due
                                </Badge>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>

                {filteredChecksheets.length > 10 && (
                  <div className="p-2.5 rounded-2xl border border-slate-200/80 bg-white lg:rounded-xl lg:bg-slate-50/70 print:hidden">
                    <Pagination
                      currentPage={checksheetPage}
                      totalPages={Math.ceil(filteredChecksheets.length / checksheetPageSize) || 1}
                      totalItems={filteredChecksheets.length}
                      pageSize={checksheetPageSize}
                      onPageChange={setChecksheetPage}
                      onPageSizeChange={(newSize) => {
                        setChecksheetPageSize(newSize);
                        setChecksheetPage(1);
                      }}
                      pageSizeOptions={[10, 20, 50]}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* 8. MODULE F: OPERATOR VISUAL PHOTO EVIDENCE (CROSS-DEVICE VIEW & DIRECT LINKS) */}
        {(selectedModule === "ALL" ||
          selectedModule === "PHOTOS" ||
          selectedModule === "TEA" ||
          selectedModule === "COUNTERS" ||
          selectedModule === "GARBAGE" ||
          selectedModule === "CHECKSHEETS") && (
          <div className="space-y-2.5 pt-1 print:hidden">
            <ReportSectionHeader
              icon={Camera}
              iconTone="bg-indigo-100 text-indigo-700"
              title="Operator Photo Evidence"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums font-semibold text-slate-600 bg-white px-2.5 py-1 rounded-xl border border-slate-200/80 shadow-2xs">
                <span>{filteredPhotos.length} Photo(s)</span>
              </div>
            </ReportSectionHeader>

            {filteredPhotos.length === 0 ? (
              <ModuleEmptyState
                icon={Camera}
                iconTone="bg-indigo-50 text-indigo-600"
                title="No photo evidence uploaded"
                subtitle="No checksheet, counter, or tea delivery photos captured for this selection."
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredPhotos.map((p, idx) => (
                  <div
                    key={`${p.url}-${idx}`}
                    className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewPhoto(p)}
                      className="relative w-full h-44 bg-slate-100 overflow-hidden cursor-pointer group block"
                      title="Tap to preview full photo"
                    >
                      <img
                        src={p.thumbUrl || p.url}
                        alt={p.caption || p.stage || "Evidence"}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                      />
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-lg bg-slate-900/75 text-white text-[10px] font-bold uppercase tracking-wide backdrop-blur-xs">
                        {p.module}
                      </span>
                    </button>
                    <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between">
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-[11px] font-bold text-indigo-700 truncate">{p.stage}</p>
                        <p className="text-xs font-bold text-slate-900 truncate">{p.reference}</p>
                        {p.caption && <p className="text-[11px] text-slate-500 line-clamp-1">{p.caption}</p>}
                        <p className="text-[10px] font-mono text-slate-400 truncate">
                          {p.capturedBy} &bull; {p.capturedAt}
                        </p>
                      </div>
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewPhoto(p)}
                          className="text-xs font-semibold text-slate-700 hover:text-brand cursor-pointer"
                        >
                          Preview
                        </button>
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline"
                        >
                          <span>Open Photo</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Mobile Compact Governance Sign-Off Strip */}
        <div className="lg:hidden print:hidden rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-brand" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-navy">
                Governance Sign-Off
              </span>
            </div>
            <Badge variant="success" className="text-[10px]">Verified &amp; Locked</Badge>
          </div>
          <div className="grid grid-cols-3 gap-2 text-[10px]">
            <div className="bg-white rounded-xl p-2 border border-slate-200/70">
              <p className="text-slate-400 font-semibold uppercase">Prepared</p>
              <p className="font-bold text-slate-900 truncate mt-0.5">Suresh G.</p>
            </div>
            <div className="bg-white rounded-xl p-2 border border-slate-200/70">
              <p className="text-slate-400 font-semibold uppercase">HACCP Audit</p>
              <p className="font-bold text-slate-900 truncate mt-0.5">Kavita J.</p>
            </div>
            <div className="bg-white rounded-xl p-2 border border-slate-200/70">
              <p className="text-slate-400 font-semibold uppercase">Authorized</p>
              <p className="font-bold text-slate-900 truncate mt-0.5">Super Admin</p>
            </div>
          </div>
          <p className="text-[10px] text-slate-400 text-center pt-0.5">
            Bajaj Auto Plant II • Use <b className="text-slate-600">Save PDF</b> for full A4 signature sheet
          </p>
        </div>

        {/* ========================================================================= */}
        {/* OFFICIAL 3-TIER SIGN-OFF FOOTER (VISIBLE IN DESKTOP AND PDF/PRINT)       */}
        {/* ========================================================================= */}
        <div className="hidden lg:block print:block pt-6 border-t-2 border-slate-900 mt-6 print:break-inside-avoid">
          <div className="text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-4 text-center print:text-black">
            Official Factory Canteen Operations Governance &amp; Verification Sign-Off
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center text-xs">
            {/* Box 1: Prepared By (Floor Supervisor) */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 print:bg-white print:border-slate-800 space-y-2">
              <div className="font-bold text-slate-900 print:text-black">1. Prepared &amp; Reconciled By</div>
              <p className="text-[10px] text-slate-500 print:text-black">Canteen Floor Operations In-charge</p>
              <div className="h-10 border-b border-dashed border-slate-300 print:border-black flex items-end justify-center pb-1 font-mono text-[11px] text-slate-700 font-semibold">
                Suresh Gaikwad (Operator 2)
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400 print:text-black pt-1">
                <span>Emp ID: BAJ-OP2-01</span>
                <span>Date: {data?.period || date}</span>
              </div>
            </div>

            {/* Box 2: Audited By (HACCP Inspector) */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 print:bg-white print:border-slate-800 space-y-2">
              <div className="font-bold text-slate-900 print:text-black">2. Verified &amp; Audited By</div>
              <p className="text-[10px] text-slate-500 print:text-black">Food Safety &amp; HACCP Quality Officer</p>
              <div className="h-10 border-b border-dashed border-slate-300 print:border-black flex items-end justify-center pb-1 font-mono text-[11px] text-slate-700 font-semibold">
                Kavita Joshi (Quality Lead)
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400 print:text-black pt-1">
                <span>HACCP Stamp: VERIFIED</span>
                <span>Status: Compliant</span>
              </div>
            </div>

            {/* Box 3: Authorized By (Plant Operations Head) */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 print:bg-white print:border-slate-800 space-y-2">
              <div className="font-bold text-slate-900 print:text-black">3. Authorized &amp; Dispatched By</div>
              <p className="text-[10px] text-slate-500 print:text-black">Head of Plant Administration &amp; Operations</p>
              <div className="h-10 border-b border-dashed border-slate-300 print:border-black flex items-end justify-center pb-1 font-mono text-[11px] text-slate-700 font-semibold">
                Super Administrator (Plant II)
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400 print:text-black pt-1">
                <span>Auth Seal: APPROVED</span>
                <span>Digital Ledger Locked</span>
              </div>
            </div>
          </div>

          <div className="text-center text-[10px] text-slate-400 print:text-slate-600 pt-4">
            &copy; {currentYear} Bajaj Auto Limited &bull; Bajaj Plant II &bull; Generated digitally for Bajaj Plant II Canteen Operations
          </div>
        </div>
      </div>
      {/* Photo Evidence Lightbox Dialog */}
      {previewPhoto && (
        <Dialog open={Boolean(previewPhoto)} onOpenChange={() => setPreviewPhoto(null)}>
          <DialogContent onClose={() => setPreviewPhoto(null)} className="max-w-2xl bg-white p-4">
            <DialogHeader>
              <DialogTitle className="text-sm font-bold flex items-center gap-2">
                <Camera className="w-4 h-4 text-brand" />
                <span className="truncate">
                  {previewPhoto.module || "Evidence"} &bull; {previewPhoto.stage || "Photo Proof"}
                </span>
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-2.5">
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950 flex items-center justify-center">
                <img
                  src={previewPhoto.url}
                  alt={previewPhoto.caption || "Photo evidence"}
                  className="w-full h-auto max-h-[68vh] object-contain"
                />
              </div>
              <div className="text-xs text-slate-600 space-y-0.5">
                <p className="font-bold text-slate-900">{previewPhoto.reference}</p>
                {previewPhoto.caption && <p>{previewPhoto.caption}</p>}
                <p className="text-[11px] font-mono text-slate-400">
                  {previewPhoto.capturedBy} &bull; {previewPhoto.capturedAt}
                </p>
              </div>
            </div>
            <DialogFooter className="flex items-center justify-between gap-2 pt-2">
              <a
                href={previewPhoto.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand text-white text-xs font-bold hover:bg-primary-hover transition"
              >
                <span>Open Full Photo</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <Button variant="outline" size="sm" onClick={() => setPreviewPhoto(null)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
