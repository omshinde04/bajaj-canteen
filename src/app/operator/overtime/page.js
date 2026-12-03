"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/loader";
import { PageHeader, KpiStatCard } from "@/components/ui/app-ui";
import { getCachedUser, fetchCurrentUser } from "@/lib/client-session";
import {
  Clock,
  Users,
  CheckCircle2,
  Calendar,
  Building2,
  Save,
  RotateCcw,
  ShieldCheck,
  AlertCircle,
  FileText,
  Lock,
  Utensils,
  Truck,
  Mail,
  Minus,
  Plus,
  ChevronRight,
  HardHat,
} from "lucide-react";
import { useISTDateState } from "@/hooks/useIstDate";
import { HistoricalDateBanner } from "@/components/DateFilterControl";
import { hasModuleAccess, getRoleHomePath, isAdminRole } from "@/lib/roles";

const SHIFTS = [
  { id: "GENERAL", short: "General", name: "General Shift", hours: "08:00 – 17:00" },
  { id: "SHIFT_1", short: "Shift 1", name: "First Shift", hours: "06:30 – 15:30" },
  { id: "SHIFT_2", short: "Shift 2", name: "2nd Shift", hours: "15:30 – 00:30" },
  { id: "SHIFT_3", short: "Shift 3", name: "3rd Shift", hours: "00:30 – 06:00" },
];

const QUICK_ADD_STEPS = [5, 10, 25];

const STEPPER_THEMES = {
  blue: {
    ringBorder: "border-blue-200/80 focus-within:border-brand",
    dot: "bg-brand",
    badgeStyle: "bg-blue-50 text-brand border-blue-200/80",
    plusBtn: "bg-blue-50 hover:bg-blue-100 text-brand border-blue-200/70",
  },
  indigo: {
    ringBorder: "border-indigo-200/80 focus-within:border-indigo-600",
    dot: "bg-indigo-600",
    badgeStyle: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
    plusBtn: "bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200/70",
  },
  teal: {
    ringBorder: "border-teal-200/80 focus-within:border-teal-600",
    dot: "bg-teal-600",
    badgeStyle: "bg-teal-50 text-teal-700 border-teal-200/80",
    plusBtn: "bg-teal-50 hover:bg-teal-100 text-teal-700 border-teal-200/70",
  },
  emerald: {
    ringBorder: "border-emerald-200/80 focus-within:border-emerald-600",
    dot: "bg-emerald-600",
    badgeStyle: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    plusBtn: "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200/70",
  },
};

function HeadcountStepperCard({
  label,
  badgeText,
  description,
  value,
  onChange,
  accentTone = "blue",
}) {
  const theme = STEPPER_THEMES[accentTone] || STEPPER_THEMES.blue;
  const num = Math.max(0, Number(value) || 0);

  return (
    <div
      className={`p-3.5 sm:p-4 rounded-2xl bg-white border ${theme.ringBorder} shadow-2xs transition-colors space-y-2.5`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full shrink-0 ${theme.dot}`} />
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-900 truncate">
              {label}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{description}</p>
        </div>
        <span
          className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border shrink-0 ${theme.badgeStyle}`}
        >
          {badgeText}
        </span>
      </div>

      {/* Tactile Mobile/Desktop Stepper */}
      <div className="flex items-center gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, num - 1))}
          aria-label={`Decrease ${label}`}
          className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 flex items-center justify-center border border-slate-200/80 transition cursor-pointer shrink-0"
        >
          <Minus className="w-4 h-4" />
        </button>

        <Input
          type="number"
          inputMode="numeric"
          min="0"
          value={value}
          onChange={(e) => {
            const raw = e.target.value;
            onChange(raw === "" ? "" : Math.max(0, Number(raw) || 0));
          }}
          className="font-mono text-2xl sm:text-3xl font-extrabold text-center text-navy h-11 tabular-nums bg-slate-50/70 border-slate-200 rounded-xl"
          placeholder="0"
        />

        <button
          type="button"
          onClick={() => onChange(num + 1)}
          aria-label={`Increase ${label}`}
          className={`w-11 h-11 rounded-xl border active:scale-95 flex items-center justify-center transition cursor-pointer shrink-0 ${theme.plusBtn}`}
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Quick-Add Presets */}
      <div className="flex items-center justify-between gap-1.5 pt-0.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          {QUICK_ADD_STEPS.map((step) => (
            <button
              key={step}
              type="button"
              onClick={() => onChange(num + step)}
              className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 active:scale-95 border border-slate-200/90 text-[11px] font-mono font-bold text-slate-700 transition cursor-pointer"
            >
              +{step}
            </button>
          ))}
        </div>
        {num > 0 && (
          <button
            type="button"
            onClick={() => onChange(0)}
            className="text-[11px] font-semibold text-slate-400 hover:text-rose-600 px-1.5 py-1 transition cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>
    </div>
  );
}

