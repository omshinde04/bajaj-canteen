"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Spinner, LoaderBlock } from "@/components/ui/loader";
import { PageHeader } from "@/components/ui/app-ui";
import {
  FileSpreadsheet,
  Coffee,
  CheckCircle2,
  Clock,
  Building2,
  Sparkles,
  ArrowRight,
  RefreshCw,
  FileDown,
  PieChart,
  Calendar,
} from "lucide-react";
import { getISTDateStr, getISTMonthStr } from "@/lib/ist-date";
import { useISTDateState } from "@/hooks/useIstDate";
import { DateFilterControl, HistoricalDateBanner } from "@/components/DateFilterControl";

export default function AdminDashboardPage() {
  const {
    selectedDate,
    setSelectedDate,
    todayStr,
    yesterdayStr,
    isToday,
    goToToday,
  } = useISTDateState();
  const [selectedMonth, setSelectedMonth] = useState("");
  const [loading, setLoading] = useState(true);
  const [reportData, setReportData] = useState(null);
  const [teaDeliveryData, setTeaDeliveryData] = useState(null);
  const [otData, setOtData] = useState(null);
  const [chartPeriod, setChartPeriod] = useState("daily"); // "daily" or "monthly"
  const [quickTeaModal, setQuickTeaModal] = useState(false);
  const [selectedDeptId, setSelectedDeptId] = useState("");
  const [deliveredLitersInput, setDeliveredLitersInput] = useState(20);
  const [shiftInput, setShiftInput] = useState("SHIFT_1");
  const [sessionInput, setSessionInput] = useState("MORNING");
  const [submittingTea, setSubmittingTea] = useState(false);
  const [allDepartments, setAllDepartments] = useState([]);

  useEffect(() => {
    if (selectedDate && !selectedMonth) {
      setSelectedMonth(selectedDate.slice(0, 7));
    }
  }, [selectedDate, selectedMonth]);

  const fetchDashboardData = async () => {
    if (!selectedDate) return;
    setLoading(true);
    try {
      const targetDate = selectedDate || getISTDateStr();
      const targetMonth = selectedMonth || targetDate.slice(0, 7);
      const summaryQuery =
        chartPeriod === "monthly"
          ? `type=monthly&month=${encodeURIComponent(targetMonth)}`
          : `type=daily&date=${encodeURIComponent(targetDate)}`;
      const teaQuery =
        chartPeriod === "monthly"
          ? `month=${encodeURIComponent(targetMonth)}`
          : `date=${encodeURIComponent(targetDate)}`;

      const [repRes, teaRes, otRes] = await Promise.all([
        fetch(`/api/reports/summary?${summaryQuery}`, { cache: "no-store" }).then((r) => r.json()),
        fetch(`/api/tea-delivery?${teaQuery}`, { cache: "no-store" }).then((r) => r.json()),
        fetch(`/api/overtime?date=${encodeURIComponent(targetDate)}`, { cache: "no-store" })
          .then((r) => r.json())
          .catch(() => ({})),
      ]);

      if (repRes.success) setReportData(repRes);
      if (teaRes.success) {
        setTeaDeliveryData(teaRes);
        if (teaRes.departments && teaRes.departments.length > 0) {
          setAllDepartments(teaRes.departments);
          if (!selectedDeptId) setSelectedDeptId(teaRes.departments[0]._id);
        }
      }
      if (otRes?.success) setOtData(otRes);
    } catch (e) {
      console.error("Dashboard data fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedDate) {
      fetchDashboardData();
    }
  }, [chartPeriod, selectedDate, selectedMonth]);

  const handleQuickLogTea = async (e) => {
    e.preventDefault();
    if (!selectedDeptId || !deliveredLitersInput) return;
    setSubmittingTea(true);
    try {
      const targetDate = selectedDate || getISTDateStr();
      const res = await fetch("/api/tea-delivery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          departmentId: selectedDeptId,
          date: targetDate,
          shift: shiftInput,
          session: sessionInput,
          deliveredLiters: Number(deliveredLitersInput),
          notes: "Quick dispatch from Admin Dashboard",
          loggedBy: "Admin Dashboard",
        }),
      });
      if (res.ok) {
        setQuickTeaModal(false);
        fetchDashboardData();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSubmittingTea(false);
    }
  };

  const isInitialLoading = loading && !reportData;
  const totalChecksheets = reportData?.summary?.totalChecksheets ?? 0;
  const filledChecksheets = reportData?.summary?.filledChecksheets ?? 0;
  const pendingChecksheets = Math.max(0, totalChecksheets - filledChecksheets);
  const fillupPct = totalChecksheets > 0 ? Math.round((filledChecksheets / totalChecksheets) * 100) : 0;
  const departmentCount = reportData?.allDepartments?.length ?? allDepartments.length;
  
  const teaLitersSummary = teaDeliveryData?.summary || {
    totalDeliveredLiters: 0,
    totalReturnedLiters: 0,
    totalConsumedLiters: 0,
    totalWasteLiters: 0,
    wastePercentage: 0,
  };
  const deptLitersSummary = teaDeliveryData?.deptSummary || [];

  return (
    <div className="space-y-5 sm:space-y-6 w-full min-w-0 max-w-7xl mx-auto pb-2 font-sans">
      <PageHeader
        icon={PieChart}
        eyebrow={
          <span className="text-[10px] font-bold uppercase tracking-wider text-brand bg-primary-soft px-2 py-0.5 rounded-full border border-primary-border inline-flex items-center gap-1">
            Plant II &bull; Executive Console
          </span>
        }
        title="Operations Dashboard"
        subtitle="Live checksheet compliance, kettle tea logistics & shift dispatch"
        actions={
          <>
            {chartPeriod === "monthly" ? (
              <div className="flex items-center gap-1.5 bg-white border border-slate-200/90 rounded-xl px-2.5 h-9 sm:h-10 shadow-2xs">
                <Calendar className="w-3.5 h-3.5 text-brand shrink-0" />
                <input
                  type="month"
                  value={selectedMonth || ""}
                  max={getISTMonthStr()}
                  onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
                  aria-label="Filter dashboard month"
                  className="bg-transparent text-xs font-mono font-semibold text-slate-900 focus:outline-none cursor-pointer"
                />
              </div>
            ) : (
              <DateFilterControl
                selectedDate={selectedDate}
                todayStr={todayStr}
                yesterdayStr={yesterdayStr}
                onDateChange={setSelectedDate}
              />
            )}

            <Button
              variant="default"
              size="default"
              onClick={() => setQuickTeaModal(true)}
              className="bg-amber-600 hover:bg-amber-700 text-white shadow-2xs flex-1 sm:flex-none"
            >
              <Coffee className="w-4 h-4 text-white shrink-0" />
              <span>Dispatch Tea</span>
            </Button>

            <Button
              variant="outline"
              size="default"
              asChild
              className="flex-1 sm:flex-none"
            >
              <Link href={`/admin/reports${selectedDate ? `?date=${selectedDate}` : ""}`}>
                <FileDown className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Reports</span>
              </Link>
            </Button>

            <Button
              variant="outline"
              size="icon"
              onClick={fetchDashboardData}
              disabled={loading}
              title="Refresh Data"
              className="h-9 w-9 shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-brand" : ""}`} />
            </Button>
          </>
        }
      />

      {chartPeriod === "daily" && (
        <HistoricalDateBanner
          selectedDate={selectedDate}
          todayStr={todayStr}
          onBackToToday={goToToday}
        />
      )}

      {/* TOP KPI CARDS (2-COL GRID ON MOBILE, 4-COL ON DESKTOP) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {/* KPI 1: Checksheet Fill-up */}
        <Card className="p-3.5 sm:p-5 space-y-2">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
              Checksheets
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
              {isInitialLoading ? "—" : `${fillupPct}%`}
            </span>
            <span className="text-[11px] text-slate-500 tabular-nums">
              {isInitialLoading ? "(Loading...)" : `(${filledChecksheets}/${totalChecksheets})`}
            </span>
          </div>
          <div className="w-full bg-slate-100 h-1.5 sm:h-2 rounded-full overflow-hidden">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${fillupPct}%` }}
            />
          </div>
        </Card>

        {/* KPI 2: Pending Checksheets */}
        <Card className="p-3.5 sm:p-5 space-y-2">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
              Pending
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="text-xl sm:text-2xl font-extrabold text-amber-600 tabular-nums">
              {isInitialLoading ? "—" : pendingChecksheets}
            </span>
            <span className="text-[11px] text-slate-500">Due</span>
          </div>
          <p className="text-[11px] text-slate-400 truncate">Floor operator entry</p>
        </Card>

        {/* KPI 3: Total Tea Dispatched Today (In Liters) */}
        <Card className="p-3.5 sm:p-5 space-y-2">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
              Tea Sent
            </span>
            <div className="w-8 h-8 rounded-xl bg-orange-50 border border-orange-100 text-amber-600 flex items-center justify-center shrink-0">
              <Coffee className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
              {teaLitersSummary.totalDeliveredLiters}
            </span>
            <span className="text-[11px] text-slate-500 font-medium">Liters</span>
          </div>
          <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] pt-1 border-t border-slate-100">
            <span className="text-emerald-700 font-medium truncate">{teaLitersSummary.totalConsumedLiters}L used</span>
            <span className="text-rose-600 font-semibold truncate">{teaLitersSummary.wastePercentage}% waste</span>
          </div>
        </Card>

        {/* KPI 4: Active Factory Departments */}
        <Card className="p-3.5 sm:p-5 space-y-2">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
              Departments
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-100 text-brand flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
              {isInitialLoading && departmentCount === 0 ? "—" : departmentCount}
            </span>
            <span className="text-[11px] text-slate-500">Units</span>
          </div>
          <p className="text-[11px] text-slate-400 truncate">Engine, Vehicle, QA</p>
        </Card>
      </div>

      {/* TWO PRIMARY SECTIONS: POINT 5 (CHART) & POINT 9 (TEA COUNT DEPT-WISE) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* LEFT COLUMN: POINT 5 - CHECKSHEET CHART (FILLUP VS NOT FILLUP) */}
        <Card className="lg:col-span-5 p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                <PieChart className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Checksheet Fill-up Chart</h3>
                <p className="text-[11px] text-slate-500">Filled up vs. Not filled up</p>
              </div>
            </div>

            {/* Daily / Monthly Switcher */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs">
              <button
                onClick={() => setChartPeriod("daily")}
                className={`px-2.5 py-1 rounded font-medium transition cursor-pointer ${
                  chartPeriod === "daily"
                    ? "bg-white text-indigo-700 font-semibold shadow-xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                {isToday ? "Today" : "Daily"}
              </button>
              <button
                onClick={() => setChartPeriod("monthly")}
                className={`px-2.5 py-1 rounded font-medium transition cursor-pointer ${
                  chartPeriod === "monthly"
                    ? "bg-white text-indigo-700 font-semibold shadow-xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Monthly
              </button>
            </div>
          </div>

          {/* DONUT SVG CHART */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-4">
            <div className="relative w-40 h-40 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                {/* Background Ring */}
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  className="stroke-slate-100"
                  strokeWidth="11"
                  fill="transparent"
                />
                {/* Progress Ring (Filled up) */}
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  className="stroke-indigo-600 transition-all duration-1000 ease-out"
                  strokeWidth="11"
                  strokeDasharray={`${fillupPct * 2.38} 238`}
                  strokeLinecap="round"
                  fill="transparent"
                />
              </svg>
              {/* Center Metrics Text */}
              <div className="absolute flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-extrabold text-slate-900 tracking-tight font-mono">
                  {isInitialLoading ? "—" : `${fillupPct}%`}
                </span>
                <span className="text-[10px] uppercase font-bold text-slate-400">
                  {chartPeriod === "daily" ? "Daily SLA" : "Monthly"}
                </span>
              </div>
            </div>

            {/* Legend Column */}
            <div className="space-y-3 text-xs w-full sm:w-auto">
              <div className="flex items-center justify-between sm:justify-start gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-indigo-600" />
                  <span className="text-slate-700 font-medium">Filled Up Checksheets:</span>
                </div>
                <span className="font-bold text-slate-900 font-mono">
                  {isInitialLoading ? "—" : filledChecksheets}
                </span>
              </div>

              <div className="flex items-center justify-between sm:justify-start gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-slate-300" />
                  <span className="text-slate-700 font-medium">Pending (Not Filled):</span>
                </div>
                <span className="font-bold text-amber-600 font-mono">
                  {isInitialLoading ? "—" : pendingChecksheets}
                </span>
              </div>

              <div className="flex items-center justify-between sm:justify-start gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-emerald-500" />
                  <span className="text-slate-700 font-medium">Total Scheduled:</span>
                </div>
                <span className="font-bold text-slate-900 font-mono">
                  {isInitialLoading ? "—" : totalChecksheets}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Compliance Status Pill */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">Compliance Status:</span>
            {fillupPct >= 60 ? (
              <Badge variant="success" className="gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>SLA Target Met (Above 60%)</span>
              </Badge>
            ) : fillupPct > 0 ? (
              <Badge variant="warning" className="gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>In Progress ({fillupPct}%)</span>
              </Badge>
            ) : (
              <Badge variant="secondary" className="gap-1.5 text-slate-500">
                <Clock className="w-3.5 h-3.5" />
                <span>Awaiting Today&apos;s Runs (0%)</span>
              </Badge>
            )}
          </div>
        </Card>

        {/* RIGHT COLUMN: DEPARTMENT-WISE TEA LOGISTICS & WASTAGE (LITERS) */}
        <Card className="lg:col-span-7 p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
                <Coffee className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Department-wise Tea Distribution &amp; Wastage</h3>
                <p className="text-[11px] text-slate-500">Real-time shop floor kettle logistics in Liters (Delivered vs Return)</p>
              </div>
            </div>

            <Button
              variant="link"
              size="sm"
              asChild
            >
              <Link href="/admin/tea-count" className="text-indigo-600 font-semibold text-xs">
                Full Tea Logistics &amp; Monthly →
              </Link>
            </Button>
          </div>

          {/* DEPARTMENT BREAKDOWN BARS */}
          <div className="space-y-3">
            {deptLitersSummary.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <Coffee className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="font-semibold text-slate-700">No Tea Dispatched Yet Today</div>
                <p className="text-[11px] text-slate-400">
                  Click &quot;+ Dispatch Tea (Liters)&quot; or have tea operator record departmental dispatches.
                </p>
              </div>
            ) : (
              deptLitersSummary.map((dept, idx) => {
                const delivered = dept.deliveredLiters || 0;
                const consumed = dept.consumedLiters || 0;
                const waste = dept.wasteLiters || 0;
                const wastePct = dept.wastePct || 0;

                return (
                  <div key={idx} className="space-y-1.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800 flex items-center gap-2">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        {dept.departmentName}
                      </span>
                      <div className="flex items-center gap-2 font-mono">
                        <span className="font-bold text-indigo-700">{delivered} L</span>
                        <span className="text-[10px] text-slate-400">({wastePct}% waste)</span>
                      </div>
                    </div>

                    {/* Visual progress bar: Consumed (emerald) vs Waste (rose) */}
                    <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden flex">
                      <div
                        className="bg-emerald-500 h-full transition-all duration-500"
                        style={{
                          width: `${delivered > 0 ? Math.round((consumed / delivered) * 100) : 100}%`,
                        }}
                        title={`Consumed: ${consumed}L`}
                      />
                      <div
                        className="bg-rose-500 h-full transition-all duration-500"
                        style={{ width: `${wastePct}%` }}
                        title={`Wastage: ${waste}L`}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] pt-0.5 text-slate-500">
                      <span className="text-emerald-700 font-medium">Used: <strong>{consumed} L</strong></span>
                      <span className="text-rose-600 font-semibold">Wastage: <strong>{waste} L</strong></span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Quick Footer Summary */}
          <div className="pt-2 flex items-center justify-between text-xs text-slate-600 border-t border-slate-100 font-mono">
            <span>Combined Dispatched: <strong className="text-slate-900">{teaLitersSummary.totalDeliveredLiters} L</strong></span>
            <span className="text-emerald-700">Used: <strong>{teaLitersSummary.totalConsumedLiters} L</strong></span>
            <span className="text-rose-600">Waste: <strong>{teaLitersSummary.totalWasteLiters} L</strong></span>
          </div>
        </Card>
      </div>

      {/* 6-DEPARTMENT FACTORY OVERTIME (OT) LIVE HEADCOUNT */}
      <Card className="p-6 space-y-5 border-blue-200/80 bg-gradient-to-b from-blue-50/20 via-white to-white shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-100 text-blue-700">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900 text-sm">
                  Factory Overtime (OT) Live Monitoring
                </h3>
                <Badge variant="outline" className="text-blue-700 border-blue-200 bg-blue-50 text-[10px]">
                  6 Factory Bays
                </Badge>
              </div>
              <p className="text-[11px] text-slate-500">
                BAL (Canteen + Transport Mail) &amp; Contract Labour (Canteen Mail) 3-Hour / 2-Hour OT headcounts.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-xs font-bold text-slate-900 font-mono">
                Total OT: <span className="text-blue-700">{otData?.summary?.grandTotal || 0}</span> Workers
              </div>
              <div className="text-[10px] text-slate-500 font-mono">
                BAL: <b>{otData?.summary?.totalBalCount || 0}</b> (3h: {otData?.summary?.totalThreeHour || 0} | 2h: {otData?.summary?.totalTwoHour || 0}) &bull; Contract: <b>{otData?.summary?.totalContractCount || 0}</b>
              </div>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/operator/overtime">
                <span>OT Terminal →</span>
              </Link>
            </Button>
          </div>
        </div>

        {/* 6 DEPARTMENT CARDS GRID */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            { code: "DEPT_ENG_ASSY", name: "Engine Assembly" },
            { code: "DEPT_VEH_ASSY", name: "Vehicle Assembly" },
            { code: "DEPT_MACHINE_SHOP", name: "Machine Shop" },
            { code: "DEPT_PAINT_SHOP", name: "Paint Shop" },
            { code: "DEPT_PRESS_SHOP", name: "Press Shop" },
            { code: "DEPT_QA", name: "Quality Assurance" },
          ].map((bay, idx) => {
            const log = (otData?.logs || []).find(
              (l) => l.departmentCode === bay.code || l.departmentName === bay.name
            );
            const isLogged = !!log;

            return (
              <div
                key={idx}
                className={`p-3.5 rounded-xl border transition text-xs space-y-2 ${
                  isLogged
                    ? "bg-blue-50/40 border-blue-200"
                    : "bg-slate-50 border-slate-200"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isLogged ? "bg-emerald-500 animate-pulse" : "bg-slate-300"
                      }`}
                    />
                    <span className="font-bold text-slate-900">{bay.name}</span>
                  </div>
                  {isLogged ? (
                    <Badge variant="success" className="text-[9px] px-1.5 py-0.2">
                      Submitted
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-[9px] px-1.5 py-0.2">
                      Pending
                    </Badge>
                  )}
                </div>

                <div className="space-y-1.5 font-mono text-[10px]">
                  <div className="flex items-center justify-between text-slate-600 bg-white/90 px-2 py-1.5 rounded-lg border border-blue-100">
                    <span className="font-bold text-brand">BAL</span>
                    <span>3h: <b className="text-slate-900">{log?.threeHourCount || 0}</b></span>
                    <span>2h: <b className="text-slate-900">{log?.twoHourCount || 0}</b></span>
                    <span className="font-bold text-blue-700">{(log?.threeHourCount || 0) + (log?.twoHourCount || 0)}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600 bg-white/90 px-2 py-1.5 rounded-lg border border-teal-100">
                    <span className="font-bold text-teal-700">Contract</span>
                    <span>3h: <b className="text-slate-900">{log?.contractThreeHourCount || 0}</b></span>
                    <span>2h: <b className="text-slate-900">{log?.contractTwoHourCount || 0}</b></span>
                    <span className="font-bold text-teal-700">{(log?.contractThreeHourCount || 0) + (log?.contractTwoHourCount || 0)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span>{log?.loggedBy ? `By: ${log.loggedBy}` : "Awaiting supervisor"}</span>
                  <span>{log?.shift || "General"}</span>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* POINT 3: REAL-TIME CHECKSHEET STATUS STREAM */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-600" />
            <h3 className="font-bold text-slate-900 text-sm">Today&apos;s Checksheet Status Feed</h3>
          </div>
          <Button variant="link" size="sm" asChild>
            <Link href="/admin/checksheets">
              View All Checksheets →
            </Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {reportData?.checksheets?.slice(0, 6).map((cs, idx) => {
            const hasSubmission = reportData?.submissions?.some(
              (s) => s.checkSheet?._id === cs._id || s.checkSheet === cs._id || s.checkSheet?.code === cs.code
            );
            return (
              <div
                key={idx}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-0.5 truncate">
                  <div className="font-semibold text-slate-900 truncate">{cs.title}</div>
                  <div className="text-[10px] text-slate-500 font-mono">{cs.code} • {cs.category || "JH Inspection"}</div>
                </div>
                {hasSubmission ? (
                  <Badge variant="success">
                    Filled Up
                  </Badge>
                ) : (
                  <Badge variant="warning">
                    Pending
                  </Badge>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Shadcn Dialog: Quick Dispatch Tea (Liters) Modal */}
      <Dialog open={quickTeaModal} onOpenChange={setQuickTeaModal}>
        <DialogContent onClose={() => setQuickTeaModal(false)}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Coffee className="w-4 h-4 text-amber-600" />
              <span>Quick Dispatch Tea to Department (In Liters)</span>
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleQuickLogTea} className="space-y-4 text-xs">
            <div className="space-y-1">
              <label className="text-slate-700 font-semibold uppercase tracking-wider text-[10px]">
                Select Factory Department
              </label>
              <select
                value={selectedDeptId}
                onChange={(e) => setSelectedDeptId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-900 text-xs focus:outline-none focus:border-amber-600 focus:bg-white"
                required
              >
                {allDepartments.map((dept) => (
                  <option key={dept._id} value={dept._id}>
                    {dept.name} ({dept.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-slate-700 font-semibold uppercase tracking-wider text-[10px]">
                  Shift
                </label>
                <select
                  value={shiftInput}
                  onChange={(e) => setShiftInput(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-900 text-xs focus:outline-none focus:border-amber-600 focus:bg-white"
                >
                  <option value="SHIFT_1">First Shift (06:30 - 15:30)</option>
                  <option value="GENERAL">General (08:00 - 17:00)</option>
                  <option value="SHIFT_2">2nd Shift (15:30 - 00:30)</option>
                  <option value="SHIFT_3">3rd Shift (00:30 - 06:00)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-slate-700 font-semibold uppercase tracking-wider text-[10px]">
                  Session
                </label>
                <select
                  value={sessionInput}
                  onChange={(e) => setSessionInput(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-900 text-xs focus:outline-none focus:border-amber-600 focus:bg-white"
                >
                  <option value="MORNING">Morning (1st)</option>
                  <option value="EVENING">Evening (2nd)</option>
                  <option value="NIGHT">Night Tea</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-slate-700 font-semibold uppercase tracking-wider text-[10px]">
                  Delivered (L)
                </label>
                <Input
                  type="number"
                  min="1"
                  step="0.5"
                  value={deliveredLitersInput}
                  onChange={(e) => setDeliveredLitersInput(e.target.value)}
                  required
                  className="font-mono font-bold text-indigo-700"
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setQuickTeaModal(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="default"
                loading={submittingTea}
                className="bg-amber-600 hover:bg-amber-700 text-white"
              >
                {submittingTea ? "Dispatching..." : "Confirm Dispatch"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
