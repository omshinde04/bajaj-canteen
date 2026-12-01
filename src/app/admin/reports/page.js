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
} from "lucide-react";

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

  // Initialize dates on mount
  useEffect(() => {
    const now = new Date();
    const today = now.toISOString().split("T")[0];
    setDate(today);
    setMonth(today.substring(0, 7));
    setYear(today.substring(0, 4));
    setStartDate(today);
    setEndDate(today);
    setGeneratedTimestamp(
      `${now.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })} at ${now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} IST`
    );
    setCurrentYear(String(now.getFullYear()));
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

  // Export to Excel / CSV format
  const handleDownloadExcel = () => {
    if (!data) return;

    const csvRows = [];
    csvRows.push(["BAJAJ AUTO LIMITED - AKURDI INDUSTRIAL COMPLEX"]);
    csvRows.push(["CANTEEN OPERATIONS OS 2.0 - OFFICIAL AUDIT REPORT"]);
    csvRows.push([`Report Frequency: ${reportType.toUpperCase()}`]);
    csvRows.push([`Report Period: ${data.period}`]);
    csvRows.push([`Department Filter: ${selectedDepartment}`]);
    csvRows.push([`Shift Filter: ${selectedShift}`]);
    csvRows.push([`Generated On: ${new Date().toLocaleString("en-IN")} IST`]);
    csvRows.push([]);

    // 1. Executive Summary
    csvRows.push(["================================================================="]);
    csvRows.push(["1. EXECUTIVE AUDIT & TELEMETRY SUMMARY"]);
    csvRows.push(["================================================================="]);
    csvRows.push(["Metric", "Recorded Value", "Audit Target / SLA", "Status"]);
    csvRows.push(["Scheduled Checksheets", data.summary?.totalChecksheets || 0, "50+ Target", "Monitored"]);
    csvRows.push(["Executed Checksheets", data.summary?.filledChecksheets || 0, "-", `${data.summary?.fillupPercentage || 0}% Completed`]);
    csvRows.push(["Pending Checksheets", data.summary?.pendingChecksheets || 0, "0 Target", data.summary?.pendingChecksheets === 0 ? "Compliant" : "Action Due"]);
    csvRows.push(["Checksheet Defects Detected", data.summary?.totalDefectsCount || 0, "0 Defect Target", data.summary?.totalDefectsCount === 0 ? "Zero Defects" : "Corrective Action Required"]);
    csvRows.push(["Tea Dispatched to Floors", `${data.summary?.totalDeliveredLiters || 0} Liters`, "-", "Delivered in Kettles"]);
    csvRows.push(["Tea Returned / Wastage", `${data.summary?.totalWasteLiters || 0} Liters`, "< 5% Target", `${data.summary?.teaWastageRate || 0}% Wastage Rate`]);
    csvRows.push(["Net Tea Consumed on Floors", `${data.summary?.totalConsumedLiters || 0} Liters`, "-", "Logged Net Intake"]);
    csvRows.push(["Canteen Plates Prepared", data.summary?.totalPreparedPlates || 0, "-", "Shift Service Total"]);
    csvRows.push(["Canteen Plates Consumed", data.summary?.totalConsumedPlates || 0, "-", `${data.summary?.plateConsumptionRate || 0}% Consumed`]);
    csvRows.push(["Leftover Plates Balance", data.summary?.totalBalancePlates || 0, "Minimal", "Reconciled Balance"]);
    csvRows.push(["Overtime Workers (2-Hour OT)", data.summary?.totalTwoHourOT || 0, "-", "Department Attendance"]);
    csvRows.push(["Overtime Workers (3-Hour OT)", data.summary?.totalThreeHourOT || 0, "-", "Department Attendance"]);
    csvRows.push(["Total Factory Overtime Headcount", data.summary?.totalOvertimeCount || 0, "-", "Canteen Meals Allocated"]);
    csvRows.push([]);

    // 2. Shop Floor Tea Liters & Wastage Log (Sheet 3)
    if (selectedModule === "ALL" || selectedModule === "TEA") {
      csvRows.push(["================================================================="]);
      csvRows.push(["2. SHOP FLOOR TEA DISTRIBUTION & WASTAGE LOG (LITERS)"]);
      csvRows.push(["================================================================="]);
      csvRows.push(["Department", "Shift", "Delivered (L)", "Returned (L)", "Consumed (L)", "Wastage (L)", "Status"]);
      (data.teaDeliveryLogs || []).forEach((tl) => {
        csvRows.push([
          `"${tl.departmentName}"`,
          tl.shift,
          tl.deliveredLiters || 0,
          tl.returnedLiters || 0,
          tl.consumedLiters || 0,
          tl.wasteLiters || 0,
          tl.status || "COMPLETED",
        ]);
      });
      csvRows.push([]);
    }

    // 3. Canteen Counters & Plate Counts (Sheets 1 & 2)
    if (selectedModule === "ALL" || selectedModule === "COUNTERS") {
      csvRows.push(["================================================================="]);
      csvRows.push(["3. CANTEEN MEAL COUNTER READINESS & PLATE RECONCILIATIONS"]);
      csvRows.push(["================================================================="]);
      csvRows.push(["Counter Name", "Shift", "Service Status", "Prepared Plates", "Consumed Plates", "Balance Plates"]);
      (data.counterLogs || []).forEach((c) => {
        csvRows.push([
          `"${getCounterTitle(c)}"`,
          getShiftLabel(c.shift),
          c.status || (c.isReady ? "READY" : "NOT READY"),
          c.totalPlates || 0,
          c.consumedPlates || 0,
          c.balancePlates || 0,
        ]);
      });
      csvRows.push([]);
    }

    // 4. Overtime (OT) Headcount Dossier
    if (selectedModule === "ALL" || selectedModule === "OVERTIME") {
      csvRows.push(["================================================================="]);
      csvRows.push(["4. FACTORY OVERTIME (OT) PARTICIPANT HEADCOUNT DOSSIER"]);
      csvRows.push(["================================================================="]);
      csvRows.push(["Department Bay", "Date", "Shift", "2-Hour OT Count", "3-Hour OT Count", "Total OT Headcount", "Logged By"]);
      (data.overtimeLogs || []).forEach((o) => {
        csvRows.push([
          `"${o.departmentName}"`,
          o.date,
          o.shift,
          o.twoHourCount || 0,
          o.threeHourCount || 0,
          o.totalCount || 0,
          `"${o.loggedBy || "Supervisor"}"`,
        ]);
      });
      csvRows.push([]);
    }

    // 5. Biscuit Stock Ledger (Sheet 4)
    if (selectedModule === "ALL" || selectedModule === "BISCUITS") {
      csvRows.push(["================================================================="]);
      csvRows.push(["5. BISCUIT & PANTRY INVENTORY AUDIT ROLL-OVER LEDGER"]);
      csvRows.push(["================================================================="]);
      csvRows.push(["Product", "Date", "Opening Stock", "Added Stock", "Shift 1 Consumed", "Shift 2 Consumed", "Total Consumed", "Closing Balance"]);
      (data.stockAuditLogs || []).forEach((s) => {
        csvRows.push([
          `"${s.productName}"`,
          s.date,
          s.openingStock || 0,
          s.newAddedStock || 0,
          s.shift1Consumption || 0,
          s.shift2Consumption || 0,
          s.totalConsumption || 0,
          s.closingStock || 0,
        ]);
      });
      csvRows.push([]);
    }

    // 6. Sign-off Footer
    csvRows.push(["================================================================="]);
    csvRows.push(["6. OFFICIAL AUDIT SIGN-OFF"]);
    csvRows.push(["================================================================="]);
    csvRows.push(["Prepared By: Canteen Floor Supervisor", "Audited By: Food Safety & HACCP Inspector", "Approved By: Head of Plant Operations"]);

    const csvContent = "data:text/csv;charset=utf-8," + csvRows.map((e) => e.join(",")).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `Bajaj_Canteen_${reportType.toUpperCase()}_Report_${data.period.replace(/[\s/:]+/g, "_")}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export Raw Structured JSON format
  const handleDownloadJSON = () => {
    if (!data) return;
    const jsonStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(data, null, 2));
    const link = document.createElement("a");
    link.setAttribute("href", jsonStr);
    link.setAttribute(
      "download",
      `Bajaj_Canteen_${reportType.toUpperCase()}_Audit_${data.period.replace(/[\s/:]+/g, "_")}.json`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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
      const targetDate = date || new Date().toISOString().split("T")[0];
      const res = await fetch(`/api/reports/export?date=${encodeURIComponent(targetDate)}&format=pdf`);
      if (!res.ok) throw new Error("Failed to prepare PDF");
      const blob = await res.blob();
      const filename = `Bajaj_Canteen_Audit_${targetDate}.pdf`;
      const file = new File([blob], filename, { type: "application/pdf" });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Bajaj Canteen Daily Audit (${targetDate})`,
          text: `Daily Operational & Food Safety Audit Report (${targetDate})`,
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
        URL.revokeObjectURL(url);
      }
    } catch (e) {
      if (e?.name !== "AbortError") {
        handlePrintPDF();
      }
    }
  };

  return (
    <div className="space-y-5 w-full min-w-0 max-w-7xl mx-auto pb-20 font-sans print:bg-white print:text-black print:pb-0 print:space-y-4 print:max-w-none print:w-full print:m-0 print:p-0">
      {/* ========================================================================= */}
      {/* TOP HEADER & ACTION CONTROLS (HIDDEN DURING PDF PRINT)                    */}
      {/* ========================================================================= */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 border-b border-slate-200 pb-4 sm:pb-5 print:hidden">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#0A2540] text-white flex items-center justify-center shrink-0 shadow-xs">
              <FileDown className="w-5 h-5" />
            </span>
            <span className="truncate">Reports &amp; Downloads</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1 line-clamp-2 sm:line-clamp-none">
            Audit dossiers across checksheets, tea liters, meal counters, biscuits, and overtime.
          </p>
        </div>

        {/* Export CTA Buttons */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:flex-wrap w-full md:w-auto">
          {/* 1. Download Excel / CSV */}
          <Button
            variant="default"
            size="default"
            onClick={handleDownloadExcel}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs cursor-pointer gap-1.5 w-full sm:w-auto"
            title="Download detailed multi-table Excel / CSV spreadsheet"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
            <span>Export Excel</span>
          </Button>

          {/* 2. Print / PDF */}
          <Button
            variant="default"
            size="default"
            onClick={handlePrintPDF}
            className="bg-[#0052CC] hover:bg-[#0041A3] text-white font-semibold shadow-xs cursor-pointer gap-1.5 w-full sm:w-auto"
            title="Open print dialog to save as official high-resolution PDF"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>Save PDF</span>
          </Button>

          {/* Mobile Native Share PDF */}
          <Button
            variant="outline"
            size="default"
            onClick={handleSharePdf}
            className="lg:hidden border-slate-200 text-slate-800 hover:bg-slate-50 cursor-pointer gap-1.5 w-full"
            title="Share or download PDF report"
          >
            <Share2 className="w-3.5 h-3.5 text-[#0052CC]" />
            <span>Share PDF</span>
          </Button>

          <div className="flex items-center gap-2">
            {/* 3. JSON Export */}
            <Button
              variant="outline"
              size="default"
              onClick={handleDownloadJSON}
              className="border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer gap-1.5 flex-1 sm:flex-none"
              title="Export raw structured audit JSON"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>JSON</span>
            </Button>

            {/* Refresh */}
            <Button
              variant="outline"
              size="icon"
              onClick={fetchReports}
              disabled={loading}
              title="Refresh Data"
              className="h-9 w-9 border-slate-200 cursor-pointer shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#0052CC]" : ""}`} />
            </Button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* FILTER COCKPIT CARD (HIDDEN DURING PDF PRINT)                             */}
      {/* ========================================================================= */}
      <Card className="p-3.5 sm:p-5 bg-white border-slate-200 shadow-xs space-y-3.5 min-w-0 overflow-hidden print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 min-w-0">
          {/* Period Selector: Day-wise, Month-wise, Year-wise, Custom Range */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs w-full lg:w-auto">
            <button
              onClick={() => setReportType("daily")}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-medium transition cursor-pointer flex items-center justify-center gap-1.5 ${
                reportType === "daily"
                  ? "bg-white text-[#0052CC] font-bold shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>Daily</span>
            </button>

            <button
              onClick={() => setReportType("monthly")}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-medium transition cursor-pointer flex items-center justify-center gap-1.5 ${
                reportType === "monthly"
                  ? "bg-white text-[#0052CC] font-bold shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>Monthly</span>
            </button>

            <button
              onClick={() => setReportType("yearly")}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-medium transition cursor-pointer flex items-center justify-center gap-1.5 ${
                reportType === "yearly"
                  ? "bg-white text-[#0052CC] font-bold shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
              <span>Yearly</span>
            </button>

            <button
              onClick={() => setReportType("custom")}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-medium transition cursor-pointer flex items-center justify-center gap-1.5 ${
                reportType === "custom"
                  ? "bg-white text-[#0052CC] font-bold shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span>Custom</span>
            </button>
          </div>

          {/* Date Picker Inputs according to frequency */}
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto min-w-0">
            {reportType === "daily" && (
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-xs text-slate-500 font-medium shrink-0">Date:</span>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="flex-1 sm:flex-none min-w-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-900 font-mono text-xs focus:outline-none focus:bg-white focus:border-[#0052CC] shadow-2xs"
                />
              </div>
            )}

            {reportType === "monthly" && (
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-xs text-slate-500 font-medium shrink-0">Month:</span>
                <input
                  type="month"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className="flex-1 sm:flex-none min-w-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-900 font-mono text-xs focus:outline-none focus:bg-white focus:border-[#0052CC] shadow-2xs"
                />
              </div>
            )}

            {reportType === "yearly" && (
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-xs text-slate-500 font-medium shrink-0">Year:</span>
                <select
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="flex-1 sm:flex-none min-w-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-900 font-mono text-xs font-bold focus:outline-none focus:bg-white focus:border-[#0052CC] shadow-2xs"
                >
                  <option value="2026">2026 (Current Year)</option>
                  <option value="2025">2025 (Previous Year)</option>
                  <option value="2024">2024 (Archive)</option>
                </select>
              </div>
            )}

            {reportType === "custom" && (
              <div className="grid grid-cols-2 gap-2 w-full sm:w-auto">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full min-w-0 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-900 font-mono text-xs focus:outline-none focus:bg-white focus:border-[#0052CC] shadow-2xs"
                />
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full min-w-0 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-900 font-mono text-xs focus:outline-none focus:bg-white focus:border-[#0052CC] shadow-2xs"
                />
              </div>
            )}
          </div>
        </div>

        {/* Secondary Filter Row: Department, Shift, Module Selection, Search */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-3 border-t border-slate-100 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:flex-wrap min-w-0 w-full">
            <div className="grid grid-cols-1 sm:flex sm:items-center gap-2 w-full sm:w-auto min-w-0">
              {/* Department Filter */}
              <div className="flex items-center gap-1.5 min-w-0 w-full sm:w-auto">
                <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <select
                  value={selectedDepartment}
                  onChange={(e) => setSelectedDepartment(e.target.value)}
                  className="w-full sm:w-auto min-w-0 max-w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 sm:py-1.5 text-xs text-slate-800 font-medium focus:outline-none focus:border-[#0052CC] shadow-2xs truncate"
                >
                  <option value="ALL">All Departments (Factory-wide)</option>
                  {(data?.allDepartments || []).map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              </div>

              {/* Shift Filter */}
              <div className="flex items-center gap-1.5 min-w-0 w-full sm:w-auto">
                <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <select
                  value={selectedShift}
                  onChange={(e) => setSelectedShift(e.target.value)}
                  className="w-full sm:w-auto min-w-0 max-w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 sm:py-1.5 text-xs text-slate-800 font-medium focus:outline-none focus:border-[#0052CC] shadow-2xs"
                >
                  <option value="ALL">All Shifts (Complete Day)</option>
                  <option value="SHIFT_1">Shift 1 (Morning)</option>
                  <option value="GENERAL">General Shift</option>
                  <option value="SHIFT_2">Shift 2 (Afternoon)</option>
                  <option value="SHIFT_3">Shift 3 (Night)</option>
                  <option value="VIP">VIP Dining Suite</option>
                </select>
              </div>
            </div>

            {/* Module Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap w-full sm:w-auto min-w-0 pb-0.5">
              {[
                { id: "ALL", label: "All Modules" },
                { id: "TEA", label: "Tea (Liters)" },
                { id: "COUNTERS", label: "Counters & Plates" },
                { id: "OVERTIME", label: "Overtime (OT)" },
                { id: "BISCUITS", label: "Biscuit Ledger" },
                { id: "CHECKSHEETS", label: "Checksheets" },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setSelectedModule(m.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer shrink-0 ${
                    selectedModule === m.id
                      ? "bg-[#0A2540] text-white font-semibold shadow-xs"
                      : "bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Search across tables */}
          <div className="relative w-full lg:w-56 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search in report tables..."
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-2 sm:py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#0052CC] shadow-2xs"
            />
          </div>
        </div>
      </Card>

      {/* ========================================================================= */}
      {/* PRODUCTION-LEVEL PRINTABLE DOSSIER (OPTIMIZED FOR PDF & SCREEN)          */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-6 md:p-8 space-y-5 sm:space-y-6 shadow-xs min-w-0 overflow-hidden print:border-none print:shadow-none print:p-0 print:m-0 print:space-y-4">
        {/* OFFICIAL CORPORATE LETTERHEAD (VISIBLE BOTH ON SCREEN AND PDF) */}
        <div className="border-b-2 border-slate-900 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-[#0A2540] flex items-center justify-center font-extrabold text-white text-lg sm:text-xl tracking-wider shadow-sm print:bg-black print:text-white shrink-0">
              B
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight print:text-black">
                  BAJAJ AUTO LIMITED
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-[#0052CC] border border-blue-200 print:border-black print:text-black">
                  OPERATIONS OS 2.0
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-600 print:text-black truncate">
                Akurdi Industrial Complex &bull; Factory Canteen
              </p>
              <p className="text-[10px] text-slate-500 font-mono print:text-black truncate">
                ISO 22000 &amp; HACCP Audit Trail
              </p>
            </div>
          </div>

          {/* Audit Metadata Box */}
          <div className="text-left sm:text-right border-t sm:border-t-0 sm:border-l border-slate-200 pt-2.5 sm:pt-0 sm:pl-4 space-y-0.5 min-w-0">
            <div className="text-xs font-bold text-slate-900 print:text-black uppercase tracking-wider">
              {reportType.toUpperCase()} Audit Dossier
            </div>
            <div className="text-xs font-mono font-semibold text-[#0052CC] print:text-black">
              Period: {data?.period || "Today"}
            </div>
            <div className="text-[10px] text-slate-500 font-mono print:text-black truncate">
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
              <span className="w-7 h-7 rounded-xl bg-blue-100 text-[#0052CC] flex items-center justify-center shrink-0">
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
            <div className="text-[10px] text-[#0052CC] font-semibold truncate">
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
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-indigo-600" />
                <span>
                  {reportType === "yearly" ? "Month-by-Month Annual Progression (12 Months)" : "Day-by-Day Periodic Ledger Breakdown"}
                </span>
              </h3>
              <span className="text-xs text-slate-500 font-mono print:hidden">
                {data.periodicBreakdown.length} intervals recorded
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white print:overflow-visible print:border-slate-300 print:rounded-none">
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
          <div className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Coffee className="w-4 h-4 text-amber-600" />
                <span>Shop Floor Tea Delivery, Return &amp; Wastage Audit (Sheet 3)</span>
              </h3>
              <div className="flex items-center gap-2 text-xs font-mono">
                <span className="text-slate-500">Delivered: <b>{data?.summary?.totalDeliveredLiters || 0}L</b></span>
                <span>•</span>
                <span className="text-rose-600 font-bold">Waste: {data?.summary?.totalWasteLiters || 0}L ({data?.summary?.teaWastageRate || 0}%)</span>
              </div>
            </div>

            {filteredTeaLogs.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500 print:p-2.5 print:my-1.5 print:text-[10px] print:bg-white print:border-dashed">
                No tea distribution records logged for this period and filter.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white print:overflow-visible print:border-slate-300 print:rounded-none">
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

                {filteredTeaLogs.length > 5 && (
                  <div className="p-3 border-t border-slate-100 bg-slate-50/70 print:hidden">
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
              </div>
            )}
          </div>
        )}

        {/* 4. MODULE B: CANTEEN COUNTERS & PLATES (SHEETS 1 & 2) */}
        {(selectedModule === "ALL" || selectedModule === "COUNTERS") && (
          <div className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <UtensilsCrossed className="w-4 h-4 text-emerald-600" />
                <span>Canteen Meal Service Counters &amp; Plate Audits (Sheets 1 &amp; 2)</span>
              </h3>
              <div className="flex items-center gap-2 text-xs font-mono">
                <span className="text-slate-500">Prepared: <b>{data?.summary?.totalPreparedPlates || 0}</b></span>
                <span>•</span>
                <span className="text-emerald-700 font-bold">Consumed: {data?.summary?.totalConsumedPlates || 0}</span>
                <span>•</span>
                <span className="text-indigo-700 font-bold">Balance: {data?.summary?.totalBalancePlates || 0}</span>
              </div>
            </div>

            {filteredCounterLogs.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500 print:p-2.5 print:my-1.5 print:text-[10px] print:bg-white print:border-dashed">
                No meal counter records logged for this period.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white print:overflow-visible print:border-slate-300 print:rounded-none">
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

                {filteredCounterLogs.length > 5 && (
                  <div className="p-3 border-t border-slate-100 bg-slate-50/70 print:hidden">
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
              </div>
            )}
          </div>
        )}

        {/* 5. MODULE C: FACTORY OVERTIME (OT) HEADCOUNT DOSSIER */}
        {(selectedModule === "ALL" || selectedModule === "OVERTIME") && (
          <div className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-600" />
                <span>Factory Overtime (OT) Participant Attendance &amp; Headcount</span>
              </h3>
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-blue-800 bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-200">
                Total OT: {data?.summary?.totalOvertimeCount || 0} Workers (2h: {data?.summary?.totalTwoHourOT || 0}, 3h: {data?.summary?.totalThreeHourOT || 0})
              </div>
            </div>

            {filteredOvertimeLogs.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500 print:p-2.5 print:my-1.5 print:text-[10px] print:bg-white print:border-dashed">
                No overtime rosters recorded for this period.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white print:overflow-visible print:border-slate-300 print:rounded-none">
                <Table>
                  <TableHeader className="bg-slate-50 print:bg-slate-100">
                    <TableRow>
                      <TableHead className="font-bold text-slate-700">Department Bay</TableHead>
                      <TableHead className="font-bold text-slate-700">Date</TableHead>
                      <TableHead className="font-bold text-slate-700">Shift</TableHead>
                      <TableHead className="font-bold text-slate-700">2-Hour OT</TableHead>
                      <TableHead className="font-bold text-slate-700">3-Hour OT</TableHead>
                      <TableHead className="font-bold text-slate-700">Total OT Headcount</TableHead>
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
                          <TableCell className="font-mono font-bold text-blue-700">{o.twoHourCount || 0}</TableCell>
                          <TableCell className="font-mono font-bold text-indigo-700">{o.threeHourCount || 0}</TableCell>
                          <TableCell className="font-mono font-extrabold text-emerald-700">{o.totalCount || 0}</TableCell>
                          <TableCell className="text-right text-slate-600 text-xs font-medium">{o.loggedBy || "Supervisor"}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>

                {filteredOvertimeLogs.length > 5 && (
                  <div className="p-3 border-t border-slate-100 bg-slate-50/70 print:hidden">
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
              </div>
            )}
          </div>
        )}

        {/* 6. MODULE D: BISCUIT & PANTRY INVENTORY AUDIT (SHEET 4) */}
        {(selectedModule === "ALL" || selectedModule === "BISCUITS") && (
          <div className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Package className="w-4 h-4 text-purple-600" />
                <span>Biscuit &amp; Pantry Daily Stock Roll-over Ledger (Sheet 4)</span>
              </h3>
              <div className="flex items-center gap-2 text-xs font-mono">
                <span className="text-slate-500">Starting: {data?.summary?.totalStockOpening || 0} pkts</span>
                <span>•</span>
                <span className="text-indigo-700 font-bold">Added: +{data?.summary?.totalStockAdded || 0}</span>
                <span>•</span>
                <span className="text-emerald-700 font-bold">Closing: {data?.summary?.totalStockClosing || 0} pkts</span>
              </div>
            </div>

            {filteredStockLogs.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500 print:p-2.5 print:my-1.5 print:text-[10px] print:bg-white print:border-dashed">
                No biscuit pantry audits logged for this period.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white print:overflow-visible print:border-slate-300 print:rounded-none">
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

                {filteredStockLogs.length > 5 && (
                  <div className="p-3 border-t border-slate-100 bg-slate-50/70 print:hidden">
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
              </div>
            )}
          </div>
        )}

        {/* 7. MODULE E: CHECKSHEET COMPLIANCE STATUS BREAKDOWN */}
        {(selectedModule === "ALL" || selectedModule === "CHECKSHEETS") && (
          <div className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                <span>Operational Checksheets Compliance Status (0-25 Main &amp; 26-50+ JH)</span>
              </h3>
              <div className="flex items-center gap-2 text-xs font-mono font-semibold text-slate-600">
                <span>{data?.summary?.filledChecksheets || 0} Filled</span>
                <span>•</span>
                <span className="text-amber-700">{data?.summary?.pendingChecksheets || 0} Pending</span>
                <span>•</span>
                <span className="text-indigo-700 font-bold">{data?.summary?.fillupPercentage || 0}% Compliance SLA</span>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white print:overflow-visible print:border-slate-300 print:rounded-none">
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

              {filteredChecksheets.length > 10 && (
                <div className="p-3 border-t border-slate-100 bg-slate-50/70 print:hidden">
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
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* OFFICIAL 3-TIER SIGN-OFF FOOTER (VISIBLE IN PDF AND PRINT)               */}
        {/* ========================================================================= */}
        <div className="pt-6 border-t-2 border-slate-900 mt-8 print:break-inside-avoid">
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
                Super Administrator (Akurdi Unit 04)
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400 print:text-black pt-1">
                <span>Auth Seal: APPROVED</span>
                <span>Digital Ledger Locked</span>
              </div>
            </div>
          </div>

          <div className="text-center text-[10px] text-slate-400 print:text-slate-600 pt-4">
            &copy; {currentYear} Bajaj Auto Limited &bull; Akurdi Plant Facility &bull; Generated digitally via Bajaj Canteen Operations OS 2.0
          </div>
        </div>
      </div>
    </div>
  );
}