export default function OvertimeOperatorPage() {
  const {
    selectedDate: date,
    setSelectedDate: setDate,
    todayStr: todayMax,
    goToToday,
  } = useISTDateState();
  const [selectedShift, setSelectedShift] = useState("GENERAL");
  const [selectedDeptId, setSelectedDeptId] = useState("");
  // BAL (3-Hour first, 2-Hour second)
  const [threeHourCount, setThreeHourCount] = useState(0);
  const [twoHourCount, setTwoHourCount] = useState(0);
  // Contract Labour (3-Hour first, 2-Hour second)
  const [contractThreeHourCount, setContractThreeHourCount] = useState(0);
  const [contractTwoHourCount, setContractTwoHourCount] = useState(0);
  const [notes, setNotes] = useState("");

  const [currentUser, setCurrentUser] = useState(null);
  const [isSupervisorLocked, setIsSupervisorLocked] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const cached = getCachedUser();
    if (cached) {
      setCurrentUser(cached);
      const isAdminUser = isAdminRole(cached);
      const isSupervisor = !isAdminUser && (cached.role?.code === "OT_SUPERVISOR" || Boolean(cached.department?._id));
      setIsSupervisorLocked(isSupervisor);
      if (isSupervisor && cached.department?._id) {
        setSelectedDeptId(cached.department._id);
      }
    }
  }, []);

  const fetchData = useCallback(async () => {
    if (!date) return;
    setLoading(true);
    try {
      const [resolvedUser, otRes] = await Promise.all([
        fetchCurrentUser(),
        fetch(`/api/overtime?date=${date}`).then((r) => r.json()).catch(() => ({})),
      ]);

      let lockedDeptId = "";
      if (resolvedUser) {
        setCurrentUser(resolvedUser);
        const isAdminUser = isAdminRole(resolvedUser);
        const isSupervisor = !isAdminUser && (resolvedUser.role?.code === "OT_SUPERVISOR" || Boolean(resolvedUser.department?._id));
        setIsSupervisorLocked(isSupervisor);
        if (isSupervisor && resolvedUser.department?._id) {
          lockedDeptId = resolvedUser.department._id;
          setSelectedDeptId(lockedDeptId);
        }
      }

      if (otRes?.success) {
        const fetchedLogs = otRes.logs || [];
        const fetchedDepts = otRes.departments || [];
        setLogs(fetchedLogs);
        setSummary(otRes.summary || null);
        setDepartments(fetchedDepts);

        const resolvedDeptId =
          lockedDeptId ||
          selectedDeptId ||
          otRes.currentUserDepartment?._id ||
          fetchedDepts[0]?._id ||
          "";

        if (!selectedDeptId && resolvedDeptId) {
          setSelectedDeptId(resolvedDeptId);
        }

        const existingLog = fetchedLogs.find(
          (l) =>
            (l.department?._id === resolvedDeptId || l.department === resolvedDeptId) &&
            l.shift === selectedShift
        );

        if (existingLog) {
          setThreeHourCount(existingLog.threeHourCount || 0);
          setTwoHourCount(existingLog.twoHourCount || 0);
          setContractThreeHourCount(existingLog.contractThreeHourCount || 0);
          setContractTwoHourCount(existingLog.contractTwoHourCount || 0);
          setNotes(existingLog.notes || "");
        } else {
          setThreeHourCount(0);
          setTwoHourCount(0);
          setContractThreeHourCount(0);
          setContractTwoHourCount(0);
          setNotes("");
        }
      }
    } catch (e) {
      console.error("Failed to load overtime data:", e);
    } finally {
      setLoading(false);
    }
  }, [date, selectedShift, selectedDeptId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const parsed3hr = Math.max(0, Number(threeHourCount) || 0);
  const parsed2hr = Math.max(0, Number(twoHourCount) || 0);
  const balTotal = parsed3hr + parsed2hr;

  const parsedCon3hr = Math.max(0, Number(contractThreeHourCount) || 0);
  const parsedCon2hr = Math.max(0, Number(contractTwoHourCount) || 0);
  const contractTotal = parsedCon3hr + parsedCon2hr;

  const totalOvertime = balTotal + contractTotal;

  const activeDepartment = useMemo(
    () =>
      departments.find((d) => d._id === selectedDeptId) ||
      currentUser?.department ||
      null,
    [departments, selectedDeptId, currentUser]
  );

  // Map logged overtime by shift for the currently active department
  const shiftLogMap = useMemo(() => {
    const map = {};
    logs.forEach((l) => {
      const deptId = l.department?._id || l.department;
      if (!selectedDeptId || deptId === selectedDeptId) {
        map[l.shift] = l;
      }
    });
    return map;
  }, [logs, selectedDeptId]);

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!date) return;
    if (!selectedDeptId) {
      setFeedback({ type: "error", text: "Please select a department." });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/overtime", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          shift: selectedShift,
          departmentId: selectedDeptId,
          threeHourCount: parsed3hr,
          twoHourCount: parsed2hr,
          contractThreeHourCount: parsedCon3hr,
          contractTwoHourCount: parsedCon2hr,
          notes,
        }),
      });

      const json = await res.json();
      if (json.success) {
        const mailInfo = json.emailDispatch || {};
        const mailParts = [];
        if (mailInfo.balEmailSent > 0) mailParts.push(`BAL Mail (Canteen + Transport): ${mailInfo.balEmailSent}`);
        if (mailInfo.contractEmailSent > 0) mailParts.push(`Contract Mail (Canteen): ${mailInfo.contractEmailSent}`);
        if (mailInfo.missingCanteenRecipients) mailParts.push("No Canteen recipient configured in Admin Dispatch");
        if (mailInfo.missingTransportRecipients) mailParts.push("No Transport recipient configured in Admin Dispatch");
        const mailNote = mailParts.length > 0 ? ` • ${mailParts.join(" | ")}` : "";

        setFeedback({
          type: "success",
          text: `Saved ${totalOvertime} workers — BAL: ${balTotal} (${parsed3hr}×3h, ${parsed2hr}×2h) | Contract Labour: ${contractTotal} (${parsedCon3hr}×3h, ${parsedCon2hr}×2h) for ${
            activeDepartment?.name || "Department"
          } (${SHIFTS.find((s) => s.id === selectedShift)?.short || selectedShift})${mailNote}.`,
        });
        fetchData();
      } else {
        setFeedback({ type: "error", text: json.error || "Failed to save overtime log." });
      }
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  };

  if (currentUser && !hasModuleAccess(currentUser, "overtime")) {
    return (
      <div className="max-w-xl mx-auto my-12 p-6 sm:p-8 bg-white border border-slate-200 rounded-2xl shadow-xs text-center space-y-4 font-sans">
        <div className="w-12 h-12 bg-blue-50 text-brand rounded-2xl flex items-center justify-center mx-auto">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-extrabold text-navy">Overtime Register Restricted</h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          Your account does not have permission to access <b>Department Overtime (OT)</b>.
          You are signed in as <b>{currentUser.name} ({currentUser.role?.name})</b>.
        </p>
        <Link href={getRoleHomePath(currentUser)}>
          <Button className="mt-2 bg-brand hover:bg-primary-hover text-white text-xs rounded-xl">
            Go to Your Assigned Workspace &rarr;
          </Button>
        </Link>
      </div>
    );
  }

  const loggedShiftCount = Object.keys(shiftLogMap).length;
  const currentShiftObj = SHIFTS.find((s) => s.id === selectedShift) || SHIFTS[0];

  return (
    <div className="space-y-4 sm:space-y-5 w-full min-w-0 max-w-7xl mx-auto pb-4 font-sans">
      <PageHeader
        icon={Clock}
        eyebrow={
          !currentUser ? (
            <span className="h-5 w-32 rounded-full bg-slate-100 animate-pulse inline-block" />
          ) : (
            <span className="text-[10px] font-bold uppercase tracking-wider text-brand bg-primary-soft px-2 py-0.5 rounded-full border border-primary-border inline-flex items-center gap-1">
              {isSupervisorLocked ? <Lock className="w-2.5 h-2.5" /> : <Building2 className="w-2.5 h-2.5" />}
              <span className="truncate max-w-[180px] sm:max-w-none">
                {activeDepartment?.name || "Plant Overtime Roster"}
              </span>
            </span>
          )
        }
        eyebrowRight={
          currentUser?.name ? (
            <span className="hidden sm:inline-flex text-[10px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
              {currentUser.name}
            </span>
          ) : null
        }
        title="Overtime (OT) Roster"
        subtitle="BAL → Canteen & Transport Mail • Contract Labour → Canteen Mail"
        actions={
          <>
            <div className="flex items-center gap-2 bg-surface-subtle border border-slate-200 rounded-xl px-3 h-10 text-xs flex-1 sm:flex-none">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="date"
                value={date}
                max={todayMax || undefined}
                onChange={(e) => {
                  if (!todayMax || e.target.value <= todayMax) setDate(e.target.value);
                }}
                aria-label="Select Overtime Date"
                className="bg-transparent text-slate-900 font-mono text-xs font-bold focus:outline-none cursor-pointer w-full"
              />
              {todayMax && date !== todayMax && (
                <button
                  type="button"
                  onClick={goToToday}
                  className="text-[10px] font-bold text-brand bg-blue-50 px-2 py-0.5 rounded-md cursor-pointer shrink-0"
                >
                  Today
                </button>
              )}
            </div>

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={fetchData}
              disabled={loading}
              title="Refresh"
              className="h-10 w-10 rounded-xl shrink-0"
            >
              <RotateCcw className={`w-4 h-4 ${loading ? "animate-spin text-brand" : ""}`} />
            </Button>
          </>
        }
      />

      <HistoricalDateBanner
        selectedDate={date}
        todayStr={todayMax}
        onBackToToday={goToToday}
      />

      {/* FEEDBACK TOAST BANNER */}
      {feedback && (
        <div
          className={`px-4 py-3 rounded-2xl border text-xs flex items-center justify-between gap-3 shadow-2xs ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          <div className="flex items-center gap-2 font-semibold min-w-0">
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span className="leading-snug">{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-bold px-2 py-0.5 rounded-lg hover:bg-black/5 shrink-0 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* 4 COMPACT KPI CARDS (2x2 MOBILE / 4-COL DESKTOP) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        <KpiStatCard
          label="BAL Overtime"
          value={summary?.totalBalCount || 0}
          subtitle={`3h: ${summary?.totalThreeHour || 0} • 2h: ${summary?.totalTwoHour || 0}`}
          icon={Utensils}
          tone="brand"
        />

        <KpiStatCard
          label="Contract Labour"
          value={summary?.totalContractCount || 0}
          subtitle={`3h: ${summary?.totalContractThreeHour || 0} • 2h: ${summary?.totalContractTwoHour || 0}`}
          icon={Truck}
          tone="amber"
        />

        <KpiStatCard
          label="Total Pool"
          value={summary?.grandTotal || 0}
          subtitle="BAL + Contract Labour"
          icon={Users}
          tone="emerald"
        />

        {!currentUser ? (
          <Card className="p-3.5 sm:p-4 space-y-2">
            <div className="space-y-2 animate-pulse">
              <div className="h-3 bg-slate-100 rounded w-20" />
              <div className="h-7 bg-slate-100 rounded w-16" />
              <div className="h-2.5 bg-slate-100 rounded w-24" />
            </div>
          </Card>
        ) : (
          <KpiStatCard
            label={isSupervisorLocked ? "Shifts Done" : "Bays Logged"}
            value={
              isSupervisorLocked
                ? `${loggedShiftCount} / 4`
                : `${summary?.departmentsLogged || 0} / ${summary?.totalDepartments || 6}`
            }
            subtitle={isSupervisorLocked ? "Shifts submitted today" : "Departments today"}
            icon={Building2}
            tone="navy"
          />
        )}
      </div>

      {/* COMPACT SEGMENTED SHIFT SWITCHER */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-3 sm:p-4 shadow-2xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Select Factory Shift
          </span>
          <span className="text-[10px] font-mono text-slate-400">
            {currentShiftObj.hours} IST
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {SHIFTS.map((s) => {
            const isSelected = selectedShift === s.id;
            const shiftEntry = shiftLogMap[s.id];
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedShift(s.id)}
                className={`p-2.5 sm:p-3 rounded-xl border text-left transition active:scale-[0.98] cursor-pointer relative ${
                  isSelected
                    ? "bg-navy text-white border-navy shadow-xs"
                    : "bg-slate-50/90 text-slate-800 hover:bg-slate-100 border-slate-200/90"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-extrabold text-xs truncate">{s.short}</span>
                  {shiftEntry && (
                    <span
                      className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-full ${
                        isSelected
                          ? "bg-emerald-400/20 text-emerald-200 border border-emerald-400/30"
                          : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      }`}
                    >
                      ✓ {shiftEntry.totalCount}
                    </span>
                  )}
                </div>
                <div
                  className={`text-[10px] font-mono mt-0.5 truncate ${
                    isSelected ? "text-blue-200" : "text-slate-500"
                  }`}
                >
                  {s.hours}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* MAIN WORKSPACE GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5 items-start">
        {/* OVERTIME HEADCOUNT ENTRY CARD (2 COLS DESKTOP) */}
        <Card className="lg:col-span-2 p-4 sm:p-6 rounded-2xl border-slate-200/90 bg-white shadow-2xs space-y-4 sm:space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-100 pb-3.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-brand bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
                  {shiftLogMap[selectedShift] ? "Update Entry" : "New Entry"}
                </span>
                <span className="text-[11px] font-mono text-slate-400">{date}</span>
              </div>
              <h2 className="text-base sm:text-xl font-extrabold text-navy mt-1">
                {currentShiftObj.name} Headcount
              </h2>
            </div>

            {!currentUser ? (
              <div className="h-8 w-36 rounded-xl bg-slate-100 animate-pulse self-start sm:self-auto" />
            ) : isSupervisorLocked ? (
              <div className="inline-flex items-center gap-2 bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-800 self-start sm:self-auto">
                <Building2 className="w-3.5 h-3.5 text-brand shrink-0" />
                <span className="truncate max-w-[200px]">
                  {activeDepartment?.name || "Assigned Department"}
                </span>
                <Lock className="w-3 h-3 text-slate-400 shrink-0" />
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <select
                  value={selectedDeptId}
                  onChange={(e) => setSelectedDeptId(e.target.value)}
                  aria-label="Select Department"
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 h-9 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand cursor-pointer w-full sm:w-auto"
                >
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <form onSubmit={handleSave} className="space-y-5">
            {/* SECTION 1: BAL (3-HOUR FIRST, 2-HOUR SECOND) -> CANTEEN MAIL */}
            <div className="rounded-2xl border border-blue-200/80 bg-blue-50/30 p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded-xl bg-brand text-white flex items-center justify-center shrink-0">
                    <Users className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs sm:text-sm font-extrabold text-navy tracking-tight">
                        BAL
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-100 text-brand text-[10px] font-bold">
                        <Mail className="w-2.5 h-2.5" />
                        Canteen + Transport Mail
                      </span>
                    </div>
                    <p className="text-[10px] sm:text-[11px] text-slate-500">
                      BAL employees &bull; 3-Hour first, 2-Hour second
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-extrabold text-brand bg-white border border-blue-200 px-2.5 py-1 rounded-xl tabular-nums">
                  {balTotal} Workers
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <HeadcountStepperCard
                  label="3-Hour Overtime"
                  badgeText="+3 Hrs"
                  description="BAL staff working 3 additional hours"
                  value={threeHourCount}
                  onChange={setThreeHourCount}
                  accentTone="blue"
                />
                <HeadcountStepperCard
                  label="2-Hour Overtime"
                  badgeText="+2 Hrs"
                  description="BAL staff working 2 additional hours"
                  value={twoHourCount}
                  onChange={setTwoHourCount}
                  accentTone="indigo"
                />
              </div>
            </div>

            {/* SECTION 2: CONTRACT LABOUR (3-HOUR FIRST, 2-HOUR SECOND) -> TRANSPORT MAIL */}
            <div className="rounded-2xl border border-teal-200/80 bg-teal-50/35 p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                    <HardHat className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs sm:text-sm font-extrabold text-navy tracking-tight">
                        Contract Labour
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] font-bold">
                        <Mail className="w-2.5 h-2.5" />
                        Canteen Mail Only
                      </span>
                    </div>
                    <p className="text-[10px] sm:text-[11px] text-slate-500">
                      Contract workforce &bull; 3-Hour first, 2-Hour second
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-extrabold text-teal-800 bg-white border border-teal-200 px-2.5 py-1 rounded-xl tabular-nums">
                  {contractTotal} Workers
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <HeadcountStepperCard
                  label="3-Hour Contract OT"
                  badgeText="+3 Hrs"
                  description="Contract labour working 3 additional hours"
                  value={contractThreeHourCount}
                  onChange={setContractThreeHourCount}
                  accentTone="teal"
                />
                <HeadcountStepperCard
                  label="2-Hour Contract OT"
                  badgeText="+2 Hrs"
                  description="Contract labour working 2 additional hours"
                  value={contractTwoHourCount}
                  onChange={setContractTwoHourCount}
                  accentTone="emerald"
                />
              </div>
            </div>

            {/* CLEAN ALIGNED TOTAL & AUTO-MAIL ROUTING SUMMARY BAR */}
            <div className="rounded-2xl bg-navy text-white p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-blue-200">
                    Combined Shift Overtime Headcount
                  </div>
                  <div className="text-2xl font-extrabold font-mono tabular-nums mt-0.5">
                    {totalOvertime} Workers
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-left leading-tight">
                    <div className="text-[11px] font-extrabold text-blue-200 font-mono tabular-nums">
                      BAL: {balTotal} ({parsed3hr}×3h + {parsed2hr}×2h)
                    </div>
                    <div className="text-[10px] text-slate-300 mt-0.5">Auto-mails Canteen + Transport</div>
                  </div>
                  <div className="bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-left leading-tight">
                    <div className="text-[11px] font-extrabold text-teal-200 font-mono tabular-nums">
                      Contract: {contractTotal} ({parsedCon3hr}×3h + {parsedCon2hr}×2h)
                    </div>
                    <div className="text-[10px] text-slate-300 mt-0.5">Auto-mails Canteen only</div>
                  </div>
                </div>
              </div>
            </div>

            {/* NOTES INPUT */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">
                Operational Notes / Reason <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <Input
                type="text"
                placeholder="e.g. Assembly backlog clearance or export dispatch batch"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="bg-slate-50/70 focus:bg-white h-11 rounded-xl border-slate-200 text-xs"
              />
            </div>

            {/* FULL-WIDTH TACTILE SUBMIT CTA */}
            <Button
              type="submit"
              disabled={saving}
              className="w-full h-12 rounded-2xl bg-brand hover:bg-primary-hover text-white font-bold text-sm shadow-sm active:scale-[0.99] transition cursor-pointer"
            >
              {saving ? <Spinner className="mr-2" /> : <Save className="w-4 h-4 mr-2" />}
              <span>Commit Overtime Headcount ({totalOvertime} Workers)</span>
            </Button>
          </form>
        </Card>

        {/* RIGHT RAIL: LIVE DEPARTMENT SUBMISSIONS + POLICY SLA */}
        <div className="space-y-3.5">
          <Card className="p-4 sm:p-5 rounded-2xl bg-white border-slate-200/90 shadow-2xs space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-navy flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-brand shrink-0" />
                  <span className="truncate">Today&apos;s OT Submissions</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Tap any entry to edit ({date})
                </p>
              </div>
              <span className="text-[10px] font-mono font-bold text-brand bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full shrink-0">
                {logs.length} Logged
              </span>
            </div>

            {logs.length === 0 ? (
              <div className="py-8 text-center space-y-1.5">
                <Clock className="w-7 h-7 text-slate-300 mx-auto" />
                <p className="text-xs font-semibold text-slate-600">No entries yet for {date}</p>
                <p className="text-[11px] text-slate-400">
                  Submit counts on the left to notify the canteen.
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-0.5">
                {logs.map((l) => {
                  const deptId = l.department?._id || l.department;
                  const isCurrent = l.shift === selectedShift && deptId === selectedDeptId;
                  return (
                    <button
                      key={l._id}
                      type="button"
                      onClick={() => {
                        if (!isSupervisorLocked && deptId) setSelectedDeptId(deptId);
                        if (l.shift) setSelectedShift(l.shift);
                      }}
                      className={`w-full text-left p-3 rounded-xl border transition text-xs space-y-1.5 cursor-pointer ${
                        isCurrent
                          ? "bg-blue-50/70 border-brand/40 ring-1 ring-brand/20"
                          : "bg-slate-50/80 border-slate-200/70 hover:bg-slate-100/80"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 truncate">
                          {l.departmentName || "Department"}
                        </span>
                        <span className="font-mono font-bold text-brand bg-white border border-blue-200 px-1.5 py-0.5 rounded text-[10px] shrink-0">
                          {l.shift}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono tabular-nums">
                        <div className="bg-blue-50/70 border border-blue-100 rounded-lg px-2 py-1 text-slate-700">
                          <span className="font-bold text-brand">BAL:</span>{" "}
                          3h: <b className="text-slate-900">{l.threeHourCount || 0}</b> &bull; 2h:{" "}
                          <b className="text-slate-900">{l.twoHourCount || 0}</b>
                        </div>
                        <div className="bg-teal-50/70 border border-teal-100 rounded-lg px-2 py-1 text-slate-700">
                          <span className="font-bold text-teal-700">Contract:</span>{" "}
                          3h: <b className="text-slate-900">{l.contractThreeHourCount || 0}</b> &bull; 2h:{" "}
                          <b className="text-slate-900">{l.contractTwoHourCount || 0}</b>
                        </div>
                      </div>

                      <div className="flex items-center justify-end text-[11px]">
                        <span className="font-bold text-emerald-700 font-mono tabular-nums inline-flex items-center gap-0.5">
                          Total: {l.totalCount || 0} Workers
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                        </span>
                      </div>

                      {l.notes && (
                        <p className="text-[10px] text-slate-500 truncate italic">
                          &ldquo;{l.notes}&rdquo;
                        </p>
                      )}

                      <div className="text-[10px] text-slate-400 flex items-center justify-between pt-1 border-t border-slate-200/60">
                        <span className="truncate">{l.loggedBy || "Supervisor"}</span>
                        <span className="font-mono shrink-0">
                          {new Date(l.updatedAt).toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          {/* SLA POLICY STRIP */}
          <div className="rounded-2xl p-4 bg-slate-900 text-white text-xs space-y-1.5 shadow-2xs">
            <div className="flex items-center gap-1.5 font-bold text-amber-300">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Canteen &amp; Transport Cutoff &bull; Bajaj Plant II</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Submit General &amp; First Shift OT headcounts before <strong className="text-white">15:30 IST</strong>. BAL counts email Canteen + Transport and Contract Labour counts email Canteen only.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
