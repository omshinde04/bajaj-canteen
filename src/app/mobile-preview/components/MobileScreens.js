"use client";

import React, { useState, useMemo, useRef } from "react";
import {
  Toggle,
  Sheet,
  Actions,
  ActionsGroup,
  ActionsLabel,
  ActionsButton,
  Toast,
} from "konsta/react";
import {
  ClipboardCheck,
  UtensilsCrossed,
  Coffee,
  Clock,
  ShieldCheck,
  Camera,
  AlertTriangle,
  CheckCircle2,
  Mail,
  MessageCircle,
  Send,
  WifiOff,
  Fingerprint,
  LogOut,
  FileSpreadsheet,
  FileText,
  UserCheck,
  ChevronRight,
  ChevronLeft,
  ArrowLeft,
  Plus,
  Minus,
  Bell,
  Search,
  Check,
  SlidersHorizontal,
  Smartphone,
} from "lucide-react";
import {
  PREVIEW_ROLES,
  INITIAL_CHECKSHEETS,
  INITIAL_COUNTERS,
  INITIAL_TEA_KETTLE_LOGS,
  INITIAL_RECIPIENTS,
} from "../mockData";

function AppAvatar({ name, role }) {
  const initials = (name || "B")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="w-9 h-9 rounded-full bg-[#0A2540] text-white text-xs font-bold flex items-center justify-center shrink-0 tracking-tight shadow-xs">
      {initials}
    </div>
  );
}

function StatusPill({ status }) {
  if (status === "DEFECT") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200/80">
        <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
        Defect
      </span>
    );
  }
  if (status === "APPROVED") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
        Verified
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/80">
      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
      Pending
    </span>
  );
}

