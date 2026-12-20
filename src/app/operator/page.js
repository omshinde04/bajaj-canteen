"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Pagination from "@/components/Pagination";
import { Card } from "@/components/ui/card";
import { getCachedUser, fetchCurrentUser } from "@/lib/client-session";
import {
  ClipboardCheck,
  Clock,
  CheckCircle2,
  Camera,
  ArrowRight,
  RefreshCw,
  Building2,
  Layers,
  Search,
  Coffee,
  PackageCheck,
  UtensilsCrossed,
  Wrench,
  Crown,
  ChevronRight,
  Users,
  Activity,
  Droplets,
  Trash2,
} from "lucide-react";
import { useISTDateState } from "@/hooks/useIstDate";
import { DateFilterControl, HistoricalDateBanner } from "@/components/DateFilterControl";
import {
  resolveUserModules,
  isAdminRole,
  canAccessDepartmentChecksheet,
} from "@/lib/roles";

function getCounterStatusMeta(log) {
  if (log?.status === "CLOSED") {
    return { label: "Closed", tone: "bg-blue-50 text-brand border-blue-200/80" };
  }
  if (log?.status === "OPEN" || log?.isReady) {
    return { label: "Live", tone: "bg-emerald-50 text-emerald-700 border-emerald-200/80" };
  }
  return { label: "Pending", tone: "bg-slate-100 text-slate-600 border-slate-200/80" };
}

function getStockTotals(stockSummary) {
  const list = Array.isArray(stockSummary) ? stockSummary : [];
  const totalClosing = list.reduce((sum, item) => sum + (Number(item.closingStock) || 0), 0);
  const totalUsed = list.reduce((sum, item) => sum + (Number(item.totalConsumption) || 0), 0);
  return { count: list.length, totalClosing, totalUsed };
}

