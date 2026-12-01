"use client";

import React, { useState, useMemo } from "react";
import {
  Navbar,
  Tabbar,
  TabbarLink,
  List,
  ListItem,
  Toggle,
  Stepper,
  Segmented,
  SegmentedButton,
  Sheet,
  Actions,
  ActionsGroup,
  ActionsLabel,
  ActionsButton,
  Card,
  Badge,
  Button,
  BlockTitle,
  Progressbar,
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
  Sparkles,
  UserCheck,
  ChevronRight,
  Plus,
} from "lucide-react";
import {
  PREVIEW_ROLES,
  INITIAL_CHECKSHEETS,
  INITIAL_COUNTERS,
  INITIAL_TEA_KETTLE_LOGS,
  INITIAL_RECIPIENTS,
} from "../mockData";

export default function MobileScreens({
  platform,
  roleCode,
  onChangeRole,
  isOffline,
  onOpenInstallGuide,
}) {
  const activeRole =
    PREVIEW_ROLES.find((r) => r.code === roleCode) || PREVIEW_ROLES[0];

  const [isLocked, setIsLocked] = useState(false);
  const [activeTab, setActiveTab] = useState("home");

  // Operator 2: Checksheets state
  const [checksheets, setChecksheets] = useState(INITIAL_CHECKSHEETS);
  const [csFilter, setCsFilter] = useState("ALL");
  const [editingSheet, setEditingSheet] = useState(null);
  const [photoAttached, setPhotoAttached] = useState(false);

  // Operator 1: Counters state
  const [shiftTab, setShiftTab] = useState("SHIFT_1");
  const [counters, setCounters] = useState(INITIAL_COUNTERS);
  const [confirmCountersOpen, setConfirmCountersOpen] = useState(false);

  // Operator 3: Tea Kettle state
  const [teaLogs, setTeaLogs] = useState(INITIAL_TEA_KETTLE_LOGS);
  const [newKettleDispatched, setNewKettleDispatched] = useState(25);
  const [newKettleReturned, setNewKettleReturned] = useState(1);

  // OT Supervisor state
  const [otShift, setOtShift] = useState("SHIFT_1");
  const [twoHourOt, setTwoHourOt] = useState(14);
  const [threeHourOt, setThreeHourOt] = useState(6);

  // Admin state
  const [recipients, setRecipients] = useState(INITIAL_RECIPIENTS);
  const [selectedDefect, setSelectedDefect] = useState(null);
  const [dispatchActionsOpen, setDispatchActionsOpen] = useState(false);

  // Toast feedback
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

  const totalPrepared = counters.reduce((acc, c) => acc + c.prepared, 0);
  const totalConsumed = counters.reduce((acc, c) => acc + c.consumed, 0);

  const totalDispatchedL = teaLogs.reduce((acc, t) => acc + t.dispatched, 0);
  const totalReturnedL = teaLogs.reduce((acc, t) => acc + t.returned, 0);
  const wastagePct =
    totalDispatchedL > 0
      ? ((totalReturnedL / totalDispatchedL) * 100).toFixed(1)
      : "0.0";

  // Role change resets sub-tab safely
  const switchRole = (newCode) => {
    onChangeRole(newCode);
    setActiveTab("home");
  };

  // Biometric / Quick Shift Lock Screen
  if (isLocked) {
    return (
      <div className="flex flex-col h-full bg-slate-950 text-white justify-between p-6 select-none">
        <div className="pt-8 text-center space-y-2">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 mx-auto flex items-center justify-center shadow-lg shadow-indigo-500/30 text-2xl font-black">
            B
          </div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-indigo-300 font-semibold pt-2">
            Bajaj Operations OS 2.0
          </div>
          <h2 className="text-xl font-bold">Quick Shift Unlock</h2>
          <p className="text-xs text-slate-400">
            Akurdi Plant • Tap below to authenticate with{" "}
            {platform === "ios" ? "Face ID" : "Fingerprint"}
          </p>
        </div>

        <div className="space-y-2.5 my-auto">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold px-1">
            Select Role Terminal
          </div>
          {PREVIEW_ROLES.map((r) => (
            <button
              key={r.code}
              type="button"
              onClick={() => {
                switchRole(r.code);
                setIsLocked(false);
                triggerToast(`Unlocked as ${r.name}`);
              }}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-white/10 active:bg-white/20 border border-white/10 transition text-left cursor-pointer"
            >
              <div>
                <div className="text-xs font-bold text-white">{r.name}</div>
                <div className="text-[10px] text-slate-300">{r.subtitle}</div>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/30 text-indigo-200 border border-indigo-400/30">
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
                : "Biometric Fingerprint Verified"
            );
          }}
          className="w-full py-3.5 rounded-2xl bg-indigo-600 active:scale-[0.98] transition flex items-center justify-center gap-2 font-semibold text-sm shadow-lg shadow-indigo-600/30 cursor-pointer"
        >
          <Fingerprint className="w-5 h-5" />
          <span>
            Unlock with {platform === "ios" ? "Face ID" : "Biometrics"}
          </span>
        </button>
      </div>
    );
  }

  // Open checksheet editor
  const openChecksheet = (cs) => {
    setEditingSheet(JSON.parse(JSON.stringify(cs)));
    setPhotoAttached(cs.status !== "PENDING");
  };

  const toggleFieldOk = (fieldId) => {
    setEditingSheet((prev) => {
      if (!prev) return prev;
      const updatedFields = prev.fields.map((f) =>
        f.id === fieldId ? { ...f, ok: !f.ok } : f
      );
      return { ...prev, fields: updatedFields };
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
    setEditingSheet(null);
    triggerToast(
      hasDefect
        ? `${editingSheet.code} flagged with Defect`
        : `${editingSheet.code} Verified & Submitted`
    );
  };

  // Filtered checksheets
  const filteredSheets = checksheets.filter((cs) => {
    if (csFilter === "DEFECT") return cs.status === "DEFECT";
    if (csFilter === "PENDING") return cs.status === "PENDING";
    if (csFilter === "0-25") return cs.group === "0-25";
    return true;
  });

  // Dynamic Tabbar configuration per role
  const getTabsForRole = () => {
    if (roleCode === "ADMIN") {
      return [
        { id: "home", label: "KPIs", icon: ShieldCheck },
        {
          id: "defects",
          label: "Defects",
          icon: AlertTriangle,
          badge: defectSheets.length,
        },
        { id: "dispatch", label: "Dispatch", icon: Send },
        { id: "profile", label: "Account", icon: UserCheck },
      ];
    }
    if (roleCode === "OPERATOR_1") {
      return [
        { id: "home", label: "Counters", icon: UtensilsCrossed },
        { id: "profile", label: "Shift / ID", icon: UserCheck },
      ];
    }
    if (roleCode === "OPERATOR_3") {
      return [
        { id: "home", label: "Tea Kettles", icon: Coffee },
        { id: "profile", label: "Shift / ID", icon: UserCheck },
      ];
    }
    if (roleCode === "OT_SUPERVISOR") {
      return [
        { id: "home", label: "OT Roster", icon: Clock },
        { id: "profile", label: "Dept / ID", icon: UserCheck },
      ];
    }
    return [
      { id: "home", label: "Checksheets", icon: ClipboardCheck, badge: 54 },
      {
        id: "defects",
        label: "Defects",
        icon: AlertTriangle,
        badge: defectSheets.length,
      },
      { id: "profile", label: "Shift / ID", icon: UserCheck },
    ];
  };

  const roleTabs = getTabsForRole();

  return (
    <div className="flex flex-col h-full bg-[#F2F2F7] text-slate-900 relative overflow-hidden">
      {/* Native iOS / Android Top Navbar */}
      <Navbar
        title={
          activeTab === "dispatch"
            ? "WA & Outlook Dispatch"
            : activeTab === "defects"
            ? "Defect Register"
            : activeTab === "profile"
            ? "Terminal Profile"
            : activeRole.shortLabel
        }
        subtitle={
          platform === "ios"
            ? `Akurdi Plant • ${activeRole.name}`
            : `Bajaj Canteen OS • ${activeRole.badge}`
        }
        right={
          <button
            type="button"
            onClick={onOpenInstallGuide}
            className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-indigo-600/10 text-indigo-700 active:scale-95 transition cursor-pointer"
          >
            PWA App
          </button>
        }
        className="shrink-0"
      />

      {/* Offline Banner Simulation */}
      {isOffline && (
        <div className="bg-amber-500 text-slate-950 px-3 py-1.5 text-[11px] font-bold flex items-center justify-between shrink-0">
          <span className="flex items-center gap-1.5">
            <WifiOff className="w-3.5 h-3.5" />
            Offline Mode — Queuing floor logs locally
          </span>
          <span className="text-[10px] bg-black/15 px-1.5 py-0.5 rounded">
            Sync Ready
          </span>
        </div>
      )}

      {/* Scrollable Mobile App Body */}
      <div className="flex-1 overflow-y-auto no-scrollbar pb-20">
        {/* ================= PROFILE / ACCOUNT TAB (SHARED) ================= */}
        {activeTab === "profile" && (
          <div className="pb-4">
            <BlockTitle>Logged-In Floor Terminal</BlockTitle>
            <List strong inset>
              <ListItem
                title={activeRole.personName}
                subtitle={`${activeRole.empId} • ${activeRole.name}`}
                after={
                  <Badge colors={{ bg: "bg-emerald-500" }}>Active</Badge>
                }
              />
              <ListItem
                title="Active Shift"
                after="Shift 1 (06:00 - 14:00)"
              />
              <ListItem
                title="Plant Unit"
                after="Akurdi Complex #04"
              />
            </List>

            <BlockTitle>Switch Preview Role</BlockTitle>
            <List strong inset>
              {PREVIEW_ROLES.map((r) => (
                <ListItem
                  key={r.code}
                  link
                  title={r.name}
                  subtitle={r.subtitle}
                  after={
                    r.code === roleCode ? (
                      <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                    ) : (
                      r.badge
                    )
                  }
                  onClick={() => switchRole(r.code)}
                />
              ))}
            </List>

            <div className="px-4 pt-2 space-y-2">
              <Button
                large
                rounded
                outline
                onClick={onOpenInstallGuide}
              >
                Preview Home Screen Install
              </Button>
              <Button
                large
                rounded
                colors={{
                  fillBgIos: "bg-rose-600",
                  fillBgMaterial: "bg-rose-600",
                }}
                onClick={() => setIsLocked(true)}
                className="flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Lock / Switch Operator</span>
              </Button>
            </div>
          </div>
        )}

        {/* ================= OPERATOR 2: 54 CHECKSHEETS ================= */}
        {activeTab !== "profile" && roleCode === "OPERATOR_2" && (
          <div>
            {activeTab === "home" && (
              <>
                <div className="px-4 pt-3">
                  <Card className="!m-0 !rounded-2xl shadow-xs border border-slate-200/80">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                          Shift 1 Checksheet Progress
                        </div>
                        <div className="text-lg font-extrabold text-slate-900">
                          {completedCount} / {checksheets.length} Previewed{" "}
                          <span className="text-xs font-medium text-slate-500">
                            (54 Total)
                          </span>
                        </div>
                      </div>
                      <Badge colors={{ bg: "bg-rose-500" }}>
                        {defectSheets.length} Defects
                      </Badge>
                    </div>
                    <Progressbar progress={completedCount / checksheets.length} />
                  </Card>
                </div>

                <div className="px-4 pt-3">
                  <Segmented strong rounded>
                    {[
                      { id: "ALL", label: "All" },
                      { id: "0-25", label: "0-25" },
                      { id: "DEFECT", label: `Defects (${defectSheets.length})` },
                      { id: "PENDING", label: "Due" },
                    ].map((seg) => (
                      <SegmentedButton
                        key={seg.id}
                        active={csFilter === seg.id}
                        onClick={() => setCsFilter(seg.id)}
                      >
                        {seg.label}
                      </SegmentedButton>
                    ))}
                  </Segmented>
                </div>

                <BlockTitle>Tap Checksheet to Execute</BlockTitle>
                <List strong inset>
                  {filteredSheets.map((cs) => (
                    <ListItem
                      key={cs.id}
                      link
                      title={cs.title}
                      header={`${cs.code} • Group ${cs.group}`}
                      footer={
                        cs.status === "DEFECT"
                          ? "Defect flagged — tap to inspect & attach proof"
                          : cs.mandatoryPhotoCount > 0
                          ? `Requires ${cs.mandatoryPhotoCount} camera photo(s)`
                          : "No mandatory photo"
                      }
                      after={
                        cs.status === "DEFECT" ? (
                          <Badge colors={{ bg: "bg-rose-500" }}>DEFECT</Badge>
                        ) : cs.status === "APPROVED" ? (
                          <Badge colors={{ bg: "bg-emerald-500" }}>OK</Badge>
                        ) : (
                          <Badge colors={{ bg: "bg-amber-500" }}>DUE</Badge>
                        )
                      }
                      onClick={() => openChecksheet(cs)}
                    />
                  ))}
                </List>
              </>
            )}

            {activeTab === "defects" && (
              <div>
                <BlockTitle>Flagged Non-Conformances</BlockTitle>
                <List strong inset>
                  {defectSheets.map((cs) => {
                    const badField = cs.fields.find((f) => !f.ok);
                    return (
                      <ListItem
                        key={cs.id}
                        link
                        header={cs.code}
                        title={cs.title}
                        subtitle={badField ? `Failed: ${badField.label}` : "Defect"}
                        text={badField?.remark || "Corrective action required"}
                        after={<ChevronRight className="w-4 h-4 text-slate-400" />}
                        onClick={() => openChecksheet(cs)}
                      />
                    );
                  })}
                </List>
              </div>
            )}
          </div>
        )}

        {/* ================= OPERATOR 1: MEAL COUNTERS ================= */}
        {activeTab !== "profile" && roleCode === "OPERATOR_1" && (
          <div>
            <div className="px-4 pt-3">
              <Segmented strong rounded>
                {[
                  { id: "SHIFT_1", label: "Shift 1" },
                  { id: "GENERAL", label: "General" },
                  { id: "SHIFT_2", label: "Shift 2" },
                  { id: "VIP", label: "VIP" },
                ].map((s) => (
                  <SegmentedButton
                    key={s.id}
                    active={shiftTab === s.id}
                    onClick={() => setShiftTab(s.id)}
                  >
                    {s.label}
                  </SegmentedButton>
                ))}
              </Segmented>
            </div>

            <div className="px-4 pt-3 grid grid-cols-2 gap-2.5">
              <Card className="!m-0 !rounded-2xl border border-slate-200/80">
                <div className="text-[10px] font-bold uppercase text-slate-500">
                  Plates Prepared
                </div>
                <div className="text-2xl font-black text-slate-900 font-mono mt-0.5">
                  {totalPrepared}
                </div>
              </Card>
              <Card className="!m-0 !rounded-2xl border border-emerald-200 bg-emerald-50/50">
                <div className="text-[10px] font-bold uppercase text-emerald-700">
                  Plates Served
                </div>
                <div className="text-2xl font-black text-emerald-700 font-mono mt-0.5">
                  {totalConsumed}
                </div>
              </Card>
            </div>

            <BlockTitle>Live Counter Consumption (Tap +/-)</BlockTitle>
            <List strong inset>
              {counters.map((c) => (
                <ListItem
                  key={c.id}
                  title={c.name}
                  subtitle={`Prepared: ${c.prepared} • Leftover: ${Math.max(
                    0,
                    c.prepared - c.consumed
                  )}`}
                  after={
                    <Stepper
                      value={c.consumed}
                      small
                      buttonsOnly={false}
                      onPlus={() =>
                        setCounters((prev) =>
                          prev.map((item) =>
                            item.id === c.id
                              ? { ...item, consumed: Math.min(item.prepared, item.consumed + 5) }
                              : item
                          )
                        )
                      }
                      onMinus={() =>
                        setCounters((prev) =>
                          prev.map((item) =>
                            item.id === c.id
                              ? { ...item, consumed: Math.max(0, item.consumed - 5) }
                              : item
                          )
                        )
                      }
                    />
                  }
                />
              ))}
            </List>

            <div className="px-4 pt-1 pb-4">
              <Button
                large
                rounded
                onClick={() => setConfirmCountersOpen(true)}
              >
                Submit {shiftTab.replace("_", " ")} Counter Log
              </Button>
            </div>
          </div>
        )}

        {/* ================= OPERATOR 3: TEA KETTLE LOGISTICS ================= */}
        {activeTab !== "profile" && roleCode === "OPERATOR_3" && (
          <div>
            <div className="px-4 pt-3 grid grid-cols-3 gap-2">
              <Card className="!m-0 !rounded-2xl">
                <div className="text-[10px] font-bold text-slate-500 uppercase">
                  Dispatched
                </div>
                <div className="text-lg font-black font-mono text-indigo-700">
                  {totalDispatchedL}L
                </div>
              </Card>
              <Card className="!m-0 !rounded-2xl">
                <div className="text-[10px] font-bold text-slate-500 uppercase">
                  Returned
                </div>
                <div className="text-lg font-black font-mono text-amber-600">
                  {totalReturnedL.toFixed(1)}L
                </div>
              </Card>
              <Card className="!m-0 !rounded-2xl bg-emerald-50/70 border border-emerald-200">
                <div className="text-[10px] font-bold text-emerald-700 uppercase">
                  Wastage
                </div>
                <div className="text-lg font-black font-mono text-emerald-700">
                  {wastagePct}%
                </div>
              </Card>
            </div>

            <BlockTitle>Quick Log Kettle Delivery</BlockTitle>
            <List strong inset>
              <ListItem
                title="Kettle Dispatched (Liters)"
                after={
                  <Stepper
                    value={newKettleDispatched}
                    small
                    onPlus={() => setNewKettleDispatched((v) => v + 1)}
                    onMinus={() => setNewKettleDispatched((v) => Math.max(1, v - 1))}
                  />
                }
              />
              <ListItem
                title="Kettle Returned (Liters)"
                after={
                  <Stepper
                    value={newKettleReturned}
                    small
                    onPlus={() => setNewKettleReturned((v) => v + 0.5)}
                    onMinus={() => setNewKettleReturned((v) => Math.max(0, v - 0.5))}
                  />
                }
              />
            </List>
            <div className="px-4">
              <Button
                large
                rounded
                onClick={() => {
                  setTeaLogs((prev) => [
                    {
                      id: `t-${Date.now()}`,
                      shop: "Assembly Line Express",
                      dispatched: newKettleDispatched,
                      returned: newKettleReturned,
                      time: "Just now",
                    },
                    ...prev,
                  ]);
                  triggerToast(`Logged ${newKettleDispatched}L Kettle Dispatch`);
                }}
              >
                <span className="flex items-center justify-center gap-1.5">
                  <Plus className="w-4 h-4" /> Log Tea Kettle Trip
                </span>
              </Button>
            </div>

            <BlockTitle>Today&apos;s Kettle Dispatches</BlockTitle>
            <List strong inset>
              {teaLogs.map((t) => (
                <ListItem
                  key={t.id}
                  title={t.shop}
                  subtitle={`Logged at ${t.time}`}
                  after={`${t.dispatched}L sent / ${t.returned}L ret`}
                />
              ))}
            </List>
          </div>
        )}

        {/* ================= OT SUPERVISOR: OVERTIME ROSTER ================= */}
        {activeTab !== "profile" && roleCode === "OT_SUPERVISOR" && (
          <div>
            <div className="px-4 pt-3">
              <Card className="!m-0 !rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white">
                <div className="text-[10px] uppercase tracking-wider text-blue-100 font-bold">
                  Locked Department Terminal
                </div>
                <div className="text-lg font-extrabold mt-0.5">
                  Engine Assembly Shop
                </div>
                <div className="text-xs text-blue-100 mt-1">
                  Total Meal Allocation: <strong>{twoHourOt + threeHourOt} Workers</strong>
                </div>
              </Card>
            </div>

            <div className="px-4 pt-3">
              <Segmented strong rounded>
                {["SHIFT_1", "SHIFT_2", "SHIFT_3"].map((s) => (
                  <SegmentedButton
                    key={s}
                    active={otShift === s}
                    onClick={() => setOtShift(s)}
                  >
                    {s.replace("_", " ")}
                  </SegmentedButton>
                ))}
              </Segmented>
            </div>

            <BlockTitle>Overtime Headcount Entry</BlockTitle>
            <List strong inset>
              <ListItem
                title="2-Hour Overtime Staff"
                subtitle="Standard tea & snack meal box"
                after={
                  <Stepper
                    value={twoHourOt}
                    small
                    onPlus={() => setTwoHourOt((v) => v + 1)}
                    onMinus={() => setTwoHourOt((v) => Math.max(0, v - 1))}
                  />
                }
              />
              <ListItem
                title="3-Hour Overtime Staff"
                subtitle="Full hot canteen meal plate"
                after={
                  <Stepper
                    value={threeHourOt}
                    small
                    onPlus={() => setThreeHourOt((v) => v + 1)}
                    onMinus={() => setThreeHourOt((v) => Math.max(0, v - 1))}
                  />
                }
              />
            </List>

            <div className="px-4">
              <Button
                large
                rounded
                onClick={() =>
                  triggerToast(
                    `Submitted ${twoHourOt + threeHourOt} OT Meals (${otShift.replace("_", " ")})`
                  )
                }
              >
                Submit Department OT Count
              </Button>
            </div>
          </div>
        )}

        {/* ================= ADMIN MOBILE CONSOLE ================= */}
        {activeTab !== "profile" && roleCode === "ADMIN" && (
          <div>
            {activeTab === "home" && (
              <>
                <div className="px-4 pt-3 grid grid-cols-2 gap-2.5">
                  <Card className="!m-0 !rounded-2xl">
                    <div className="text-[10px] font-bold uppercase text-slate-500">
                      Checksheets Done
                    </div>
                    <div className="text-2xl font-black text-indigo-700 font-mono">
                      48 / 54
                    </div>
                    <div className="text-[10px] text-emerald-600 font-semibold">
                      88.9% Shift Target
                    </div>
                  </Card>
                  <Card
                    className="!m-0 !rounded-2xl border border-rose-200 bg-rose-50/70 cursor-pointer"
                    onClick={() => setActiveTab("defects")}
                  >
                    <div className="text-[10px] font-bold uppercase text-rose-700">
                      Defects Flagged
                    </div>
                    <div className="text-2xl font-black text-rose-600 font-mono">
                      {defectSheets.length}
                    </div>
                    <div className="text-[10px] text-rose-700 font-semibold">
                      Tap to inspect →
                    </div>
                  </Card>
                  <Card className="!m-0 !rounded-2xl">
                    <div className="text-[10px] font-bold uppercase text-slate-500">
                      Tea Wastage
                    </div>
                    <div className="text-xl font-black text-emerald-700 font-mono">
                      {wastagePct}%
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {totalDispatchedL}L Dispatched
                    </div>
                  </Card>
                  <Card className="!m-0 !rounded-2xl">
                    <div className="text-[10px] font-bold uppercase text-slate-500">
                      Plates &amp; OT
                    </div>
                    <div className="text-xl font-black text-slate-900 font-mono">
                      {totalConsumed}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      +{twoHourOt + threeHourOt} OT Meals
                    </div>
                  </Card>
                </div>

                <BlockTitle>Automated Daily Dispatch Schedule</BlockTitle>
                <List strong inset>
                  <ListItem
                    title="Auto EOD Dispatch Cron"
                    subtitle="Mon–Sat at 18:00 IST (WhatsApp + Outlook)"
                    after={<Badge colors={{ bg: "bg-emerald-500" }}>ACTIVE</Badge>}
                  />
                  <ListItem
                    link
                    title="Open Dispatch Console"
                    subtitle="Send PDF & Excel immediately"
                    onClick={() => setActiveTab("dispatch")}
                  />
                </List>
              </>
            )}

            {activeTab === "defects" && (
              <div>
                <BlockTitle>Today&apos;s Defect Alerts (Tap to Inspect)</BlockTitle>
                <List strong inset>
                  {defectSheets.map((cs) => {
                    const badField = cs.fields.find((f) => !f.ok);
                    return (
                      <ListItem
                        key={cs.id}
                        link
                        header={`${cs.code} • ${cs.shift}`}
                        title={cs.title}
                        subtitle={badField ? `${badField.label}: ${badField.value || "Failed"} ${badField.unit || ""}` : ""}
                        after={<Badge colors={{ bg: "bg-rose-500" }}>OPEN</Badge>}
                        onClick={() => setSelectedDefect({ cs, badField })}
                      />
                    );
                  })}
                </List>
              </div>
            )}

            {activeTab === "dispatch" && (
              <div>
                <BlockTitle>Dual-Channel Recipients (WA + Outlook)</BlockTitle>
                <List strong inset>
                  {recipients.map((rec) => (
                    <ListItem
                      key={rec.id}
                      title={rec.name}
                      subtitle={`${rec.email} • ${rec.whatsapp}`}
                      footer={
                        <div className="flex items-center gap-2 pt-1">
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <MessageCircle className="w-3 h-3" />
                            WA {rec.sendWhatsapp ? "ON" : "OFF"}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                            <Mail className="w-3 h-3" />
                            Outlook {rec.sendOutlook ? "ON" : "OFF"}
                          </span>
                        </div>
                      }
                      after={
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
                      }
                    />
                  ))}
                </List>

                <div className="px-4 space-y-2 pb-4">
                  <Button
                    large
                    rounded
                    onClick={() => setDispatchActionsOpen(true)}
                  >
                    <span className="flex items-center justify-center gap-2">
                      <Send className="w-4 h-4" />
                      Dispatch Audit Report Now
                    </span>
                  </Button>
                  <div className="flex items-center justify-center gap-3 text-[11px] text-slate-500 pt-1">
                    <span className="inline-flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5 text-rose-500" /> PDF Attached
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" /> Excel Attached
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Native Fixed Bottom Tabbar */}
      <Tabbar labels icons className="left-0 bottom-0 fixed z-30">
        {roleTabs.map((tab) => {
          const IconComp = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <TabbarLink
              key={tab.id}
              active={isActive}
              onClick={() => setActiveTab(tab.id)}
              icon={
                <div className="relative">
                  <IconComp className="w-5 h-5" />
                  {tab.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                      {tab.badge}
                    </span>
                  )}
                </div>
              }
              label={tab.label}
            />
          );
        })}
      </Tabbar>

      {/* ================= BOTTOM SHEET: CHECKSHEET EXECUTION ================= */}
      <Sheet
        opened={Boolean(editingSheet)}
        onBackdropClick={() => setEditingSheet(null)}
        className="pb-safe max-h-[85%] overflow-y-auto"
      >
        {editingSheet && (
          <div className="p-4 space-y-3">
            <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-1" />
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase text-indigo-600">
                  {editingSheet.code} • Mobile Execution
                </div>
                <h3 className="text-base font-bold text-slate-900 leading-snug">
                  {editingSheet.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingSheet(null)}
                className="text-xs font-semibold text-slate-500 px-2 py-1 cursor-pointer"
              >
                Close
              </button>
            </div>

            <List strong inset className="!mx-0">
              {editingSheet.fields.map((f) => (
                <ListItem
                  key={f.id}
                  title={f.label}
                  subtitle={
                    f.type === "number"
                      ? `Measured: ${f.value} ${f.unit}`
                      : f.ok
                      ? "Compliant"
                      : "Marked as Defect"
                  }
                  footer={
                    !f.ok && (
                      <input
                        type="text"
                        value={f.remark}
                        onChange={(e) => updateFieldRemark(f.id, e.target.value)}
                        placeholder="Enter defect corrective remark..."
                        className="mt-1.5 w-full text-xs bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5 text-rose-900 focus:outline-none"
                      />
                    )
                  }
                  after={
                    <Toggle
                      checked={f.ok}
                      onChange={() => toggleFieldOk(f.id)}
                    />
                  }
                />
              ))}
            </List>

            {/* Camera Evidence Capture */}
            <div className="rounded-2xl border border-dashed border-indigo-300 bg-indigo-50/50 p-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    {photoAttached ? "Evidence Photo Attached" : "Capture Floor Photo"}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {photoAttached ? "IMG_AKURDI_CAM_01.jpg • Verified" : "Opens native rear camera"}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPhotoAttached(true);
                  triggerToast("Camera photo attached");
                }}
                className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
              >
                {photoAttached ? "Retake" : "Snap"}
              </button>
            </div>

            <Button large rounded onClick={saveEditedChecksheet}>
              Save &amp; Submit Checksheet
            </Button>
          </div>
        )}
      </Sheet>

      {/* ================= BOTTOM SHEET: ADMIN DEFECT INSPECTOR ================= */}
      <Sheet
        opened={Boolean(selectedDefect)}
        onBackdropClick={() => setSelectedDefect(null)}
        className="pb-safe"
      >
        {selectedDefect && (
          <div className="p-4 space-y-3">
            <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-1" />
            <div className="flex items-center gap-2">
              <Badge colors={{ bg: "bg-rose-500" }}>DEFECT DETAIL</Badge>
              <span className="text-xs font-mono text-slate-500">
                {selectedDefect.cs.code}
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900">
              {selectedDefect.cs.title}
            </h3>
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 space-y-1">
              <div className="text-xs font-bold text-rose-800">
                Failed Parameter: {selectedDefect.badField?.label || "Inspection Item"}
              </div>
              <div className="text-xs text-rose-700">
                Remark: {selectedDefect.badField?.remark || "Corrective maintenance requested"}
              </div>
            </div>
            <Button
              large
              rounded
              onClick={() => {
                setSelectedDefect(null);
                triggerToast("Escalated defect to Maintenance & HACCP Lead");
              }}
            >
              Acknowledge &amp; Notify Supervisor
            </Button>
          </div>
        )}
      </Sheet>

      {/* ================= ACTION SHEET: COUNTERS CONFIRM ================= */}
      <Actions
        opened={confirmCountersOpen}
        onBackdropClick={() => setConfirmCountersOpen(false)}
      >
        <ActionsGroup>
          <ActionsLabel>
            Submit {totalConsumed} plates across 6 counters for {shiftTab.replace("_", " ")}?
          </ActionsLabel>
          <ActionsButton
            bold
            onClick={() => {
              setConfirmCountersOpen(false);
              triggerToast("Counter log synced to Akurdi Ledger");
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

      {/* ================= ACTION SHEET: DUAL DISPATCH (WA + OUTLOOK) ================= */}
      <Actions
        opened={dispatchActionsOpen}
        onBackdropClick={() => setDispatchActionsOpen(false)}
      >
        <ActionsGroup>
          <ActionsLabel>
            Choose Dispatch Channel (Includes PDF + Excel + Defect Highlights)
          </ActionsLabel>
          <ActionsButton
            bold
            onClick={() => {
              setDispatchActionsOpen(false);
              triggerToast("Sent via WhatsApp + Outlook Email to 3 recipients");
            }}
          >
            Send Both (WhatsApp + Outlook Email)
          </ActionsButton>
          <ActionsButton
            onClick={() => {
              setDispatchActionsOpen(false);
              triggerToast("Dispatched via Microsoft Outlook (Graph API)");
            }}
          >
            Send via Outlook Email Only
          </ActionsButton>
          <ActionsButton
            onClick={() => {
              setDispatchActionsOpen(false);
              triggerToast("Dispatched via Meta WhatsApp Cloud API");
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

      {/* ================= NATIVE TOAST NOTIFICATION ================= */}
      <Toast position="center" opened={Boolean(toastMsg)}>
        <div className="flex items-center gap-2 text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      </Toast>
    </div>
  );
}