function TouchStepper({ value, step = 1, min = 0, max = 9999, onChange }) {
  return (
    <div className="inline-flex items-center rounded-xl bg-slate-100 border border-slate-200/80 p-0.5 shrink-0">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, Number((value - step).toFixed(1))))}
        className="w-8 h-8 rounded-lg bg-white text-slate-700 active:bg-slate-200 flex items-center justify-center shadow-2xs transition cursor-pointer"
        aria-label="Decrease"
      >
        <Minus className="w-3.5 h-3.5" />
      </button>
      <span className="min-w-[44px] px-1.5 text-center text-sm font-bold text-slate-900 tabular-nums">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, Number((value + step).toFixed(1))))}
        className="w-8 h-8 rounded-lg bg-[#0052CC] text-white active:bg-[#0041A3] flex items-center justify-center shadow-2xs transition cursor-pointer"
        aria-label="Increase"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export default function MobileScreens({
  platform,
  onChangePlatform,
  roleCode,
  onChangeRole,
  isOffline,
  onOpenInstallGuide,
}) {
  const activeRole =
    PREVIEW_ROLES.find((r) => r.code === roleCode) || PREVIEW_ROLES[0];

  const [isLocked, setIsLocked] = useState(false);
  const [activeTab, setActiveTab] = useState("home");

  // Operator 2: Checksheets + Push Detail Screen
  const [checksheets, setChecksheets] = useState(INITIAL_CHECKSHEETS);
  const [csFilter, setCsFilter] = useState("ALL");
  const [csQuery, setCsQuery] = useState("");
  const [editingSheet, setEditingSheet] = useState(null);
  const [attachedPhotoPreview, setAttachedPhotoPreview] = useState(null);
  const fileInputRef = useRef(null);

  // Operator 1: Counters
  const [shiftTab, setShiftTab] = useState("SHIFT_1");
  const [counters, setCounters] = useState(INITIAL_COUNTERS);
  const [confirmCountersOpen, setConfirmCountersOpen] = useState(false);

  // Operator 3: Tea Kettles
  const [teaLogs, setTeaLogs] = useState(INITIAL_TEA_KETTLE_LOGS);
  const [selectedShop, setSelectedShop] = useState("Engine Assembly Bay 1");
  const [newKettleDispatched, setNewKettleDispatched] = useState(25);
  const [newKettleReturned, setNewKettleReturned] = useState(1);

  // OT Supervisor
  const [otShift, setOtShift] = useState("SHIFT_1");
  const [twoHourOt, setTwoHourOt] = useState(14);
  const [threeHourOt, setThreeHourOt] = useState(6);

  // Admin
  const [recipients, setRecipients] = useState(INITIAL_RECIPIENTS);
  const [selectedDefect, setSelectedDefect] = useState(null);
  const [dispatchActionsOpen, setDispatchActionsOpen] = useState(false);

  // Native Feedback Toast
  const [toastMsg, setToastMsg] = useState("");
  const triggerToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 2400);
  };

  // Computed metrics
  const defectSheets = useMemo(
    () => checksheets.filter((c) => c.status === "DEFECT"),
    [checksheets]
  );
  const completedCount = useMemo(
    () => checksheets.filter((c) => c.status !== "PENDING").length,
    [checksheets]
  );
  const compliancePct = Math.round((completedCount / checksheets.length) * 100);

  const totalPrepared = counters.reduce((acc, c) => acc + c.prepared, 0);
  const totalConsumed = counters.reduce((acc, c) => acc + c.consumed, 0);

  const totalDispatchedL = teaLogs.reduce((acc, t) => acc + t.dispatched, 0);
  const totalReturnedL = teaLogs.reduce((acc, t) => acc + t.returned, 0);
  const wastagePct =
    totalDispatchedL > 0
      ? ((totalReturnedL / totalDispatchedL) * 100).toFixed(1)
      : "0.0";

  const switchRole = (newCode) => {
    onChangeRole(newCode);
    setActiveTab("home");
    setEditingSheet(null);
  };

  // Real device camera / file handler
  const handlePhotoSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setAttachedPhotoPreview(url);
      triggerToast(`Photo captured: ${file.name}`);
    }
  };

  // Biometric Shift Lock Screen
  if (isLocked) {
    return (
      <div className="flex flex-col h-full bg-[#0A2540] text-white justify-between px-5 py-8 select-none overflow-y-auto no-scrollbar">
        <div className="text-center space-y-2 pt-2">
          <div className="w-14 h-14 rounded-2xl bg-white text-[#0A2540] mx-auto flex items-center justify-center text-2xl font-black shadow-md">
            B
          </div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-blue-200 font-semibold pt-2">
            Bajaj Auto Plant II • Canteen
          </div>
          <h2 className="text-xl font-bold tracking-tight">Shift Terminal Sign-In</h2>
          <p className="text-xs text-blue-100/75">
            Tap your role or verify with{" "}
            {platform === "ios" ? "Face ID" : "Fingerprint"}
          </p>
        </div>

        <div className="space-y-2 my-6">
          {PREVIEW_ROLES.map((r) => (
            <button
              key={r.code}
              type="button"
              onClick={() => {
                switchRole(r.code);
                setIsLocked(false);
                triggerToast(`Signed in as ${r.name}`);
              }}
              className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-white/10 active:bg-white/20 border border-white/15 transition text-left cursor-pointer"
            >
              <div className="min-w-0 pr-2">
                <div className="text-sm font-semibold text-white truncate">
                  {r.name}
                </div>
                <div className="text-[11px] text-blue-100/75 truncate">
                  {r.subtitle}
                </div>
              </div>
              <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-white/15 text-white shrink-0">
                {r.badge}
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setIsLocked(false);
            triggerToast(
              platform === "ios"
                ? "Face ID Verified"
                : "Fingerprint Verified"
            );
          }}
          className="w-full min-h-[48px] rounded-2xl bg-white text-[#0A2540] active:scale-[0.98] transition flex items-center justify-center gap-2 font-bold text-sm shadow-lg cursor-pointer"
        >
          <Fingerprint className="w-5 h-5 text-[#0052CC]" />
          <span>
            Continue with {platform === "ios" ? "Face ID" : "Fingerprint"}
          </span>
        </button>
      </div>
    );
  }

  // Open checksheet in push detail view
  const openChecksheet = (cs) => {
    setEditingSheet(JSON.parse(JSON.stringify(cs)));
    setAttachedPhotoPreview(cs.status !== "PENDING" ? "DEMO" : null);
  };

  const toggleFieldOk = (fieldId) => {
    setEditingSheet((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        fields: prev.fields.map((f) =>
          f.id === fieldId ? { ...f, ok: !f.ok } : f
        ),
      };
    });
  };

  const updateFieldRemark = (fieldId, remark) => {
    setEditingSheet((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        fields: prev.fields.map((f) =>
          f.id === fieldId ? { ...f, remark } : f
        ),
      };
    });
  };

  const saveEditedChecksheet = () => {
    if (!editingSheet) return;
    const hasDefect = editingSheet.fields.some((f) => !f.ok);
    const finalStatus = hasDefect ? "DEFECT" : "APPROVED";
    setChecksheets((prev) =>
      prev.map((cs) =>
        cs.id === editingSheet.id ? { ...editingSheet, status: finalStatus } : cs
      )
    );
    const code = editingSheet.code;
    setEditingSheet(null);
    triggerToast(
      hasDefect ? `${code} saved with Defect Flag` : `${code} verified & saved`
    );
  };

  // Filtered checksheets
  const filteredSheets = checksheets.filter((cs) => {
    const matchesFilter =
      csFilter === "ALL" ||
      (csFilter === "DEFECT" && cs.status === "DEFECT") ||
      (csFilter === "PENDING" && cs.status === "PENDING") ||
      (csFilter === "0-25" && cs.group === "0-25");
    const matchesSearch =
      !csQuery.trim() ||
      cs.title.toLowerCase().includes(csQuery.toLowerCase()) ||
      cs.code.toLowerCase().includes(csQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  // Dynamic Bottom Navigation Tabs
  const getTabsForRole = () => {
    if (roleCode === "ADMIN") {
      return [
        { id: "home", label: "Overview", icon: ShieldCheck },
        { id: "defects", label: "Defects", icon: AlertTriangle, badge: defectSheets.length },
        { id: "dispatch", label: "Dispatch", icon: Send },
        { id: "profile", label: "Menu", icon: SlidersHorizontal },
      ];
    }
    if (roleCode === "OPERATOR_1") {
      return [
        { id: "home", label: "Counters", icon: UtensilsCrossed },
        { id: "profile", label: "Menu", icon: SlidersHorizontal },
      ];
    }
    if (roleCode === "OPERATOR_3") {
      return [
        { id: "home", label: "Tea Kettles", icon: Coffee },
        { id: "profile", label: "Menu", icon: SlidersHorizontal },
      ];
    }
    if (roleCode === "OT_SUPERVISOR") {
      return [
        { id: "home", label: "Overtime", icon: Clock },
        { id: "profile", label: "Menu", icon: SlidersHorizontal },
      ];
    }
    return [
      { id: "home", label: "Checksheets", icon: ClipboardCheck },
      { id: "defects", label: "Defects", icon: AlertTriangle, badge: defectSheets.length },
      { id: "profile", label: "Menu", icon: SlidersHorizontal },
    ];
  };

  const roleTabs = getTabsForRole();

  // ================= SUB-SCREEN: PUSH DETAIL VIEW FOR CHECKSHEET =================
  if (editingSheet) {
    const hasDefect = editingSheet.fields.some((f) => !f.ok);
    return (
      <div className="flex flex-col h-full bg-[#F4F5F7] text-slate-900 select-none">
        {/* Native Push Header */}
        <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-3 h-12 flex items-center justify-between shrink-0 pt-[env(safe-area-inset-top)]">
          <button
            type="button"
            onClick={() => setEditingSheet(null)}
            className="inline-flex items-center gap-0.5 text-[#0052CC] font-semibold text-sm py-1.5 pr-2 cursor-pointer"
          >
            {platform === "ios" ? (
              <>
                <ChevronLeft className="w-5 h-5 -ml-1" />
                <span>Back</span>
              </>
            ) : (
              <>
                <ArrowLeft className="w-5 h-5 mr-1.5" />
                <span className="text-slate-900">{editingSheet.code}</span>
              </>
            )}
          </button>
          <span className="text-xs font-bold text-slate-800 tracking-tight">
            {platform === "ios" ? editingSheet.code : "Inspection Form"}
          </span>
          <StatusPill status={hasDefect ? "DEFECT" : "APPROVED"} />
        </header>

        {/* Scrollable Inspection Form */}
        <div className="flex-1 overflow-y-auto no-scrollbar px-4 py-4 space-y-4 pb-24">
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Group {editingSheet.group} • {editingSheet.shift}
            </div>
            <h2 className="text-lg font-bold text-slate-900 leading-snug mt-0.5">
              {editingSheet.title}
            </h2>
          </div>

          {/* Checklist Parameters Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden shadow-2xs">
            {editingSheet.fields.map((f) => (
              <div key={f.id} className="p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 leading-snug">
                      {f.label}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                      {f.type === "number" ? (
                        <span
                          className={`font-mono font-semibold ${
                            f.ok ? "text-emerald-700" : "text-red-600"
                          }`}
                        >
                          Reading: {f.value} {f.unit}
                        </span>
                      ) : (
                        <span>{f.ok ? "Parameter Verified" : "Non-Compliant"}</span>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 flex items-center gap-2">
                    <Toggle
                      checked={f.ok}
                      onChange={() => toggleFieldOk(f.id)}
                    />
                  </div>
                </div>

                {!f.ok && (
                  <div className="bg-red-50/90 border border-red-200 rounded-xl p-2.5">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-red-700 mb-1">
                      Corrective Action / Defect Remark
                    </label>
                    <input
                      type="text"
                      value={f.remark}
                      onChange={(e) => updateFieldRemark(f.id, e.target.value)}
                      placeholder="Describe issue observed on floor..."
                      className="w-full text-[15px] sm:text-xs bg-white border border-red-200 rounded-lg px-2.5 py-2 text-slate-900 focus:outline-none focus:border-red-400"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Real Native Camera Proof */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  Floor Evidence Photo
                </div>
                <div className="text-xs text-slate-500">
                  {editingSheet.mandatoryPhotoCount > 0
                    ? `Mandatory (${editingSheet.mandatoryPhotoCount} required)`
                    : "Optional visual attachment"}
                </div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0052CC] text-white text-xs font-semibold active:scale-95 transition cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>{attachedPhotoPreview ? "Retake" : "Capture"}</span>
              </button>
            </div>

            {attachedPhotoPreview && (
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                {attachedPhotoPreview === "DEMO" ? (
                  <div className="w-12 h-12 rounded-lg bg-[#0A2540] text-white flex items-center justify-center shrink-0">
                    <Camera className="w-5 h-5 text-blue-200" />
                  </div>
                ) : (
                  <img
                    src={attachedPhotoPreview}
                    alt="Captured floor proof"
                    className="w-12 h-12 rounded-lg object-cover shrink-0 border border-slate-200"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-800 truncate">
                    Evidence Photo Verified
                  </div>
                  <div className="text-[11px] text-emerald-700 font-medium">
                    Timestamped • Bajaj Auto Plant II
                  </div>
                </div>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              </div>
            )}
          </div>
        </div>

        {/* Sticky Native Bottom Submit Bar */}
        <div className="bg-white/95 backdrop-blur-xl border-t border-slate-200/80 px-4 py-3 shrink-0 pb-[max(12px,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={saveEditedChecksheet}
            className={`w-full min-h-[46px] rounded-xl font-bold text-sm text-white shadow-xs active:scale-[0.98] transition cursor-pointer ${
              hasDefect ? "bg-red-600" : "bg-[#0052CC]"
            }`}
          >
            {hasDefect ? "Submit & Flag Defect" : "Sign Off & Submit Checksheet"}
          </button>
        </div>
      </div>
    );
  }

  // ================= MAIN APP SHELL =================
  return (
    <div className="flex flex-col h-full bg-[#F4F5F7] text-slate-900 relative overflow-hidden select-none">
      {/* Native App Top Bar */}
      <header className="bg-white/90 backdrop-blur-xl border-b border-slate-200/70 px-4 py-2.5 flex items-center justify-between shrink-0 pt-[max(10px,env(safe-area-inset-top))]">
        <div className="flex items-center gap-2.5 min-w-0">
          <AppAvatar name={activeRole.personName} role={activeRole} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold text-slate-900 truncate">
                {activeRole.name}
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              Shift 1 • Bajaj Auto Plant II
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {roleCode === "ADMIN" && (
            <button
              type="button"
              onClick={() => setActiveTab("defects")}
              className="w-9 h-9 rounded-full bg-slate-100 active:bg-slate-200 flex items-center justify-center relative cursor-pointer"
              aria-label="Alerts"
            >
              <Bell className="w-4 h-4 text-slate-700" />
              {defectSheets.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-600" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className="px-2.5 py-1.5 rounded-full bg-slate-100 active:bg-slate-200 text-[11px] font-semibold text-slate-700 cursor-pointer"
          >
            Switch
          </button>
        </div>
      </header>

      {/* Offline Banner */}
      {isOffline && (
        <div className="bg-amber-500 text-slate-950 px-4 py-1.5 text-[11px] font-semibold flex items-center justify-between shrink-0">
          <span className="flex items-center gap-1.5">
            <WifiOff className="w-3.5 h-3.5" />
            Offline Queue Active — Auto-syncs on Wi-Fi
          </span>
        </div>
      )}

      {/* Main Scrollable Viewport */}
      <div className="flex-1 overflow-y-auto no-scrollbar pb-24">
        {/* ================= MENU / TERMINAL SETTINGS TAB ================= */}
        {activeTab === "profile" && (
          <div className="px-4 py-4 space-y-5">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                Terminal &amp; Roles
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Preview every plant terminal &amp; OS look
              </p>
            </div>

            {/* OS Theme Switcher inside Phone too (great on real phones!) */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-3 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#0A2540] text-white flex items-center justify-center">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    App UI Style
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {platform === "ios" ? "Apple iOS" : "Android Material"}
                  </div>
                </div>
              </div>
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200/70">
                <button
                  type="button"
                  onClick={() => onChangePlatform("ios")}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                    platform === "ios"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-500"
                  }`}
                >
                  iOS
                </button>
                <button
                  type="button"
                  onClick={() => onChangePlatform("material")}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                    platform === "material"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-500"
                  }`}
                >
                  Android
                </button>
              </div>
            </div>

            {/* Role Grouped List */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-1">
                Switch Logged-In Role
              </div>
              <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
                {PREVIEW_ROLES.map((r) => {
                  const selected = r.code === roleCode;
                  return (
                    <button
                      key={r.code}
                      type="button"
                      onClick={() => switchRole(r.code)}
                      className="w-full px-3.5 py-3 flex items-center justify-between active:bg-slate-50 text-left transition cursor-pointer"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="text-sm font-semibold text-slate-900">
                          {r.name}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {r.subtitle}
                        </div>
                      </div>
                      {selected ? (
                        <span className="w-6 h-6 rounded-full bg-[#0052CC] text-white flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={onOpenInstallGuide}
                className="w-full min-h-[46px] rounded-xl bg-white border border-slate-200 text-slate-800 font-semibold text-sm active:bg-slate-50 transition cursor-pointer"
              >
                Home Screen Install Guide
              </button>
              <button
                type="button"
                onClick={() => setIsLocked(true)}
                className="w-full min-h-[46px] rounded-xl bg-red-600 text-white font-semibold text-sm active:bg-red-700 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Lock Terminal</span>
              </button>
            </div>
          </div>
        )}

        {/* ================= OPERATOR 2: 54 CHECKSHEETS ================= */}
        {activeTab !== "profile" && roleCode === "OPERATOR_2" && (
          <div className="px-4 py-4 space-y-4">
            {activeTab === "home" && (
              <>
                <div className="flex items-end justify-between">
                  <div>
                    <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                      Checksheets
                    </h1>
                    <p className="text-xs text-slate-500">
                      54 Catalog • Shift 1 Schedule
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-extrabold text-[#0052CC] tabular-nums">
                      {compliancePct}%
                    </div>
                    <div className="text-[10px] font-medium text-slate-500">
                      Completed
                    </div>
                  </div>
                </div>

                {/* Native App Search Bar */}
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={csQuery}
                    onChange={(e) => setCsQuery(e.target.value)}
                    placeholder="Search checksheet or code..."
                    className="w-full bg-white border border-slate-200/80 rounded-xl py-2.5 pl-9 pr-3 text-[15px] sm:text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#0052CC]"
                  />
                </div>

                {/* Horizontal Scrollable Filter Pills */}
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                  {[
                    { id: "ALL", label: "All Sheets" },
                    { id: "0-25", label: "Group 0–25" },
                    { id: "DEFECT", label: `Defects (${defectSheets.length})` },
                    { id: "PENDING", label: "Pending" },
                  ].map((pill) => {
                    const active = csFilter === pill.id;
                    return (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => setCsFilter(pill.id)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer shrink-0 ${
                          active
                            ? "bg-[#0A2540] text-white"
                            : "bg-white text-slate-600 border border-slate-200/80"
                        }`}
                      >
                        {pill.label}
                      </button>
                    );
                  })}
                </div>

                {/* Grouped Mobile List Cards */}
                <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden shadow-2xs">
                  {filteredSheets.map((cs) => (
                    <button
                      key={cs.id}
                      type="button"
                      onClick={() => openChecksheet(cs)}
                      className="w-full p-3.5 flex items-center justify-between gap-3 active:bg-slate-50 text-left transition cursor-pointer"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono font-bold text-slate-500">
                            {cs.code}
                          </span>
                          <StatusPill status={cs.status} />
                        </div>
                        <div className="text-sm font-semibold text-slate-900 leading-snug">
                          {cs.title}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-2">
                          <span>Group {cs.group}</span>
                          {cs.mandatoryPhotoCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-slate-600">
                              • <Camera className="w-3 h-3" /> {cs.mandatoryPhotoCount} Photo
                            </span>
                          )}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </>
            )}

            {activeTab === "defects" && (
              <div className="space-y-4">
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                    Defects Flagged
                  </h1>
                  <p className="text-xs text-slate-500">
                    Tap any sheet to update or attach evidence
                  </p>
                </div>

                <div className="space-y-2.5">
                  {defectSheets.map((cs) => {
                    const badField = cs.fields.find((f) => !f.ok);
                    return (
                      <button
                        key={cs.id}
                        type="button"
                        onClick={() => openChecksheet(cs)}
                        className="w-full bg-white rounded-2xl border border-red-200/80 p-4 text-left space-y-2 active:bg-red-50/40 transition cursor-pointer shadow-2xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-mono font-bold text-red-700">
                            {cs.code}
                          </span>
                          <StatusPill status="DEFECT" />
                        </div>
                        <div className="text-sm font-bold text-slate-900">
                          {cs.title}
                        </div>
                        {badField && (
                          <div className="text-xs text-red-700 bg-red-50 rounded-xl px-3 py-2">
                            <strong>{badField.label}:</strong>{" "}
                            {badField.remark || "Corrective action required"}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= OPERATOR 1: MEAL COUNTERS ================= */}
        {activeTab !== "profile" && roleCode === "OPERATOR_1" && (
          <div className="px-4 py-4 space-y-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                Meal Counters
              </h1>
              <p className="text-xs text-slate-500">
                Live plate consumption &amp; biscuit stock
              </p>
            </div>

            {/* Shift Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {[
                { id: "SHIFT_1", label: "Shift 1" },
                { id: "GENERAL", label: "General" },
                { id: "SHIFT_2", label: "Shift 2" },
                { id: "SHIFT_3", label: "Shift 3" },
                { id: "VIP", label: "VIP" },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setShiftTab(s.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                    shiftTab === s.id
                      ? "bg-[#0A2540] text-white"
                      : "bg-white text-slate-600 border border-slate-200/80"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* Summary KPI Row */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">
                  Prepared
                </div>
                <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {totalPrepared}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-emerald-200 p-3.5">
                <div className="text-[11px] font-semibold text-emerald-700">
                  Served
                </div>
                <div className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-0.5">
                  {totalConsumed}
                </div>
              </div>
            </div>

            {/* Counters List */}
            <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
              {counters.map((c) => (
                <div
                  key={c.id}
                  className="p-3.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 pr-1">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {c.name}
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      Prep {c.prepared} • Left {Math.max(0, c.prepared - c.consumed)}
                    </div>
                  </div>
                  <TouchStepper
                    value={c.consumed}
                    step={5}
                    max={c.prepared}
                    onChange={(val) =>
                      setCounters((prev) =>
                        prev.map((item) =>
                          item.id === c.id ? { ...item, consumed: val } : item
                        )
                      )
                    }
                  />
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setConfirmCountersOpen(true)}
              className="w-full min-h-[48px] rounded-xl bg-[#0052CC] text-white font-bold text-sm active:scale-[0.98] transition shadow-xs cursor-pointer"
            >
              Submit {shiftTab.replace("_", " ")} Counter Log
            </button>
          </div>
        )}

        {/* ================= OPERATOR 3: TEA KETTLE LOGISTICS ================= */}
        {activeTab !== "profile" && roleCode === "OPERATOR_3" && (
          <div className="px-4 py-4 space-y-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                Tea Logistics
              </h1>
              <p className="text-xs text-slate-500">
                Kettle liters dispatched &amp; floor return SLA (&lt; 5%)
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-3">
                <div className="text-[10px] font-semibold text-slate-500 uppercase">
                  Sent
                </div>
                <div className="text-lg font-extrabold text-[#0A2540] tabular-nums mt-0.5">
                  {totalDispatchedL}L
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200/80 p-3">
                <div className="text-[10px] font-semibold text-slate-500 uppercase">
                  Returned
                </div>
                <div className="text-lg font-extrabold text-amber-600 tabular-nums mt-0.5">
                  {totalReturnedL.toFixed(1)}L
                </div>
              </div>
              <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-3">
                <div className="text-[10px] font-semibold text-emerald-700 uppercase">
                  Wastage
                </div>
                <div className="text-lg font-extrabold text-emerald-700 tabular-nums mt-0.5">
                  {wastagePct}%
                </div>
              </div>
            </div>

            {/* Entry Card */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3.5">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Target Shop Floor
                </label>
                <select
                  value={selectedShop}
                  onChange={(e) => setSelectedShop(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#0052CC]"
                >
                  <option>Engine Assembly Bay 1</option>
                  <option>Vehicle Assembly Line</option>
                  <option>Paint Shop &amp; Press</option>
                  <option>Machine Shop Block C</option>
                </select>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-sm font-semibold text-slate-900">
                  Dispatched (Liters)
                </span>
                <TouchStepper
                  value={newKettleDispatched}
                  step={1}
                  min={1}
                  onChange={setNewKettleDispatched}
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900">
                  Returned (Liters)
                </span>
                <TouchStepper
                  value={newKettleReturned}
                  step={0.5}
                  min={0}
                  onChange={setNewKettleReturned}
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setTeaLogs((prev) => [
                    {
                      id: `t-${Date.now()}`,
                      shop: selectedShop,
                      dispatched: newKettleDispatched,
                      returned: newKettleReturned,
                      time: "Just now",
                    },
                    ...prev,
                  ]);
                  triggerToast(`Logged ${newKettleDispatched}L to ${selectedShop}`);
                }}
                className="w-full min-h-[46px] rounded-xl bg-[#0052CC] text-white font-bold text-sm active:scale-[0.98] transition cursor-pointer"
              >
                Log Kettle Dispatch
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-1">
                Recent Kettle Trips
              </div>
              <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100">
                {teaLogs.map((t) => (
                  <div
                    key={t.id}
                    className="px-3.5 py-3 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        {t.shop}
                      </div>
                      <div className="text-xs text-slate-500">{t.time}</div>
                    </div>
                    <div className="text-xs font-bold text-slate-800 tabular-nums">
                      {t.dispatched}L / {t.returned}L ret
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= OT SUPERVISOR: OVERTIME ================= */}
        {activeTab !== "profile" && roleCode === "OT_SUPERVISOR" && (
          <div className="px-4 py-4 space-y-4">
            <div className="bg-[#0A2540] text-white rounded-2xl p-4 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-widest text-blue-200">
                Department Locked Terminal
              </div>
              <div className="text-lg font-extrabold">Engine Assembly Shop</div>
              <div className="text-xs text-blue-100">
                Allocated Meals:{" "}
                <strong className="text-white tabular-nums">
                  {twoHourOt + threeHourOt} Workers
                </strong>
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {["SHIFT_1", "SHIFT_2", "SHIFT_3"].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setOtShift(s)}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold shrink-0 cursor-pointer ${
                    otShift === s
                      ? "bg-[#0052CC] text-white"
                      : "bg-white text-slate-600 border border-slate-200/80"
                  }`}
                >
                  {s.replace("_", " ")}
                </button>
              ))}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100">
              <div className="p-4 flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    2-Hour OT Staff
                  </div>
                  <div className="text-xs text-slate-500">
                    Tea &amp; Snack allocation
                  </div>
                </div>
                <TouchStepper
                  value={twoHourOt}
                  step={1}
                  onChange={setTwoHourOt}
                />
              </div>
              <div className="p-4 flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    3-Hour OT Staff
                  </div>
                  <div className="text-xs text-slate-500">
                    Full hot dinner plate
                  </div>
                </div>
                <TouchStepper
                  value={threeHourOt}
                  step={1}
                  onChange={setThreeHourOt}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                triggerToast(
                  `Submitted ${twoHourOt + threeHourOt} OT meals (${otShift.replace("_", " ")})`
                )
              }
              className="w-full min-h-[48px] rounded-xl bg-[#0052CC] text-white font-bold text-sm active:scale-[0.98] transition cursor-pointer"
            >
              Submit Department OT Roster
            </button>
          </div>
        )}

        {/* ================= ADMIN MOBILE CONSOLE ================= */}
        {activeTab !== "profile" && roleCode === "ADMIN" && (
          <div className="px-4 py-4 space-y-4">
            {activeTab === "home" && (
              <>
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                    Plant Overview
                  </h1>
                  <p className="text-xs text-slate-500">
                    Real-time HACCP &amp; Canteen Operations
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5">
                    <div className="text-[11px] font-semibold text-slate-500">
                      Checksheets
                    </div>
                    <div className="text-2xl font-extrabold text-[#0A2540] tabular-nums mt-0.5">
                      48/54
                    </div>
                    <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                      88.9% Executed
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("defects")}
                    className="bg-red-50/90 rounded-2xl border border-red-200 p-3.5 text-left active:bg-red-100 transition cursor-pointer"
                  >
                    <div className="text-[11px] font-semibold text-red-700">
                      Defects Flagged
                    </div>
                    <div className="text-2xl font-extrabold text-red-700 tabular-nums mt-0.5">
                      {defectSheets.length}
                    </div>
                    <div className="text-[11px] text-red-600 font-semibold mt-0.5">
                      Tap to inspect →
                    </div>
                  </button>
                  <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5">
                    <div className="text-[11px] font-semibold text-slate-500">
                      Tea Wastage
                    </div>
                    <div className="text-xl font-extrabold text-emerald-700 tabular-nums mt-0.5">
                      {wastagePct}%
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {totalDispatchedL}L Dispatched
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5">
                    <div className="text-[11px] font-semibold text-slate-500">
                      Meals &amp; OT
                    </div>
                    <div className="text-xl font-extrabold text-slate-900 tabular-nums mt-0.5">
                      {totalConsumed}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      +{twoHourOt + threeHourOt} OT Staff
                    </div>
                  </div>
                </div>

                {/* Cron & Dual Dispatch Card */}
                <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100">
                  <div className="p-3.5 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        Daily EOD Cron (18:00 IST)
                      </div>
                      <div className="text-xs text-slate-500">
                        Mon–Sat • Auto PDF + Excel
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Active
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("dispatch")}
                    className="w-full p-3.5 flex items-center justify-between active:bg-slate-50 text-left cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#0052CC]">
                        Open WhatsApp &amp; Outlook Dispatch
                      </div>
                      <div className="text-xs text-slate-500">
                        {recipients.length} configured recipients
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </button>
                </div>
              </>
            )}

            {activeTab === "defects" && (
              <div className="space-y-4">
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                    Defect Register
                  </h1>
                  <p className="text-xs text-slate-500">
                    Included automatically in WhatsApp &amp; Outlook reports
                  </p>
                </div>

                <div className="space-y-2.5">
                  {defectSheets.map((cs) => {
                    const badField = cs.fields.find((f) => !f.ok);
                    return (
                      <button
                        key={cs.id}
                        type="button"
                        onClick={() => setSelectedDefect({ cs, badField })}
                        className="w-full bg-white rounded-2xl border border-red-200/90 p-4 text-left space-y-2 active:bg-red-50/40 transition cursor-pointer"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-mono font-bold text-slate-600">
                            {cs.code} • {cs.shift}
                          </span>
                          <StatusPill status="DEFECT" />
                        </div>
                        <div className="text-sm font-bold text-slate-900">
                          {cs.title}
                        </div>
                        {badField && (
                          <div className="text-xs text-red-700 bg-red-50 rounded-xl px-3 py-2">
                            <strong>{badField.label}:</strong> {badField.remark}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === "dispatch" && (
              <div className="space-y-4">
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                    Report Dispatch
                  </h1>
                  <p className="text-xs text-slate-500">
                    Dual channel: Meta WhatsApp &amp; Corporate Outlook
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100">
                  {recipients.map((rec) => (
                    <div key={rec.id} className="p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 truncate">
                            {rec.name}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {rec.email}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {rec.whatsapp}
                          </div>
                        </div>
                        <Toggle
                          checked={rec.sendOutlook}
                          onChange={() =>
                            setRecipients((prev) =>
                              prev.map((item) =>
                                item.id === rec.id
                                  ? { ...item, sendOutlook: !item.sendOutlook }
                                  : item
                              )
                            )
                          }
                        />
                      </div>

                      <div className="flex items-center gap-2 pt-0.5">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                          <MessageCircle className="w-3 h-3" />
                          WA {rec.sendWhatsapp ? "ON" : "OFF"}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-[#0052CC]">
                          <Mail className="w-3 h-3" />
                          Outlook {rec.sendOutlook ? "ON" : "OFF"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setDispatchActionsOpen(true)}
                  className="w-full min-h-[48px] rounded-xl bg-[#0052CC] text-white font-bold text-sm active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>Dispatch Daily Report Now</span>
                </button>

                <div className="flex items-center justify-center gap-4 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5 text-red-600" /> PDF
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" /> Excel
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Native Glass Bottom Tab Bar */}
      <nav className="bg-white/90 backdrop-blur-xl border-t border-slate-200/80 px-2 pt-1.5 pb-[max(8px,env(safe-area-inset-bottom))] flex items-center justify-around shrink-0 z-20">
        {roleTabs.map((tab) => {
          const IconComp = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center min-w-[56px] py-1 rounded-xl transition cursor-pointer relative ${
                isActive ? "text-[#0052CC]" : "text-slate-500"
              }`}
            >
              <div
                className={`px-3.5 py-1 rounded-full transition relative ${
                  platform === "material" && isActive
                    ? "bg-[#0052CC]/12"
                    : "bg-transparent"
                }`}
              >
                <IconComp className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.9} />
                {tab.badge > 0 && (
                  <span className="absolute -top-0.5 right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span
                className={`text-[10px] mt-0.5 ${
                  isActive ? "font-bold" : "font-medium"
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Sheet: Admin Defect Detail */}
      <Sheet
        opened={Boolean(selectedDefect)}
        onBackdropClick={() => setSelectedDefect(null)}
        className="pb-safe"
      >
        {selectedDefect && (
          <div className="p-4 space-y-3 bg-white">
            <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto" />
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-slate-500">
                {selectedDefect.cs.code}
              </span>
              <StatusPill status="DEFECT" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              {selectedDefect.cs.title}
            </h3>
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 space-y-1">
              <div className="text-xs font-bold text-red-800">
                {selectedDefect.badField?.label || "Inspection Item"}
              </div>
              <div className="text-xs text-red-700">
                {selectedDefect.badField?.remark || "Corrective action required"}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedDefect(null);
                triggerToast("Escalated to Plant Maintenance & QA");
              }}
              className="w-full min-h-[46px] rounded-xl bg-[#0052CC] text-white font-bold text-sm cursor-pointer"
            >
              Acknowledge &amp; Escalate
            </button>
          </div>
        )}
      </Sheet>

      {/* Action Sheet: Counters Submit */}
      <Actions
        opened={confirmCountersOpen}
        onBackdropClick={() => setConfirmCountersOpen(false)}
      >
        <ActionsGroup>
          <ActionsLabel>
            Submit {totalConsumed} plates for {shiftTab.replace("_", " ")}?
          </ActionsLabel>
          <ActionsButton
            bold
            onClick={() => {
              setConfirmCountersOpen(false);
              triggerToast("Counter log saved");
            }}
          >
            Confirm &amp; Lock Shift Entry
          </ActionsButton>
        </ActionsGroup>
        <ActionsGroup>
          <ActionsButton onClick={() => setConfirmCountersOpen(false)}>
            Cancel
          </ActionsButton>
        </ActionsGroup>
      </Actions>

      {/* Action Sheet: Dual Dispatch */}
      <Actions
        opened={dispatchActionsOpen}
        onBackdropClick={() => setDispatchActionsOpen(false)}
      >
        <ActionsGroup>
          <ActionsLabel>
            Dispatch Daily Report (PDF + Excel + Defect Register)
          </ActionsLabel>
          <ActionsButton
            bold
            onClick={() => {
              setDispatchActionsOpen(false);
              triggerToast("Dispatched to WhatsApp + Outlook Email");
            }}
          >
            Send Both (WhatsApp + Outlook)
          </ActionsButton>
          <ActionsButton
            onClick={() => {
              setDispatchActionsOpen(false);
              triggerToast("Sent via Microsoft Outlook");
            }}
          >
            Send via Outlook Only
          </ActionsButton>
          <ActionsButton
            onClick={() => {
              setDispatchActionsOpen(false);
              triggerToast("Sent via WhatsApp Cloud API");
            }}
          >
            Send via WhatsApp Only
          </ActionsButton>
        </ActionsGroup>
        <ActionsGroup>
          <ActionsButton onClick={() => setDispatchActionsOpen(false)}>
            Cancel
          </ActionsButton>
        </ActionsGroup>
      </Actions>

      {/* Native Toast */}
      <Toast position="center" opened={Boolean(toastMsg)}>
        <div className="flex items-center gap-2 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      </Toast>
    </div>
  );
}