export default function OperatorTaskboard() {
  const {
    selectedDate: activeDate,
    setSelectedDate: setActiveDate,
    todayStr,
    yesterdayStr,
    goToToday,
  } = useISTDateState();
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Checksheets State (Op 2 & Admins)
  const [checkSheets, setCheckSheets] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [checksheetGroup, setChecksheetGroup] = useState("ALL"); // ALL, MAIN (0-25), JH (26-50+)
  const [checksheetTab, setChecksheetTab] = useState("DUE"); // DUE, COMPLETED, ALL
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);

  // Counters State (Op 1 & Admins)
  const [counterLogs, setCounterLogs] = useState([]);
  const [counterSummary, setCounterSummary] = useState(null);

  // Tea Logistics State (Op 3 & Admins)
  const [teaSummary, setTeaSummary] = useState(null);

  // Stock State (Op 1, Op 2 & Admins)
  const [stockSummary, setStockSummary] = useState([]);

  // Overtime State (OT Supervisors & Admins)
  const [otSummary, setOtSummary] = useState(null);

  // Garbage State (Garbage Operators & Admins)
  const [garbageSummary, setGarbageSummary] = useState(null);

  useEffect(() => {
    const cached = getCachedUser();
    if (cached) {
      setCurrentUser(cached);
    }

    fetchCurrentUser().then((resolvedUser) => {
      if (resolvedUser) setCurrentUser(resolvedUser);
    });
  }, []);

  const fetchData = async () => {
    if (!activeDate) return;
    try {
      setLoading(true);
      const today = activeDate;
      const roleCode = currentUser?.role?.code;

      const promises = [];

      const isAdminUser = isAdminRole(currentUser);
      const allowedSet = new Set(resolveUserModules(currentUser));

      const needChecksheets = Boolean(currentUser) && (isAdminUser || allowedSet.has("checksheets"));
      const needCounters = Boolean(currentUser) && (isAdminUser || allowedSet.has("counters"));
      const needTea = Boolean(currentUser) && (isAdminUser || allowedSet.has("tea-delivery"));
      const needStock = Boolean(currentUser) && (isAdminUser || allowedSet.has("biscuit-audit"));
      const needOT = Boolean(currentUser) && (isAdminUser || allowedSet.has("overtime"));
      const needGarbage = Boolean(currentUser) && (isAdminUser || allowedSet.has("garbage"));

      if (needChecksheets) {
        promises.push(
          fetch("/api/checksheets", { cache: "no-store" })
            .then((r) => r.json())
            .then((d) => setCheckSheets(d.checkSheets || []))
            .catch(() => {})
        );
        promises.push(
          fetch(`/api/submissions?date=${encodeURIComponent(today)}&limit=200`, { cache: "no-store" })
            .then((r) => r.json())
            .then((d) => setSubmissions(d.submissions || []))
            .catch(() => {})
        );
      }

      if (needCounters) {
        promises.push(
          fetch(`/api/counter-logs?date=${today}`, { cache: "no-store" })
            .then((r) => r.json())
            .then((d) => {
              if (d.success) {
                setCounterLogs(d.logs || []);
                setCounterSummary(d.summary || null);
              }
            })
            .catch(() => {})
        );
      }

      if (needTea) {
        promises.push(
          fetch(`/api/tea-delivery?date=${today}`, { cache: "no-store" })
            .then((r) => r.json())
            .then((d) => {
              if (d.success) setTeaSummary(d.summary || null);
            })
            .catch(() => {})
        );
      }

      if (needStock) {
        promises.push(
          fetch(`/api/stock-audit?date=${today}`, { cache: "no-store" })
            .then((r) => r.json())
            .then((d) => {
              if (d.success) setStockSummary(d.currentDayAudit || []);
            })
            .catch(() => {})
        );
      }

      if (needOT) {
        promises.push(
          fetch(`/api/overtime?date=${today}`, { cache: "no-store" })
            .then((r) => r.json())
            .then((d) => {
              if (d.success) setOtSummary(d.summary || null);
            })
            .catch(() => {})
        );
      }

      if (needGarbage) {
        promises.push(
          fetch(`/api/garbage?date=${today}`, { cache: "no-store" })
            .then((r) => r.json())
            .then((d) => {
              if (d.success) setGarbageSummary(d.summary || null);
            })
            .catch(() => {})
        );
      }

      await Promise.all(promises);
    } catch (err) {
      console.error("Failed to load operator tasks:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser !== null) {
      fetchData();
    }
  }, [currentUser, activeDate]);

  const roleCode = currentUser?.role?.code || "GENERAL";
  const isAdmin = isAdminRole(currentUser);
  const allowedModules = resolveUserModules(currentUser);
  const hasModule = (key) => isAdmin || allowedModules.includes(key);
  const isOp1 = !isAdmin && hasModule("counters");
  const isOp2 = !isAdmin && hasModule("checksheets");
  const isOp3 = !isAdmin && hasModule("tea-delivery");
  const isOT = !isAdmin && hasModule("overtime");

  // Checksheets Mapping (department-scoped for non-Admin department operators)
  const scopedCheckSheets = currentUser
    ? checkSheets.filter((cs) => canAccessDepartmentChecksheet(currentUser, cs))
    : checkSheets;

  const mappedTasks = scopedCheckSheets.map((cs) => {
    const matchingSub = submissions.find(
      (s) => s.checkSheet?._id === cs._id || s.checkSheet?.code === cs.code
    );

    let status = "DUE";
    let statusLabel = "Due";
    let statusColor = "text-amber-700 bg-amber-50 border-amber-200";

    if (matchingSub) {
      if (matchingSub.status === "APPROVED") {
        status = "COMPLETED";
        statusLabel = "Done";
        statusColor = "text-emerald-700 bg-emerald-50 border-emerald-200";
      } else if (matchingSub.status === "PENDING_APPROVAL" || matchingSub.status === "SUBMITTED") {
        status = "PENDING_REVIEW";
        statusLabel = "In Review";
        statusColor = "text-brand bg-blue-50 border-blue-200";
      } else if (matchingSub.status === "REJECTED") {
        status = "REJECTED";
        statusLabel = "Rework";
        statusColor = "text-rose-700 bg-rose-50 border-rose-200";
      }
    }

    const group = cs.code && cs.code.startsWith("CS-JH-") ? "JH" : "MAIN";

    return {
      ...cs,
      taskStatus: status,
      statusLabel,
      statusColor,
      group,
    };
  });

  const countMain = mappedTasks.filter((s) => s.group === "MAIN").length;
  const countJH = mappedTasks.filter((s) => s.group === "JH").length;
  const mainDone = mappedTasks.filter(
    (s) => s.group === "MAIN" && (s.taskStatus === "COMPLETED" || s.taskStatus === "PENDING_REVIEW")
  ).length;
  const jhDone = mappedTasks.filter(
    (s) => s.group === "JH" && (s.taskStatus === "COMPLETED" || s.taskStatus === "PENDING_REVIEW")
  ).length;

  const dueCount = mappedTasks.filter(
    (t) => t.taskStatus === "DUE" || t.taskStatus === "REJECTED"
  ).length;
  const completedCount = mappedTasks.filter(
    (t) => t.taskStatus === "COMPLETED" || t.taskStatus === "PENDING_REVIEW"
  ).length;
  const compliancePct = scopedCheckSheets.length
    ? Math.round((completedCount / scopedCheckSheets.length) * 100)
    : 0;

  const filteredTasks = mappedTasks.filter((t) => {
    if (checksheetGroup === "MAIN" && t.group !== "MAIN") return false;
    if (checksheetGroup === "JH" && t.group !== "JH") return false;
    if (checksheetTab === "DUE" && t.taskStatus !== "DUE" && t.taskStatus !== "REJECTED") return false;
    if (checksheetTab === "COMPLETED" && t.taskStatus !== "COMPLETED" && t.taskStatus !== "PENDING_REVIEW") return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        t.title.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        (t.category && t.category.toLowerCase().includes(q))
      );
    }
    return true;
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [checksheetGroup, checksheetTab, search]);

  const totalPages = Math.ceil(filteredTasks.length / pageSize) || 1;
  const paginatedTasks = filteredTasks.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  // Counters Snapshot Data
  const shift1Breakfast = counterLogs.find(
    (l) => (l.shift === "SHIFT_1" || l.shift === "SHIFT_1_GEN") && l.mealType === "BREAKFAST"
  );
  const shift1Lunch = counterLogs.find(
    (l) => (l.shift === "SHIFT_1" || l.shift === "SHIFT_1_GEN") && l.mealType === "LUNCH"
  );
  const genLunch = counterLogs.find((l) => l.shift === "GENERAL" && l.mealType === "LUNCH");
  const shift2Snacks = counterLogs.find((l) => l.shift === "SHIFT_2" && l.mealType === "SNACKS");
  const shift2Dinner = counterLogs.find((l) => l.shift === "SHIFT_2" && l.mealType === "DINNER");
  const shift3Snacks = counterLogs.find((l) => l.shift === "SHIFT_3" && l.mealType === "SNACKS");
  const shift3Dinner = counterLogs.find((l) => l.shift === "SHIFT_3" && l.mealType === "DINNER");
  const vipLogs = counterLogs.filter((l) => l.shift === "VIP");

  const counterSnapshots = [
    { key: "s1b", title: "Shift 1 Breakfast", log: shift1Breakfast },
    { key: "s1l", title: "Shift 1 Lunch", log: shift1Lunch },
    { key: "gl", title: "General Lunch", log: genLunch },
  ];

  const stockTotals = getStockTotals(stockSummary);

  const roleHeader = isOp1
    ? {
        badge: "Operator 1",
        dot: "bg-emerald-500",
        title: "Counters & VIP Dining",
        subtitle: "Meal readiness, plate counts & biscuit pantry",
        icon: UtensilsCrossed,
      }
    : isOp2
    ? {
        badge: currentUser?.department?.name || "Checksheets",
        dot: "bg-brand",
        title: currentUser?.department?.name
          ? `${currentUser.department.name} Checksheets`
          : "Department Checksheets",
        subtitle: currentUser?.department?.name
          ? `Assigned checksheets & daily inspection tasks for ${currentUser.department.name}`
          : "Assigned department checksheets & inspection verification",
        icon: ClipboardCheck,
      }
    : isOp3
    ? {
        badge: "Operator 3",
        dot: "bg-amber-500",
        title: "Tea Kettle Logistics",
        subtitle: "Shop floor delivery liters, returns & wastage",
        icon: Coffee,
      }
    : isOT
    ? {
        badge: currentUser?.department?.code || "OT Lead",
        dot: "bg-brand",
        title: `${currentUser?.department?.name || "Department"} Overtime`,
        subtitle: "Shift 2-hour & 3-hour overtime attendance roster",
        icon: Clock,
      }
    : {
        badge: "Floor Hub",
        dot: "bg-emerald-500",
        title: "Canteen Floor Overview",
        subtitle: "Live snapshot across counters, tea, checksheets & stock",
        icon: Layers,
      };

  const RoleIcon = roleHeader.icon;

  // Assigned Modules Table (driven strictly by Admin RBAC permissions)
  const modules = [];
  if (hasModule("counters")) {
    modules.push({
      href: "/operator/counters",
      title: "Meal Counters & Plates",
      subtitle: "Shift 1, General, Shift 2, Shift 3 & VIP suites",
      pill: `${counterSummary?.consumedPlates || 0} / ${counterSummary?.totalPlates || 0}`,
      icon: UtensilsCrossed,
      iconTone: "bg-emerald-100 text-emerald-700",
    });
  }
  if (hasModule("checksheets")) {
    modules.push({
      href: "/operator/checksheets",
      title: currentUser?.department?.name
        ? `${currentUser.department.name} Checksheets`
        : "Operational Checksheets",
      subtitle: currentUser?.department?.name
        ? `Scoped strictly to ${currentUser.department.name} inspections`
        : "Assign a department in Users Access to view sheets",
      pill: `${completedCount}/${scopedCheckSheets.length} Done`,
      icon: ClipboardCheck,
      iconTone: "bg-blue-100 text-brand",
    });
  }
  if (hasModule("biscuit-audit")) {
    modules.push({
      href: "/operator/biscuit-audit",
      title: "Biscuit Pantry Audit",
      subtitle: "5 products • Live roll-over Op 1 ↔ Op 2",
      pill: `${stockTotals.totalClosing} pkts`,
      icon: PackageCheck,
      iconTone: "bg-amber-100 text-amber-700",
    });
  }
  if (hasModule("tea-delivery")) {
    modules.push({
      href: "/operator/tea-delivery",
      title: "Tea Logistics & Wastage",
      subtitle: "Floor kettle deliveries, returns & usage",
      pill: `${teaSummary?.totalDeliveredLiters || 0} L`,
      icon: Coffee,
      iconTone: "bg-amber-100 text-amber-700",
    });
  }
  if (hasModule("overtime")) {
    modules.push({
      href: "/operator/overtime",
      title: "Department Overtime (OT)",
      subtitle: `${currentUser?.department?.name || "Plant"} 2h & 3h rosters`,
      pill: `${(otSummary?.totalTwoHourCount || 0) + (otSummary?.totalThreeHourCount || 0)} OT`,
      icon: Clock,
      iconTone: "bg-sky-100 text-sky-700",
    });
  }
  if (hasModule("garbage")) {
    modules.push({
      href: "/operator/garbage",
      title: "Garbage & Waste Log",
      subtitle: "Food, dry & wet waste weights + live photos",
      pill: `${garbageSummary?.grandTotalWasteKg || 0} kg`,
      icon: Trash2,
      iconTone: "bg-emerald-100 text-emerald-700",
    });
  }

  return (
    <div className="space-y-4 sm:space-y-5 w-full min-w-0 pb-2 font-sans max-w-7xl mx-auto">
      {/* 1. COMPACT ROLE HEADER WITH DATE FILTER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/80 pb-3.5">
        <div className="flex items-start justify-between gap-3 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-navy text-white flex items-center justify-center shrink-0 shadow-xs">
              <RoleIcon className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-navy text-[10px] font-bold uppercase tracking-wider">
                  <span className={`w-1.5 h-1.5 rounded-full ${roleHeader.dot} animate-pulse`} />
                  {roleHeader.badge}
                </span>
                <span className="text-[11px] text-slate-400 font-mono tabular-nums">{activeDate}</span>
              </div>
              <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-navy truncate mt-0.5">
                {roleHeader.title}
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">{roleHeader.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            aria-label="Refresh floor overview"
            className="sm:hidden h-9 w-9 rounded-xl bg-white border border-slate-200/90 text-slate-600 hover:bg-slate-50 flex items-center justify-center shrink-0 active:scale-95 transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-brand" : ""}`} />
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <DateFilterControl
            selectedDate={activeDate}
            todayStr={todayStr}
            yesterdayStr={yesterdayStr}
            onDateChange={setActiveDate}
            compact
          />

          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            aria-label="Refresh floor overview"
            className="hidden sm:flex h-9 px-3.5 rounded-xl bg-white border border-slate-200/90 text-slate-600 hover:bg-slate-50 items-center justify-center gap-1.5 text-xs font-semibold shrink-0 active:scale-95 transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-brand" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <HistoricalDateBanner
        selectedDate={activeDate}
        todayStr={todayStr}
        onBackToToday={goToToday}
      />

      {/* 2. 2-COLUMN MOBILE ROLE KPI TELEMETRY */}
      {isOp1 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
          <Card className="p-3.5 rounded-2xl border-slate-200/80 shadow-xs bg-white space-y-1">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
                Plates Consumed
              </span>
              <span className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <UtensilsCrossed className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-xl font-extrabold text-navy font-mono tabular-nums">
              {counterSummary?.consumedPlates || 0}
              <span className="text-xs font-normal text-slate-400 ml-1">
                / {counterSummary?.totalPlates || 0}
              </span>
            </div>
            <p className="text-[11px] text-emerald-700 font-semibold truncate">
              {counterSummary?.allCountersReady ? "All counters ready" : "Service in progress"}
            </p>
          </Card>

          <Card className="p-3.5 rounded-2xl border-slate-200/80 shadow-xs bg-white space-y-1">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
                Leftover Balance
              </span>
              <span className="w-7 h-7 rounded-xl bg-blue-100 text-brand flex items-center justify-center shrink-0">
                <Activity className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-xl font-extrabold text-brand font-mono tabular-nums">
              {counterSummary?.balancePlates || 0}
              <span className="text-xs font-normal text-slate-400 ml-1">plates</span>
            </div>
            <p className="text-[11px] text-slate-500 truncate">Across active shifts</p>
          </Card>

          <Card className="col-span-2 sm:col-span-1 p-3.5 rounded-2xl border-slate-200/80 shadow-xs bg-white space-y-1">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
                Biscuit Pantry
              </span>
              <span className="w-7 h-7 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <PackageCheck className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-xl font-extrabold text-navy font-mono tabular-nums">
              {stockTotals.totalClosing}
              <span className="text-xs font-normal text-slate-400 ml-1">pkts</span>
            </div>
            <p className="text-[11px] text-slate-500 truncate">Used today: {stockTotals.totalUsed} pkts</p>
          </Card>
        </div>
      )}

      {isOp2 && (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          <Card className="p-3.5 rounded-2xl border-slate-200/80 shadow-xs bg-white space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
                Compliance SLA
              </span>
              <span className="w-7 h-7 rounded-xl bg-blue-100 text-brand flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-xl font-extrabold text-navy font-mono tabular-nums">
              {compliancePct}%
            </div>
            <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-brand h-full rounded-full transition-all duration-500"
                style={{ width: `${compliancePct}%` }}
              />
            </div>
          </Card>

          <Card className="p-3.5 rounded-2xl border-slate-200/80 shadow-xs bg-white space-y-1">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
                Tasks Today
              </span>
              <span className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-xl font-extrabold text-navy font-mono tabular-nums">
              {completedCount}
              <span className="text-xs font-normal text-slate-400 ml-1">/ {scopedCheckSheets.length}</span>
            </div>
            <p className="text-[11px] font-semibold text-amber-700 truncate">{dueCount} action due</p>
          </Card>
        </div>
      )}

      {isOp3 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          <Card className="p-3.5 rounded-2xl border-slate-200/80 shadow-xs bg-white space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-slate-500">Delivered</span>
              <span className="w-7 h-7 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <Coffee className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-xl font-extrabold text-navy font-mono tabular-nums">
              {teaSummary?.totalDeliveredLiters || 0} <span className="text-xs font-normal text-slate-400">L</span>
            </div>
          </Card>

          <Card className="p-3.5 rounded-2xl border-slate-200/80 shadow-xs bg-white space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-slate-500">Net Consumed</span>
              <span className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <Droplets className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-xl font-extrabold text-emerald-700 font-mono tabular-nums">
              {teaSummary?.totalConsumedLiters || 0} <span className="text-xs font-normal text-slate-400">L</span>
            </div>
          </Card>

          <Card className="p-3.5 rounded-2xl border-slate-200/80 shadow-xs bg-white space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-slate-500">Returned</span>
              <span className="w-7 h-7 rounded-xl bg-blue-100 text-brand flex items-center justify-center">
                <Activity className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-xl font-extrabold text-brand font-mono tabular-nums">
              {teaSummary?.totalReturnedLiters || 0} <span className="text-xs font-normal text-slate-400">L</span>
            </div>
          </Card>

          <Card className="p-3.5 rounded-2xl border-slate-200/80 shadow-xs bg-white space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-slate-500">Wastage</span>
              <span className="w-7 h-7 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
                <Coffee className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-xl font-extrabold text-rose-600 font-mono tabular-nums">
              {teaSummary?.totalWasteLiters || 0} <span className="text-xs font-normal text-slate-400">L</span>
            </div>
          </Card>
        </div>
      )}

      {isOT && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
          <Card className="p-3.5 rounded-2xl border-slate-200/80 shadow-xs bg-white space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-slate-500">2-Hour OT</span>
              <span className="w-7 h-7 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center">
                <Clock className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-xl font-extrabold text-navy font-mono tabular-nums">
              {otSummary?.totalTwoHourCount || 0}
            </div>
          </Card>

          <Card className="p-3.5 rounded-2xl border-slate-200/80 shadow-xs bg-white space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-slate-500">3-Hour OT</span>
              <span className="w-7 h-7 rounded-xl bg-blue-100 text-brand flex items-center justify-center">
                <Clock className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-xl font-extrabold text-brand font-mono tabular-nums">
              {otSummary?.totalThreeHourCount || 0}
            </div>
          </Card>

          <Card className="col-span-2 sm:col-span-1 p-3.5 rounded-2xl border-slate-200/80 shadow-xs bg-white space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-slate-500">Total OT Headcount</span>
              <span className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <Users className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-xl font-extrabold text-emerald-700 font-mono tabular-nums">
              {(otSummary?.totalTwoHourCount || 0) + (otSummary?.totalThreeHourCount || 0)}
            </div>
          </Card>
        </div>
      )}

      {isAdmin && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          <Card className="p-3.5 rounded-2xl border-slate-200/80 shadow-xs bg-white space-y-1">
            <span className="text-[10px] font-bold uppercase text-slate-500">Checksheets</span>
            <div className="text-xl font-extrabold text-navy font-mono tabular-nums">
              {completedCount} <span className="text-xs font-normal text-slate-400">/ {checkSheets.length}</span>
            </div>
          </Card>
          <Card className="p-3.5 rounded-2xl border-slate-200/80 shadow-xs bg-white space-y-1">
            <span className="text-[10px] font-bold uppercase text-slate-500">Tea Sent</span>
            <div className="text-xl font-extrabold text-amber-700 font-mono tabular-nums">
              {teaSummary?.totalDeliveredLiters || 0} L
            </div>
          </Card>
          <Card className="p-3.5 rounded-2xl border-slate-200/80 shadow-xs bg-white space-y-1">
            <span className="text-[10px] font-bold uppercase text-slate-500">Plates Served</span>
            <div className="text-xl font-extrabold text-emerald-700 font-mono tabular-nums">
              {counterSummary?.consumedPlates || 0}
            </div>
          </Card>
          <Card className="p-3.5 rounded-2xl border-slate-200/80 shadow-xs bg-white space-y-1">
            <span className="text-[10px] font-bold uppercase text-slate-500">Biscuits Left</span>
            <div className="text-xl font-extrabold text-brand font-mono tabular-nums">
              {stockTotals.totalClosing}
            </div>
          </Card>
        </div>
      )}

      {/* 3. ASSIGNED MODULES - CLEAN GROUPED ACTION ROWS */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Quick Workspaces
          </h2>
          <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Live Sync
          </span>
        </div>

        {modules.length === 0 ? (
          <div className="bg-white rounded-2xl border border-amber-200/80 bg-amber-50/40 p-6 text-center space-y-2 shadow-xs">
            <p className="text-sm font-bold text-navy">No Workspace Modules Assigned Yet</p>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Your account ({currentUser?.department?.name || "Floor Terminal"}) does not have any module permissions enabled yet. Please ask your Plant Administrator to enable the required workspace modules for your login.
            </p>
          </div>
        ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs divide-y divide-slate-100 overflow-hidden md:grid md:grid-cols-2 md:divide-y-0 md:gap-3 md:bg-transparent md:border-0 md:shadow-none">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.href}
                href={mod.href}
                className="flex items-center justify-between gap-3 p-3.5 md:p-4 bg-white md:rounded-2xl md:border md:border-slate-200/80 md:shadow-xs hover:bg-slate-50/70 md:hover:border-brand/50 transition active:scale-[0.99]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${mod.iconTone}`}>
                    <Icon className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-navy truncate">{mod.title}</h3>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">{mod.subtitle}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] font-mono font-bold text-brand bg-blue-50 px-2.5 py-1 rounded-full tabular-nums">
                    {mod.pill}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              </Link>
            );
          })}
        </div>
        )}
      </div>

      {/* 4. ROLE-SCOPED WORKSPACE SNAPSHOT */}
      {isOp1 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Today&apos;s Counter Status
            </h2>
            <Link
              href="/operator/counters"
              className="text-xs font-bold text-brand hover:underline inline-flex items-center gap-1"
            >
              <span>Manage All</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs divide-y divide-slate-100 overflow-hidden md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-3 md:divide-y-0 md:bg-transparent md:border-0 md:shadow-none">
            {counterSnapshots.map((item) => {
              const st = getCounterStatusMeta(item.log);
              return (
                <Link
                  key={item.key}
                  href="/operator/counters"
                  className="p-3.5 bg-white md:rounded-2xl md:border md:border-slate-200/80 md:shadow-xs flex items-center justify-between gap-3 hover:bg-slate-50/70 transition"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-bold text-navy truncate">{item.title}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${st.tone}`}>
                        {st.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 text-[11px] text-slate-500">
                      <span className={`inline-flex items-center gap-1 ${item.log?.openingPhoto ? "text-emerald-700 font-semibold" : "text-slate-400"}`}>
                        <Camera className="w-3 h-3" /> Open
                      </span>
                      <span className={`inline-flex items-center gap-1 ${item.log?.closingPhoto ? "text-brand font-semibold" : "text-slate-400"}`}>
                        <Camera className="w-3 h-3" /> Close
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-extrabold text-navy tabular-nums">
                      {item.log?.consumedPlates || 0} / {item.log?.totalPlates || 0}
                    </div>
                    <div className="text-[10px] text-slate-400">plates</div>
                  </div>
                </Link>
              );
            })}

            {/* Shift 2 Summary Row */}
            {(() => {
              const s2Active = shift2Snacks?.status === "OPEN" || shift2Dinner?.status === "OPEN";
              const s2Closed = shift2Snacks?.status === "CLOSED" && shift2Dinner?.status === "CLOSED";
              const pill = s2Closed
                ? { label: "Closed", cls: "bg-blue-50 text-brand border-blue-200/80" }
                : s2Active
                ? { label: "Live", cls: "bg-emerald-50 text-emerald-700 border-emerald-200/80" }
                : { label: "Pending", cls: "bg-slate-100 text-slate-600 border-slate-200/80" };
              return (
                <Link
                  href="/operator/counters"
                  className="p-3.5 bg-white md:rounded-2xl md:border md:border-slate-200/80 md:shadow-xs flex items-center justify-between gap-3 hover:bg-slate-50/70 transition"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-bold text-navy truncate">Shift 2 Snacks &amp; Dinner</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${pill.cls}`}>
                        {pill.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      Snacks: {shift2Snacks?.status || "Pending"} &bull; Dinner: {shift2Dinner?.status || "Pending"}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-extrabold text-navy tabular-nums">
                      {(shift2Snacks?.consumedPlates || 0) + (shift2Dinner?.consumedPlates || 0)}
                    </div>
                    <div className="text-[10px] text-slate-400">consumed</div>
                  </div>
                </Link>
              );
            })()}

            {/* Shift 3 Night Summary Row */}
            <Link
              href="/operator/counters"
              className="p-3.5 bg-white md:rounded-2xl md:border md:border-slate-200/80 md:shadow-xs flex items-center justify-between gap-3 hover:bg-slate-50/70 transition"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-bold text-navy truncate">Shift 3 Night Kitchen</span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                      shift3Snacks?.status === "OPEN" || shift3Dinner?.status === "OPEN"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200/80"
                        : "bg-slate-100 text-slate-600 border-slate-200/80"
                    }`}
                  >
                    {shift3Snacks?.status === "OPEN" || shift3Dinner?.status === "OPEN" ? "Live" : "Pending"}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 truncate">Night snacks &amp; midnight dinner</p>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs font-mono font-extrabold text-navy tabular-nums">
                  {(shift3Snacks?.consumedPlates || 0) + (shift3Dinner?.consumedPlates || 0)}
                </div>
                <div className="text-[10px] text-slate-400">consumed</div>
              </div>
            </Link>

            {/* VIP Dining Suite Row */}
            <Link
              href="/operator/counters"
              className="p-3.5 bg-amber-50/30 md:rounded-2xl md:border md:border-amber-200/80 md:shadow-xs flex items-center justify-between gap-3 hover:bg-amber-50/60 transition"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <Crown className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[13px] font-bold text-navy truncate">VIP Dining Suite</div>
                  <p className="text-[11px] text-slate-500 truncate">
                    {vipLogs.length} / 4 executive meals logged
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-amber-700 shrink-0" />
            </Link>
          </div>
        </div>
      )}

      {/* B. OPERATOR 2 OR ADMIN: CHECKSHEETS TASKBOARD */}
      {(isOp2 || isAdmin) && (
        <div className="space-y-3 pt-1">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 sm:p-4 shadow-xs space-y-3">
            {/* Group Segmented Control */}
            <div className="bg-slate-200/75 p-1 rounded-2xl grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => setChecksheetGroup("MAIN")}
                className={`h-9 rounded-xl px-2 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  checksheetGroup === "MAIN" ? "bg-white text-navy shadow-xs" : "text-slate-600"
                }`}
              >
                <UtensilsCrossed className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Main ({mainDone}/{countMain})</span>
              </button>

              <button
                type="button"
                onClick={() => setChecksheetGroup("JH")}
                className={`h-9 rounded-xl px-2 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  checksheetGroup === "JH" ? "bg-white text-navy shadow-xs" : "text-slate-600"
                }`}
              >
                <Wrench className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">JH ({jhDone}/{countJH})</span>
              </button>

              <button
                type="button"
                onClick={() => setChecksheetGroup("ALL")}
                className={`h-9 rounded-xl px-2 text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                  checksheetGroup === "ALL" ? "bg-white text-navy shadow-xs" : "text-slate-600"
                }`}
              >
                <span>All ({scopedCheckSheets.length})</span>
              </button>
            </div>

            {/* Search & Status Filters */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  placeholder="Search checksheet code or machine..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-brand"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {[
                  { key: "DUE", label: `Due (${dueCount})` },
                  { key: "COMPLETED", label: `Done (${completedCount})` },
                  { key: "ALL", label: "All Status" },
                ].map((st) => (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => setChecksheetTab(st.key)}
                    className={`h-8 px-3 rounded-full text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                      checksheetTab === st.key
                        ? "bg-navy text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center bg-white rounded-2xl border border-slate-200/80 space-y-2">
              <RefreshCw className="w-6 h-6 text-brand animate-spin mx-auto" />
              <p className="text-xs text-slate-500">Loading checksheets...</p>
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-white border border-slate-200/80 space-y-2 shadow-xs">
              <CheckCircle2 className="w-9 h-9 text-emerald-500 mx-auto" />
              <h3 className="text-sm font-bold text-navy">All Clear</h3>
              <p className="text-xs text-slate-500">No checksheets match your selected filters.</p>
            </div>
          ) : (
            <>
              {/* Mobile Grouped Inset Rows */}
              <div className="md:hidden bg-white rounded-2xl border border-slate-200/80 shadow-xs divide-y divide-slate-100 overflow-hidden">
                {paginatedTasks.map((task) => (
                  <Link
                    key={task._id}
                    href={`/operator/execute/${task._id}?date=${encodeURIComponent(selectedDate || todayStr)}`}
                    className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono font-bold text-brand">{task.code}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.2 rounded-full border ${task.statusColor}`}>
                          {task.statusLabel}
                        </span>
                      </div>
                      <h3 className="text-[13px] font-bold text-slate-900 leading-snug line-clamp-1">
                        {task.title}
                      </h3>
                      <p className="text-[11px] text-slate-500 truncate">
                        {typeof task.department === "object" ? task.department?.name : task.department || "Main Kitchen"}{" "}
                        &bull; SLA {task.slaHours || 2}h
                      </p>
                    </div>
                    <span
                      className={`h-8 px-3 rounded-xl text-[11px] font-bold inline-flex items-center shrink-0 ${
                        task.taskStatus === "COMPLETED"
                          ? "bg-slate-100 text-slate-700"
                          : "bg-brand text-white"
                      }`}
                    >
                      {task.taskStatus === "COMPLETED" ? "View" : "Start"}
                    </span>
                  </Link>
                ))}
              </div>

              {/* Desktop Cards */}
              <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {paginatedTasks.map((task) => (
                  <div
                    key={task._id}
                    className="flex flex-col justify-between p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:border-brand/50 transition-all group"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                          {task.group === "MAIN" ? "0–25 Main" : "26–50+ JH"}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${task.statusColor}`}>
                          {task.statusLabel}
                        </span>
                      </div>

                      <div>
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className="text-xs font-mono font-bold text-brand">{task.code}</span>
                          <span className="text-[10px] text-slate-400">&bull; {task.frequency || "Daily"}</span>
                        </div>
                        <h3 className="text-sm font-bold text-navy leading-snug line-clamp-2">{task.title}</h3>
                      </div>

                      <div className="space-y-1 text-xs text-slate-500">
                        <div className="flex items-center gap-1.5 truncate">
                          <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">
                            {typeof task.department === "object"
                              ? task.department?.name
                              : task.department || "Canteen Main Kitchen"}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-[11px]">
                          <span>SLA: {task.slaHours || 2}h</span>
                          {task.photoRequirement !== "none" && (
                            <span className="text-brand font-semibold inline-flex items-center gap-1">
                              <Camera className="w-3 h-3" /> Photo
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] text-slate-400">{task.fields?.length || 0} checkpoints</span>
                      <Link href={`/operator/execute/${task._id}?date=${encodeURIComponent(selectedDate || todayStr)}`}>
                        <button
                          className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                            task.taskStatus === "COMPLETED"
                              ? "bg-slate-100 hover:bg-slate-200 text-slate-700"
                              : "bg-brand hover:bg-primary-hover text-white shadow-xs"
                          }`}
                        >
                          <span>{task.taskStatus === "COMPLETED" ? "View" : "Execute"}</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {filteredTasks.length > pageSize && (
            <div className="p-2.5 bg-white rounded-2xl border border-slate-200/80">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
                pageSize={pageSize}
                onPageSizeChange={setPageSize}
                totalItems={filteredTasks.length}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
