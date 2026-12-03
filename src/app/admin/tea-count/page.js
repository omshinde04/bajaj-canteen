"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Spinner, LoaderBlock } from "@/components/ui/loader";
import Pagination from "@/components/Pagination";
import {
  Coffee,
  Plus,
  Calendar,
  Building2,
  Trash2,
  FileDown,
  RefreshCw,
  CheckCircle2,
  Search,
  Radio,
  ExternalLink,
  Layers,
  ArrowRight,
  TrendingDown,
  BarChart3,
  CalendarDays,
  Clock,
  Sparkles,
  Camera,
  AlertTriangle,
} from "lucide-react";
import { uploadEvidencePhoto } from "@/lib/image-upload";
import { getISTDateStr } from "@/lib/ist-date";
import {
  UploadSpinner,
  UploadSuccessBadge,
  getUploadStageText,
} from "@/components/PhotoUploadStatus";

export default function TeaLogisticsAdminPage() {
  const [activeTab, setActiveTab] = useState("DAILY"); // "DAILY" or "MONTHLY"
  const [date, setDate] = useState("");
  const [month, setMonth] = useState("");
  const [dailyData, setDailyData] = useState(null);
  const [monthlyData, setMonthlyData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [departments, setDepartments] = useState([]);

  // Modal for Direct Tea Dispatch (Liters)
  const [dispatchModalOpen, setDispatchModalOpen] = useState(false);
  const [submittingDispatch, setSubmittingDispatch] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadStage, setUploadStage] = useState("uploading");
  const [photoUploadMeta, setPhotoUploadMeta] = useState(null);
  const [photoError, setPhotoError] = useState("");
  const [dispatchForm, setDispatchForm] = useState({
    departmentId: "",
    shift: "SHIFT_1",
    session: "MORNING",
    deliveredLiters: 20,
    deliveryPhoto: "",
    notes: "",
  });

  // Pagination States
  const [dailyPage, setDailyPage] = useState(1);
  const [dailyPageSize, setDailyPageSize] = useState(10);
  const [monthlyDaysPage, setMonthlyDaysPage] = useState(1);
  const [monthlyDaysPageSize, setMonthlyDaysPageSize] = useState(10);
  const [deptRankPage, setDeptRankPage] = useState(1);
  const [deptRankPageSize, setDeptRankPageSize] = useState(5);

  // Photo Preview Modal
  const [previewPhoto, setPreviewPhoto] = useState(null);

  useEffect(() => {
    const today = getISTDateStr();
    setDate(today);
    setMonth(today.slice(0, 7)); // "YYYY-MM"
  }, []);

  useEffect(() => {
    setDailyPage(1);
  }, [date]);

  useEffect(() => {
    setMonthlyDaysPage(1);
    setDeptRankPage(1);
  }, [month]);

  // Fetch Daily Data
  const fetchDailyData = async () => {
    if (!date) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/tea-delivery?date=${date}`, { cache: "no-store" });
      const json = await res.json();
      if (json.success) {
        setDailyData(json);
        if (json.departments?.length > 0) {
          setDepartments(json.departments);
          if (!dispatchForm.departmentId) {
            setDispatchForm((p) => ({ ...p, departmentId: json.departments[0]._id }));
          }
        }
      }
    } catch (e) {
      console.error("Failed to fetch daily tea delivery data:", e);
    } finally {
      setLoading(false);
    }
  };

  // Fetch Monthly Data
  const fetchMonthlyData = async () => {
    if (!month) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/tea-delivery?month=${month}`, { cache: "no-store" });
      const json = await res.json();
      if (json.success) {
        setMonthlyData(json);
      }
    } catch (e) {
      console.error("Failed to fetch monthly tea delivery data:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "DAILY") {
      fetchDailyData();
    } else {
      fetchMonthlyData();
    }
  }, [activeTab, date, month]);

  // Handle Dispatch Tea (Liters)
  const handleDispatchSubmit = async (e) => {
    e.preventDefault();
    if (!dispatchForm.departmentId || !dispatchForm.deliveredLiters) return;
    setSubmittingDispatch(true);
    try {
      const res = await fetch("/api/tea-delivery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          shift: dispatchForm.shift,
          session: dispatchForm.session,
          departmentId: dispatchForm.departmentId,
          deliveredLiters: Number(dispatchForm.deliveredLiters),
          deliveryPhoto: dispatchForm.deliveryPhoto,
          notes: dispatchForm.notes,
          loggedBy: "Admin Dispatch",
        }),
      });
      if (res.ok) {
        setDispatchModalOpen(false);
        setPhotoUploadMeta(null);
        setPhotoError("");
        setDispatchForm((p) => ({ ...p, deliveredLiters: 20, deliveryPhoto: "", notes: "" }));
        fetchDailyData();
      }
    } catch (e) {
      console.error("Failed to dispatch tea:", e);
    } finally {
      setSubmittingDispatch(false);
    }
  };

  // Handle Delete Log
  const handleDeleteLog = async (id) => {
    if (!confirm("Are you sure you want to remove this tea delivery record?")) return;
    try {
      const res = await fetch(`/api/tea-delivery?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        if (activeTab === "DAILY") fetchDailyData();
        else fetchMonthlyData();
      }
    } catch (e) {
      console.error("Failed to delete log:", e);
    }
  };

  // Handle Photo Upload (auto-compressed for camera clarity)
  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingPhoto(true);
      setUploadStage("compressing");
      setPhotoError("");
      const d = await uploadEvidencePhoto(file, {
        onStage: (stage) => setUploadStage(stage),
      });
      setDispatchForm((p) => ({ ...p, deliveryPhoto: d.url }));
      setPhotoUploadMeta({
        sizeKb: d.sizeKb,
        savedPercent: d.savedPercent,
      });
    } catch (err) {
      console.error("Photo upload failed:", err);
      setPhotoError(err.message || "Photo upload failed. Please retry.");
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    if (activeTab === "DAILY") {
      const logs = dailyData?.logs || [];
      if (logs.length === 0) {
        alert("No daily records to export.");
        return;
      }
      const headers = [
        "Department",
        "Shift",
        "Session",
        "Delivered (L)",
        "Returned (L)",
        "Net Consumed (L)",
        "Dept Wastage (L)",
        "Status",
        "Logged By",
        "Notes",
      ];
      const rows = logs.map((l) => [
        `"${l.departmentName}"`,
        l.shift,
        l.session,
        l.deliveredLiters,
        l.returnedLiters || 0,
        l.consumedLiters || 0,
        l.wasteLiters || 0,
        l.status,
        `"${l.loggedBy || ""}"`,
        `"${l.notes || ""}"`,
      ]);

      const csvContent =
        "data:text/csv;charset=utf-8," +
        [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `Bajaj_Tea_Logistics_Daily_${date}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      const days = monthlyData?.dailyBreakdown || [];
      if (days.length === 0) {
        alert("No monthly day-wise records to export.");
        return;
      }
      const headers = [
        "Date",
        "Dispatches Count",
        "Delivered (Liters)",
        "Returned (Liters)",
        "Net Consumed (Liters)",
        "Wastage (Liters)",
        "Wastage Rate %",
      ];
      const rows = days.map((d) => [
        d.date,
        d.dispatches,
        d.deliveredLiters,
        d.returnedLiters,
        d.consumedLiters,
        d.wasteLiters,
        `${d.wastePct}%`,
      ]);

      const csvContent =
        "data:text/csv;charset=utf-8," +
        [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `Bajaj_Tea_Wastage_Daywise_Monthly_${month}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const dailySummary = dailyData?.summary || {
    totalDeliveredLiters: 0,
    totalReturnedLiters: 0,
    totalConsumedLiters: 0,
    totalWasteLiters: 0,
    wastePercentage: 0,
    totalDispatches: 0,
  };

  const monthlySummary = monthlyData?.summary || {
    totalDeliveredLiters: 0,
    totalReturnedLiters: 0,
    totalConsumedLiters: 0,
    totalWasteLiters: 0,
    wastePercentage: 0,
    totalDispatches: 0,
  };

  const dailyLogs = dailyData?.logs || [];
  const deptSummaryList = dailyData?.deptSummary || [];
  const monthlyDays = monthlyData?.dailyBreakdown || [];
  const monthlyDeptSummary = monthlyData?.deptSummary || [];

  // Pagination calculations
  const dailyTotalPages = Math.ceil(dailyLogs.length / dailyPageSize) || 1;
  const paginatedDailyLogs = dailyLogs.slice(
    (dailyPage - 1) * dailyPageSize,
    dailyPage * dailyPageSize
  );

  const monthlyDaysTotalPages = Math.ceil(monthlyDays.length / monthlyDaysPageSize) || 1;
  const paginatedMonthlyDays = monthlyDays.slice(
    (monthlyDaysPage - 1) * monthlyDaysPageSize,
    monthlyDaysPage * monthlyDaysPageSize
  );

  const deptRankTotalPages = Math.ceil(monthlyDeptSummary.length / deptRankPageSize) || 1;
  const paginatedMonthlyDeptSummary = monthlyDeptSummary.slice(
    (deptRankPage - 1) * deptRankPageSize,
    deptRankPage * deptRankPageSize
  );

  return (
    <div className="space-y-5 w-full min-w-0 max-w-7xl mx-auto pb-2 font-sans">
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 border-b border-slate-200 pb-4 sm:pb-5">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Coffee className="w-5 h-5" />
            </span>
            <span className="truncate">Tea Logistics &amp; Wastage</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Kettle distribution in Liters, automated returns, and daily wastage trends.
          </p>
        </div>

        {/* Action Controls & Date/Month Selectors */}
        <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
          {activeTab === "DAILY" ? (
            <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs shadow-2xs flex-1 sm:flex-none">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="bg-transparent text-slate-900 font-mono text-xs focus:outline-none w-full"
              />
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs shadow-2xs flex-1 sm:flex-none">
              <CalendarDays className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="bg-transparent text-slate-900 font-mono text-xs focus:outline-none w-full"
              />
            </div>
          )}

          <Button
            variant="default"
            size="default"
            onClick={() => setDispatchModalOpen(true)}
            className="bg-amber-600 hover:bg-amber-700 text-white shadow-2xs"
          >
            <Plus className="w-4 h-4 text-white shrink-0" />
            <span>Dispatch Tea</span>
          </Button>

          <Button
            variant="outline"
            size="default"
            onClick={handleExportCSV}
            className="border-slate-200 hover:bg-slate-50 shadow-2xs"
          >
            <FileDown className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>CSV</span>
          </Button>

          <Button
            variant="outline"
            size="icon"
            onClick={() => (activeTab === "DAILY" ? fetchDailyData() : fetchMonthlyData())}
            disabled={loading}
            title="Refresh Data"
            className="h-9 w-9 border-slate-200 shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-brand" : ""}`} />
          </Button>
        </div>
      </div>

      {/* VIEW TABS: DAILY DISPATCHES VS MONTHLY WASTAGE */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab("DAILY")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
            activeTab === "DAILY"
              ? "bg-amber-600 text-white shadow-xs"
              : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200"
          }`}
        >
          <Radio className="w-3.5 h-3.5" />
          <span>Daily Dispatches &amp; Wastage ({date})</span>
          <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${activeTab === "DAILY" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"}`}>
            {dailyLogs.length} logs
          </span>
        </button>

        <button
          onClick={() => setActiveTab("MONTHLY")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
            activeTab === "MONTHLY"
              ? "bg-indigo-600 text-white shadow-xs"
              : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200"
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>Monthly Wastage Analytics &amp; Day-wise Breakdown</span>
          <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${activeTab === "MONTHLY" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"}`}>
            {month}
          </span>
        </button>
      </div>

      {/* ============================================================== */}
      {/* TAB 1: DAILY DISPATCHES & WASTAGE                              */}
      {/* ============================================================== */}
      {activeTab === "DAILY" && (
        <div className="space-y-6">
          {/* Daily KPI Metric Cards (2-Grid on Mobile) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            <Card className="p-3.5 sm:p-4 space-y-1.5 bg-white border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                  Delivered
                </span>
                <span className="w-7 h-7 rounded-xl bg-blue-50 text-brand flex items-center justify-center shrink-0">
                  <Coffee className="w-4 h-4" />
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl sm:text-3xl font-extrabold text-brand font-mono tabular-nums">
                  {dailySummary.totalDeliveredLiters}
                </span>
                <span className="text-xs text-slate-500 font-medium">L</span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">Kettle dispatches</p>
            </Card>

            <Card className="p-3.5 sm:p-4 space-y-1.5 bg-white border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                  Consumed
                </span>
                <span className="w-7 h-7 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl sm:text-3xl font-extrabold text-emerald-600 font-mono tabular-nums">
                  {dailySummary.totalConsumedLiters}
                </span>
                <span className="text-xs text-slate-500 font-medium">L</span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">Net intake</p>
            </Card>

            <Card className="p-3.5 sm:p-4 space-y-1.5 bg-white border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider truncate">
                  Returned
                </span>
                <span className="w-7 h-7 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <TrendingDown className="w-4 h-4" />
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl sm:text-3xl font-extrabold text-amber-600 font-mono tabular-nums">
                  {dailySummary.totalReturnedLiters}
                </span>
                <span className="text-xs text-slate-500 font-medium">L</span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">From shop floors</p>
            </Card>

            <Card className="p-3.5 sm:p-4 space-y-1.5 bg-white border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-bold text-rose-700 uppercase tracking-wider truncate">
                  Wastage
                </span>
                <span className="w-7 h-7 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </span>
              </div>
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="text-2xl sm:text-3xl font-extrabold text-rose-600 font-mono tabular-nums">
                  {dailySummary.totalWasteLiters}
                </span>
                <span className="text-xs text-slate-500 font-medium">L ({dailySummary.wastePercentage}%)</span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">Auto-calculated</p>
            </Card>
          </div>

          {/* Department-wise Breakdown Cards (Progress bars) */}
          {deptSummaryList.length > 0 && (
            <Card className="p-5 bg-white border-slate-200 shadow-2xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-indigo-600" />
                  <h3 className="font-bold text-slate-900 text-sm">
                    Department-wise Delivery vs. Wastage (Liters)
                  </h3>
                </div>
                <span className="text-[11px] text-slate-500 font-mono">
                  {deptSummaryList.length} Departments Served
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {deptSummaryList.map((dept, idx) => {
                  const delivered = dept.deliveredLiters || 0;
                  const consumed = dept.consumedLiters || 0;
                  const waste = dept.wasteLiters || 0;
                  const wastePct = dept.wastePct || 0;

                  return (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 text-xs truncate">
                          {dept.departmentName}
                        </span>
                        <Badge
                          variant={wastePct > 20 ? "destructive" : "secondary"}
                          className="text-[10px] font-mono font-bold"
                        >
                          {delivered} L
                        </Badge>
                      </div>

                      {/* Visual progress bar: Consumed (emerald) vs Waste (rose) */}
                      <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden flex">
                        <div
                          className="bg-emerald-500 h-full"
                          style={{
                            width: `${delivered > 0 ? Math.round((consumed / delivered) * 100) : 100}%`,
                          }}
                          title={`Consumed: ${consumed}L`}
                        />
                        <div
                          className="bg-rose-500 h-full"
                          style={{ width: `${wastePct}%` }}
                          title={`Wastage: ${waste}L`}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] pt-1">
                        <span className="text-emerald-700 font-medium">
                          Used: <strong>{consumed} L</strong>
                        </span>
                        <span className="text-rose-600 font-semibold">
                          Waste: <strong>{waste} L</strong> ({wastePct}%)
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {/* Shop Floor Liters Dispatch Log Table */}
          <Card className="overflow-hidden bg-white border-slate-200 shadow-2xs">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
              <div className="flex items-center gap-2">
                <Coffee className="w-4 h-4 text-amber-600" />
                <h3 className="font-bold text-slate-900 text-sm">
                  Shop Floor Delivery &amp; Return Logs ({date})
                </h3>
              </div>
              <Link
                href="/operator/tea-delivery"
                className="text-xs text-indigo-600 font-semibold hover:underline flex items-center gap-1"
              >
                <span>Open Tea Operator Terminal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Department</TableHead>
                  <TableHead>Shift &amp; Session</TableHead>
                  <TableHead>Delivered (L)</TableHead>
                  <TableHead>Live Photo Proof</TableHead>
                  <TableHead>Returned (L)</TableHead>
                  <TableHead>Net Consumed (L)</TableHead>
                  <TableHead>Dept. Wastage (L)</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={9} className="py-12 text-center text-slate-400">
                      <Spinner className="mx-auto" />
                      <span className="text-xs mt-2 block">Loading daily tea logistics...</span>
                    </TableCell>
                  </TableRow>
                ) : dailyLogs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="py-12 text-center text-slate-400 text-xs">
                      <Coffee className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <span className="font-semibold text-slate-700 block">No tea liters log recorded for {date}</span>
                      <span className="text-[11px] text-slate-400 mt-1 block">
                        Log dispatches via Tea Operator Terminal or click &quot;+ Dispatch Tea (Liters)&quot; above.
                      </span>
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedDailyLogs.map((r) => {
                    const isCompleted = r.status === "COMPLETED";
                    return (
                      <TableRow key={r._id} className="hover:bg-slate-50/80 transition-colors">
                        <TableCell className="font-semibold text-slate-900">
                          <div className="flex items-center gap-2">
                            <Building2 className="w-3.5 h-3.5 text-slate-400" />
                            <span>{r.departmentName}</span>
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <Badge variant="outline" className="font-mono text-[11px]">
                              {r.shift}
                            </Badge>
                            <span className="text-[10px] text-slate-400 font-medium uppercase">
                              {r.session}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell className="font-bold text-indigo-700 font-mono">
                          {r.deliveredLiters} L
                        </TableCell>

                        <TableCell>
                          {r.deliveryPhoto ? (
                            <button
                              type="button"
                              onClick={() => setPreviewPhoto(r.deliveryPhoto)}
                              className="inline-flex items-center gap-1.5 text-xs text-indigo-600 font-semibold hover:underline cursor-pointer"
                            >
                              <img
                                src={r.deliveryPhoto}
                                alt="Proof"
                                className="w-7 h-7 rounded-md object-cover border border-slate-200"
                              />
                              <span className="text-[11px]">View Proof</span>
                            </button>
                          ) : (
                            <span className="text-slate-400 text-xs">No photo</span>
                          )}
                        </TableCell>

                        <TableCell className="font-mono font-medium text-slate-700">
                          {r.returnedLiters !== null && r.returnedLiters !== undefined
                            ? `${r.returnedLiters} L`
                            : "Pending"}
                        </TableCell>

                        <TableCell className="font-bold text-emerald-600 font-mono">
                          {r.consumedLiters !== null && r.consumedLiters !== undefined
                            ? `${r.consumedLiters} L`
                            : "-"}
                        </TableCell>

                        <TableCell className="font-bold text-rose-600 font-mono">
                          {r.wasteLiters !== null && r.wasteLiters !== undefined
                            ? `${r.wasteLiters} L`
                            : "-"}
                        </TableCell>

                        <TableCell>
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                              isCompleted
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-amber-50 text-amber-700 border border-amber-200"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isCompleted ? "bg-emerald-500" : "bg-amber-500 animate-pulse"
                              }`}
                            />
                            {isCompleted ? "Reconciled" : "Dispatched"}
                          </span>
                        </TableCell>

                        <TableCell className="text-right">
                          <button
                            onClick={() => handleDeleteLog(r._id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            title="Remove log"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>

            {/* Pagination Controls */}
            {dailyLogs.length > 0 && (
              <div className="p-4 border-t border-slate-100 bg-slate-50/80">
                <Pagination
                  currentPage={dailyPage}
                  totalPages={dailyTotalPages}
                  totalItems={dailyLogs.length}
                  pageSize={dailyPageSize}
                  onPageChange={setDailyPage}
                  onPageSizeChange={(newSize) => {
                    setDailyPageSize(newSize);
                    setDailyPage(1);
                  }}
                  pageSizeOptions={[5, 10, 20, 50]}
                />
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: MONTHLY WASTAGE ANALYTICS & DAY-WISE BREAKDOWN          */}
      {/* ============================================================== */}
      {activeTab === "MONTHLY" && (
        <div className="space-y-6">
          {/* Monthly KPI Metric Strip (2-Grid on Mobile) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            <Card className="p-3.5 sm:p-4 space-y-1.5 bg-white border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                  Dispatched
                </span>
                <span className="w-7 h-7 rounded-xl bg-blue-50 text-brand flex items-center justify-center shrink-0">
                  <Coffee className="w-4 h-4" />
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl sm:text-3xl font-extrabold text-brand font-mono tabular-nums">
                  {monthlySummary.totalDeliveredLiters}
                </span>
                <span className="text-xs text-slate-500 font-medium">L</span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">Month {month}</p>
            </Card>

            <Card className="p-3.5 sm:p-4 space-y-1.5 bg-white border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                  Consumed
                </span>
                <span className="w-7 h-7 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl sm:text-3xl font-extrabold text-emerald-600 font-mono tabular-nums">
                  {monthlySummary.totalConsumedLiters}
                </span>
                <span className="text-xs text-slate-500 font-medium">L</span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">Net workforce</p>
            </Card>

            <Card className="p-3.5 sm:p-4 space-y-1.5 bg-white border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-bold text-rose-700 uppercase tracking-wider truncate">
                  Wastage
                </span>
                <span className="w-7 h-7 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl sm:text-3xl font-extrabold text-rose-600 font-mono tabular-nums">
                  {monthlySummary.totalWasteLiters}
                </span>
                <span className="text-xs text-slate-500 font-medium">L</span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">Surplus returned</p>
            </Card>

            <Card className="p-3.5 sm:p-4 space-y-1.5 bg-white border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider truncate">
                  Waste Rate
                </span>
                <span className="w-7 h-7 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <BarChart3 className="w-4 h-4" />
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl sm:text-3xl font-extrabold text-amber-600 font-mono tabular-nums">
                  {monthlySummary.wastePercentage}%
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">Target &lt; 15%</p>
            </Card>
          </div>

          {/* DAY-WISE WASTAGE LEDGER TABLE */}
          <Card className="overflow-hidden bg-white border-slate-200 shadow-2xs">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-indigo-600" />
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    Day-by-Day (Day-wise) Wastage Ledger ({month})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Comprehensive daily log of dispatched tea, returns, and net wastage.
                  </p>
                </div>
              </div>
              <Badge variant="outline" className="font-mono text-xs">
                {monthlyDays.length} Active Days
              </Badge>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Dispatches</TableHead>
                  <TableHead>Delivered (L)</TableHead>
                  <TableHead>Returned (L)</TableHead>
                  <TableHead>Consumed (L)</TableHead>
                  <TableHead>Wastage (L)</TableHead>
                  <TableHead>Wastage Rate</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-12 text-center text-slate-400">
                      <Spinner className="mx-auto" />
                      <span className="text-xs mt-2 block">Calculating monthly day-wise breakdown...</span>
                    </TableCell>
                  </TableRow>
                ) : monthlyDays.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-12 text-center text-slate-400 text-xs">
                      No tea logs found for month {month}.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedMonthlyDays.map((d) => (
                    <TableRow key={d.date} className="hover:bg-slate-50/80 transition-colors">
                      <TableCell className="font-semibold text-slate-900 font-mono">
                        {d.date}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="font-mono text-xs">
                          {d.dispatches} dispatches
                        </Badge>
                      </TableCell>
                      <TableCell className="font-bold text-indigo-700 font-mono">
                        {d.deliveredLiters} L
                      </TableCell>
                      <TableCell className="font-mono text-amber-600 font-medium">
                        {d.returnedLiters} L
                      </TableCell>
                      <TableCell className="font-mono font-bold text-emerald-600">
                        {d.consumedLiters} L
                      </TableCell>
                      <TableCell className="font-mono font-bold text-rose-600">
                        {d.wasteLiters} L
                      </TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-mono font-bold ${
                            d.wastePct > 25
                              ? "bg-rose-100 text-rose-800"
                              : d.wastePct > 15
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {d.wastePct}%
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <button
                          onClick={() => {
                            setDate(d.date);
                            setActiveTab("DAILY");
                          }}
                          className="text-xs text-indigo-600 hover:underline font-semibold"
                        >
                          View Logs →
                        </button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>

            {/* Pagination Controls */}
            {monthlyDays.length > 0 && (
              <div className="p-4 border-t border-slate-100 bg-slate-50/80">
                <Pagination
                  currentPage={monthlyDaysPage}
                  totalPages={monthlyDaysTotalPages}
                  totalItems={monthlyDays.length}
                  pageSize={monthlyDaysPageSize}
                  onPageChange={setMonthlyDaysPage}
                  onPageSizeChange={(newSize) => {
                    setMonthlyDaysPageSize(newSize);
                    setMonthlyDaysPage(1);
                  }}
                  pageSizeOptions={[10, 15, 31]}
                />
              </div>
            )}
          </Card>

          {/* Department Monthly Wastage Ranking Table */}
          {monthlyDeptSummary.length > 0 && (
            <Card className="p-5 bg-white border-slate-200 shadow-2xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-indigo-600" />
                  <h3 className="font-bold text-slate-900 text-sm">
                    Department Monthly Wastage Ranking ({month})
                  </h3>
                </div>
                <span className="text-[11px] text-slate-500 font-mono">
                  Sorted by Highest Delivery Volume
                </span>
              </div>

              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Department Name</TableHead>
                      <TableHead>Total Dispatches</TableHead>
                      <TableHead>Delivered (L)</TableHead>
                      <TableHead>Consumed (L)</TableHead>
                      <TableHead>Wastage (L)</TableHead>
                      <TableHead className="text-right">Monthly Wastage Rate</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedMonthlyDeptSummary.map((dept, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="font-bold text-slate-900">
                          {dept.departmentName}
                        </TableCell>
                        <TableCell className="font-mono text-slate-600">
                          {dept.records} batches
                        </TableCell>
                        <TableCell className="font-mono font-bold text-indigo-700">
                          {dept.deliveredLiters} L
                        </TableCell>
                        <TableCell className="font-mono font-bold text-emerald-600">
                          {dept.consumedLiters} L
                        </TableCell>
                        <TableCell className="font-mono font-bold text-rose-600">
                          {dept.wasteLiters} L
                        </TableCell>
                        <TableCell className="text-right">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-mono font-bold ${
                              dept.wastePct > 20
                                ? "bg-rose-100 text-rose-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {dept.wastePct}%
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination Controls */}
              {monthlyDeptSummary.length > 0 && (
                <div className="pt-2 border-t border-slate-100 bg-white">
                  <Pagination
                    currentPage={deptRankPage}
                    totalPages={deptRankTotalPages}
                    totalItems={monthlyDeptSummary.length}
                    pageSize={deptRankPageSize}
                    onPageChange={setDeptRankPage}
                    onPageSizeChange={(newSize) => {
                      setDeptRankPageSize(newSize);
                      setDeptRankPage(1);
                    }}
                    pageSizeOptions={[5, 10, 20]}
                  />
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: DIRECT DISPATCH TEA (IN LITERS)                         */}
      {/* ============================================================== */}
      <Dialog open={dispatchModalOpen} onOpenChange={setDispatchModalOpen}>
        <DialogContent className="max-w-md bg-white">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Coffee className="w-5 h-5 text-amber-600" />
              <span>Direct Tea Dispatch (Liters)</span>
            </DialogTitle>
            <p className="text-xs text-slate-500">
              Dispatch tea directly to shop floor department in Liters with photo proof.
            </p>
          </DialogHeader>

          <form onSubmit={handleDispatchSubmit} className="space-y-4 text-xs">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Target Department</label>
              <select
                value={dispatchForm.departmentId}
                onChange={(e) =>
                  setDispatchForm((p) => ({ ...p, departmentId: e.target.value }))
                }
                className="w-full border border-slate-300 rounded-lg p-2.5 text-xs bg-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 font-medium"
                required
              >
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name} {d.plantLocation ? `(${d.plantLocation})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Shift</label>
                <select
                  value={dispatchForm.shift}
                  onChange={(e) => setDispatchForm((p) => ({ ...p, shift: e.target.value }))}
                  className="w-full border border-slate-300 rounded-lg p-2 text-xs bg-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500"
                >
                  <option value="SHIFT_1">First Shift (06:30 - 15:30)</option>
                  <option value="GENERAL">General Shift (08:00 - 17:00)</option>
                  <option value="SHIFT_2">2nd Shift (15:30 - 00:30)</option>
                  <option value="SHIFT_3">3rd Shift (00:30 - 06:00)</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Session</label>
                <select
                  value={dispatchForm.session}
                  onChange={(e) => setDispatchForm((p) => ({ ...p, session: e.target.value }))}
                  className="w-full border border-slate-300 rounded-lg p-2 text-xs bg-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500"
                >
                  <option value="MORNING">Morning (1st Tea)</option>
                  <option value="EVENING">Evening (2nd Tea)</option>
                  <option value="NIGHT">Night Tea</option>
                </select>
              </div>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Delivered Quantity (in Liters)
              </label>
              <Input
                type="number"
                min="1"
                step="0.5"
                value={dispatchForm.deliveredLiters}
                onChange={(e) =>
                  setDispatchForm((p) => ({ ...p, deliveredLiters: e.target.value }))
                }
                className="font-mono text-sm font-bold text-indigo-700"
                required
              />
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                Standard kettle capacity: 20L - 25L
              </span>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Delivery Photo Proof (Optional)
              </label>
              <label
                className={`flex items-center gap-2.5 p-2.5 border-2 border-dashed rounded-xl transition ${
                  uploadingPhoto
                    ? "border-amber-400 bg-amber-50/70 cursor-wait"
                    : "border-slate-200 hover:border-amber-500 bg-slate-50 cursor-pointer"
                }`}
              >
                <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  {uploadingPhoto ? (
                    <UploadSpinner size="sm" className="text-amber-700" />
                  ) : (
                    <Camera className="w-4 h-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-slate-800 block">
                    {uploadingPhoto ? getUploadStageText(uploadStage) : "Upload or Capture Photo"}
                  </span>
                  <span className="text-[10px] text-slate-500 block">
                    Auto-compressed for fast upload
                  </span>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingPhoto}
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
              {photoError && (
                <p className="mt-1 text-[11px] font-medium text-rose-600">{photoError}</p>
              )}
              {dispatchForm.deliveryPhoto && (
                <div className="mt-2 flex items-center gap-2.5 p-2 rounded-xl bg-emerald-50 border border-emerald-200">
                  <img
                    src={dispatchForm.deliveryPhoto}
                    alt="Upload Preview"
                    className="w-12 h-12 rounded-lg object-cover border border-emerald-200 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <UploadSuccessBadge
                      sizeKb={photoUploadMeta?.sizeKb}
                      savedPercent={photoUploadMeta?.savedPercent}
                      className="border-0 p-0 bg-transparent"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDispatchForm((p) => ({ ...p, deliveryPhoto: "" }));
                      setPhotoUploadMeta(null);
                    }}
                    className="text-[11px] font-semibold text-slate-500 hover:text-rose-600 px-1.5 py-0.5 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Dispatch Notes</label>
              <Input
                type="text"
                placeholder="e.g. Dispatched 20L kettle to Bay 3 supervisor"
                value={dispatchForm.notes}
                onChange={(e) => setDispatchForm((p) => ({ ...p, notes: e.target.value }))}
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDispatchModalOpen(false)}
                disabled={submittingDispatch}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submittingDispatch || uploadingPhoto}
                className="bg-amber-600 hover:bg-amber-700 text-white"
              >
                {uploadingPhoto
                  ? "Uploading Photo..."
                  : submittingDispatch
                  ? "Dispatching..."
                  : "Confirm Tea Dispatch"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ============================================================== */}
      {/* MODAL: PHOTO PROOF PREVIEW                                     */}
      {/* ============================================================== */}
      {previewPhoto && (
        <Dialog open={Boolean(previewPhoto)} onOpenChange={() => setPreviewPhoto(null)}>
          <DialogContent className="max-w-xl bg-white p-4">
            <DialogHeader>
              <DialogTitle className="text-sm font-bold flex items-center gap-2">
                <Camera className="w-4 h-4 text-indigo-600" />
                <span>Tea Kettle Delivery Evidence Photo</span>
              </DialogTitle>
            </DialogHeader>
            <div className="mt-2 overflow-hidden rounded-xl border border-slate-200">
              <img
                src={previewPhoto}
                alt="Delivery Proof"
                className="w-full h-auto max-h-[70vh] object-contain"
              />
            </div>
            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setPreviewPhoto(null)}>
                Close Preview
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
