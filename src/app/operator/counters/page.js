"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  Camera,
  ArrowRight,
  Save,
  Check,
  UtensilsCrossed,
  Sparkles,
  ChevronRight,
  ShieldCheck,
  Crown,
  RefreshCw,
  Upload,
  Moon,
  Filter,
  Sun,
  Edit2,
  Lock,
  Flag,
  Coffee,
  Info,
  Layers,
  Utensils,
  X,
} from "lucide-react";

// Standard helper for fresh meal state
const createEmptyMeal = () => ({
  status: "PENDING", // "PENDING", "OPEN", "CLOSED"
  openedAt: null,
  closedAt: null,
  totalPlates: 0, // Prepared
  remainingPlates: 0, // Leftover
  consumedPlates: 0, // Consumed = Prepared - Leftover
  balancePlates: 0,
  openingPhoto: "",
  closingPhoto: "",
  notes: "",
  openingNotes: "",
  closingNotes: "",
  isEditingOpening: false,
});

const emptyShift1 = {
  BREAKFAST: createEmptyMeal(),
  LUNCH: createEmptyMeal(),
};

const emptyGeneral = {
  BREAKFAST: createEmptyMeal(),
  LUNCH: createEmptyMeal(),
};

const emptyShift2 = {
  SNACKS: createEmptyMeal(),
  DINNER: createEmptyMeal(),
};

const emptyShift3 = {
  SNACKS: createEmptyMeal(),
  DINNER: createEmptyMeal(),
};

const emptyVip = {
  BREAKFAST: createEmptyMeal(),
  LUNCH: createEmptyMeal(),
  SNACKS: createEmptyMeal(),
  DINNER: createEmptyMeal(),
};

export default function OperatorCountersPage() {
  const [currentUser, setCurrentUser] = useState(null);
  const [date, setDate] = useState("");
  // Tabs: "SHIFT_1", "GENERAL", "SHIFT_2", "SHIFT_3", "VIP"
  const [activeTab, setActiveTab] = useState("SHIFT_1");
  const [activeVipTab, setActiveVipTab] = useState("BREAKFAST");
  const [vipFilter, setVipFilter] = useState("ALL"); // "ALL", "CONSUMED", "BALANCE"
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingMeal, setSavingMeal] = useState("");
  const [feedback, setFeedback] = useState("");
  const [photoPreviewModal, setPhotoPreviewModal] = useState(null);

  // Counter Forms State
  const [shift1Forms, setShift1Forms] = useState(emptyShift1);
  const [generalForms, setGeneralForms] = useState(emptyGeneral);
  const [shift2Forms, setShift2Forms] = useState(emptyShift2);
  const [shift3Forms, setShift3Forms] = useState(emptyShift3);
  const [vipForms, setVipForms] = useState(emptyVip);

  useEffect(() => {
    setDate(new Date().toISOString().split("T")[0]);
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.user) setCurrentUser(d.user);
      })
      .catch(() => {});
  }, []);

  const fetchLogs = async () => {
    if (!date) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/counter-logs?date=${date}`, { cache: "no-store" });
      const json = await res.json();
      if (json.success) {
        setLogs(json.logs || []);

        const nextShift1 = {
          BREAKFAST: createEmptyMeal(),
          LUNCH: createEmptyMeal(),
        };
        const nextGeneral = {
          BREAKFAST: createEmptyMeal(),
          LUNCH: createEmptyMeal(),
        };
        const nextShift2 = {
          SNACKS: createEmptyMeal(),
          DINNER: createEmptyMeal(),
        };
        const nextShift3 = {
          SNACKS: createEmptyMeal(),
          DINNER: createEmptyMeal(),
        };
        const nextVip = {
          BREAKFAST: createEmptyMeal(),
          LUNCH: createEmptyMeal(),
          SNACKS: createEmptyMeal(),
          DINNER: createEmptyMeal(),
        };

        const extractPhotos = (log) => {
          let opening = log.openingPhoto || "";
          let closing = log.closingPhoto || "";

          if (!opening && log.photos && log.photos.length > 0) {
            const openP = log.photos.find(
              (p) =>
                p.caption?.toLowerCase().includes("open") ||
                p.subShift === "OPENING" ||
                p.subShift === "1ST_SHIFT"
            );
            opening = openP ? openP.url : log.photos[0]?.url || "";
          }

          if (!closing && log.photos && log.photos.length > 1) {
            const closeP = log.photos.find(
              (p) =>
                p.caption?.toLowerCase().includes("close") ||
                p.subShift === "CLOSING" ||
                p.subShift === "GENERAL"
            );
            closing = closeP ? closeP.url : log.photos[1]?.url || "";
          }

          return { opening, closing };
        };

        const hydrateMeal = (log) => {
          const { opening, closing } = extractPhotos(log);
          const total = Number(log.totalPlates || 0);
          const rem = Number(
            log.remainingPlates !== undefined ? log.remainingPlates : log.balancePlates || 0
          );
          const consumed = Number(
            log.consumedPlates !== undefined ? log.consumedPlates : Math.max(0, total - rem)
          );

          let st = log.status;
          if (!st) {
            if (closing || (log.consumedPlates > 0 && log.consumedPlates !== total)) st = "CLOSED";
            else if (opening || total > 0) st = "OPEN";
            else st = "PENDING";
          }

          return {
            status: st,
            openedAt: log.openedAt || (st !== "PENDING" ? log.createdAt : null),
            closedAt: log.closedAt || (st === "CLOSED" ? log.updatedAt : null),
            totalPlates: total,
            remainingPlates: rem,
            consumedPlates: consumed,
            balancePlates: rem,
            openingPhoto: opening,
            closingPhoto: closing,
            notes: log.notes || "",
            openingNotes: log.openingNotes || "",
            closingNotes: log.closingNotes || "",
            isEditingOpening: false,
          };
        };

        (json.logs || []).forEach((log) => {
          if (log.shift === "SHIFT_1" && nextShift1[log.mealType]) {
            nextShift1[log.mealType] = hydrateMeal(log);
          } else if (log.shift === "GENERAL" && nextGeneral[log.mealType]) {
            nextGeneral[log.mealType] = hydrateMeal(log);
          } else if (log.shift === "SHIFT_2" && nextShift2[log.mealType]) {
            nextShift2[log.mealType] = hydrateMeal(log);
          } else if (log.shift === "SHIFT_3" && nextShift3[log.mealType]) {
            nextShift3[log.mealType] = hydrateMeal(log);
          } else if (log.shift === "VIP" && nextVip[log.mealType]) {
            nextVip[log.mealType] = hydrateMeal(log);
          }
        });

        setShift1Forms(nextShift1);
        setGeneralForms(nextGeneral);
        setShift2Forms(nextShift2);
        setShift3Forms(nextShift3);
        setVipForms(nextVip);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [date]);

  // Handle Photo Upload
  const handlePhotoUpload = async (e, onUploaded) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body: formData });
      const data = await res.json();
      if (data.success && data.url) {
        onUploaded(data.url);
      }
    } catch (err) {
      console.error("Photo upload failed:", err);
    }
  };

  // 1. STAGE 1: OPEN COUNTER SUBMISSION
  const handleOpenMeal = async (shift, mealType, form) => {
    if (!form.openingPhoto) {
      alert("Please capture or upload the Counter Opening Photo first.");
      return;
    }
    if (!form.totalPlates || Number(form.totalPlates) <= 0) {
      alert("Please enter the Total Prepared Plates count.");
      return;
    }

    setSavingMeal(`${shift}_${mealType}_OPEN`);
    setFeedback("");
    try {
      const photos = [
        {
          url: form.openingPhoto,
          subShift: "OPENING",
          caption: `${shift} ${mealType} Opening Photo`,
        },
      ];

      const res = await fetch("/api/counter-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          shift,
          mealType,
          stage: "OPENING",
          openingPhoto: form.openingPhoto,
          totalPlates: Number(form.totalPlates),
          photos,
          notes: form.openingNotes || form.notes,
          loggedBy: currentUser?.name || "Operator 1",
        }),
      });

      const json = await res.json();
      if (json.success) {
        setFeedback(json.message || "Counter opened successfully! Notification sent to Admin.");
        await fetchLogs();
      } else {
        alert(json.error || "Failed to open counter");
      }
    } catch (e) {
      console.error(e);
      alert(e.message);
    } finally {
      setSavingMeal("");
    }
  };

  // 2. STAGE 2: CLOSE COUNTER SUBMISSION
  const handleCloseMeal = async (shift, mealType, form) => {
    if (!form.closingPhoto) {
      alert("Please capture or upload the Counter Closing Photo first.");
      return;
    }
    if (form.remainingPlates === undefined || form.remainingPlates === "") {
      alert("Please enter the Remaining / Leftover Plates count (or 0 if none).");
      return;
    }

    setSavingMeal(`${shift}_${mealType}_CLOSE`);
    setFeedback("");
    try {
      const photos = [
        {
          url: form.closingPhoto,
          subShift: "CLOSING",
          caption: `${shift} ${mealType} Closing Photo`,
        },
      ];

      const res = await fetch("/api/counter-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          shift,
          mealType,
          stage: "CLOSING",
          closingPhoto: form.closingPhoto,
          totalPlates: Number(form.totalPlates),
          remainingPlates: Number(form.remainingPlates),
          photos,
          notes: form.closingNotes || form.notes,
          loggedBy: currentUser?.name || "Operator 1",
        }),
      });

      const json = await res.json();
      if (json.success) {
        setFeedback(json.message || "Counter closed & reconciled successfully! Notification sent to Admin.");
        await fetchLogs();
      } else {
        alert(json.error || "Failed to close counter");
      }
    } catch (e) {
      console.error(e);
      alert(e.message);
    } finally {
      setSavingMeal("");
    }
  };

  const formatTime = (isoString) => {
    if (!isoString) return "";
    try {
      return new Date(isoString).toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    } catch (e) {
      return "";
    }
  };

  // REUSABLE 2-STAGE COUNTER CARD COMPONENT (WITHOUT READY/NOT READY)
  const renderCounterCard = ({
    shift,
    mealType,
    title,
    subtitle,
    badgeText,
    badgeColor = "text-indigo-600",
    form,
    setForm,
    isVip = false,
  }) => {
    const isSavingOpen = savingMeal === `${shift}_${mealType}_OPEN`;
    const isSavingClose = savingMeal === `${shift}_${mealType}_CLOSE`;

    const status = form.status || "PENDING";
    const isPending = status === "PENDING";
    const isOpen = status === "OPEN";
    const isClosed = status === "CLOSED";

    // Auto-calculate live consumed plates
    const preparedPlates = Math.max(0, Number(form.totalPlates || 0));
    const leftoverPlates = Math.max(0, Number(form.remainingPlates || 0));
    const liveConsumed = Math.max(0, preparedPlates - leftoverPlates);

    const updateField = (field, val) => {
      setForm((prev) => ({
        ...prev,
        [mealType]: {
          ...prev[mealType],
          [field]: val,
        },
      }));
    };

    return (
      <Card
        className={`p-6 space-y-5 shadow-xs transition-all ${
          isVip
            ? "border-amber-200/80 bg-gradient-to-b from-amber-50/20 via-white to-white"
            : shift === "GENERAL"
            ? "border-sky-200/80 bg-gradient-to-b from-sky-50/20 via-white to-white"
            : shift === "SHIFT_3"
            ? "border-indigo-100 bg-gradient-to-b from-indigo-50/20 via-white to-white"
            : "border-slate-200 bg-white"
        }`}
      >
        {/* CARD TOP HEADER: Meal Info + Live Status Badge (Ready/Not Ready Removed) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${badgeColor}`}>
                {isVip && <Crown className="w-3.5 h-3.5" />}
                {shift === "GENERAL" && <Sun className="w-3.5 h-3.5 text-amber-500" />}
                {badgeText}
              </span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 mt-0.5">{title}</h3>
            <p className="text-xs text-slate-500">{subtitle}</p>
          </div>

          {/* REAL-TIME 2-STAGE STATUS PILL */}
          <div>
            {isPending && (
              <Badge variant="outline" className="bg-slate-100 text-slate-700 border-slate-200 text-xs gap-1.5 py-1 px-3">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                <span>Awaiting Opening</span>
              </Badge>
            )}

            {isOpen && (
              <Badge className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs gap-1.5 py-1 px-3 font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Service Active • Opened {formatTime(form.openedAt)}</span>
              </Badge>
            )}

            {isClosed && (
              <Badge className="bg-indigo-50 text-indigo-800 border border-indigo-200 text-xs gap-1.5 py-1 px-3 font-bold">
                <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600" />
                <span>Service Closed • Reconciled {formatTime(form.closedAt)}</span>
              </Badge>
            )}
          </div>
        </div>

        {/* ========================================================================= */}
        {/* STAGE 1: COUNTER OPENING (SERVICE START)                                  */}
        {/* ========================================================================= */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-xs font-bold">
                1
              </span>
              <span>Stage 1: Counter Opening &amp; Prepared Plates</span>
            </span>

            {/* Status Indicator / Edit toggle for Stage 1 */}
            {isOpen || isClosed ? (
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                  <Check className="w-3 h-3" /> Opened &amp; Verified
                </span>
                <button
                  type="button"
                  onClick={() => updateField("isEditingOpening", !form.isEditingOpening)}
                  className="text-[10px] text-indigo-600 hover:text-indigo-800 font-semibold underline cursor-pointer"
                >
                  {form.isEditingOpening ? "Cancel Edit" : "Edit Prepared"}
                </button>
              </div>
            ) : (
              <span className="text-[10px] text-slate-400 font-medium">Service Start</span>
            )}
          </div>

          {/* Stage 1 Content: Active Form vs Compact Verified View */}
          {isPending || form.isEditingOpening ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* 1A. Opening Photo Proof Upload */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">
                    Counter Opening Photo Proof <span className="text-rose-500">*</span>
                  </label>
                  {form.openingPhoto ? (
                    <div className="relative aspect-video rounded-lg overflow-hidden border border-slate-200 shadow-2xs group">
                      <img src={form.openingPhoto} alt="Opening" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => updateField("openingPhoto", "")}
                        className="absolute top-1 right-1 p-1 bg-black/75 hover:bg-black text-white rounded text-[10px] font-bold cursor-pointer"
                        title="Remove and retake"
                      >
                        ✕
                      </button>
                      <button
                        type="button"
                        onClick={() => setPhotoPreviewModal(form.openingPhoto)}
                        className="absolute bottom-1 right-1 px-2 py-0.5 bg-black/70 hover:bg-black text-white text-[10px] rounded cursor-pointer"
                      >
                        Enlarge
                      </button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-emerald-300 hover:border-emerald-600 rounded-xl cursor-pointer bg-white transition group">
                      <Camera className="w-6 h-6 text-emerald-600 mb-1.5 group-hover:scale-110 transition-transform" />
                      <span className="text-xs font-bold text-slate-800">Capture Opening Photo</span>
                      <span className="text-[10px] text-slate-500 mt-0.5">Live food counter setup proof</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={(e) => handlePhotoUpload(e, (url) => updateField("openingPhoto", url))}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                {/* 1B. Total Prepared Plates Input */}
                <div className="space-y-1.5 flex flex-col justify-between">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block">
                      Total Prepared Plates (Cooked) <span className="text-rose-500">*</span>
                    </label>
                    <p className="text-[11px] text-slate-500 mb-1.5">Quantity cooked and loaded onto counter trays.</p>
                    <Input
                      type="number"
                      min="1"
                      placeholder="e.g. 500"
                      value={form.totalPlates || ""}
                      onChange={(e) => updateField("totalPlates", e.target.value)}
                      className="font-mono text-lg font-bold text-slate-900 bg-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-600">Opening Notes (Optional)</label>
                    <Input
                      type="text"
                      placeholder="e.g. Counter clean, trays heated"
                      value={form.openingNotes || ""}
                      onChange={(e) => updateField("openingNotes", e.target.value)}
                      className="text-xs bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Stage 1 CTA Button */}
              <Button
                type="button"
                onClick={() => handleOpenMeal(shift, mealType, form)}
                loading={isSavingOpen}
                disabled={isSavingOpen || !form.openingPhoto || !form.totalPlates}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer py-2"
              >
                <Check className="w-4 h-4 mr-2" />
                <span>
                  {form.isEditingOpening ? "Update Opening Plates" : "Open Counter & Submit Prepared Count"}
                </span>
              </Button>
            </div>
          ) : (
            /* Stage 1 Completed / Verified Compact Strip */
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/30 p-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {form.openingPhoto && (
                  <button
                    type="button"
                    onClick={() => setPhotoPreviewModal(form.openingPhoto)}
                    className="w-12 h-12 rounded-lg overflow-hidden border border-emerald-200 shrink-0 cursor-pointer shadow-2xs hover:opacity-90"
                  >
                    <img src={form.openingPhoto} alt="Opening Thumb" className="w-full h-full object-cover" />
                  </button>
                )}
                <div>
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <span>Opening Photo Verified</span>
                    <span className="text-[10px] text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded font-mono">
                      {formatTime(form.openedAt) || "Recorded"}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    Total Prepared: <span className="font-mono font-bold text-slate-900">{preparedPlates} plates</span>
                    {form.openingNotes && <span className="text-slate-400"> • {form.openingNotes}</span>}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="text-xs font-mono font-extrabold text-emerald-800 bg-emerald-100/80 px-2 py-1 rounded-lg">
                  {preparedPlates} Prepared
                </span>
              </div>
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* STAGE 2: COUNTER CLOSING (SERVICE END & RECONCILIATION)                    */}
        {/* ========================================================================= */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
                  isOpen ? "bg-indigo-600 text-white" : isClosed ? "bg-indigo-100 text-indigo-800" : "bg-slate-200 text-slate-500"
                }`}
              >
                2
              </span>
              <span>Stage 2: Counter Closing &amp; Plate Reconciliation</span>
            </span>

            {isClosed ? (
              <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-indigo-600" /> Reconciled
              </span>
            ) : isOpen ? (
              <span className="text-[10px] text-amber-700 font-bold bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                Action Required at Service Close
              </span>
            ) : (
              <span className="text-[10px] text-slate-400">Locked until opened</span>
            )}
          </div>

          {/* State 1: Locked because Stage 1 is not submitted yet */}
          {isPending && (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center space-y-1.5 opacity-70">
              <Lock className="w-5 h-5 text-slate-400 mx-auto" />
              <p className="text-xs font-bold text-slate-700">Service Closing Stage Locked</p>
              <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                Upload the counter opening photo and submit prepared plates in Stage 1 above. The closing stage will unlock automatically.
              </p>
            </div>
          )}

          {/* State 2: Active Closing Form (When Counter is Open) */}
          {isOpen && (
            <div className="rounded-xl border-2 border-indigo-200 bg-indigo-50/30 p-4 space-y-4 shadow-2xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* 2A. Closing Photo Proof Upload */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">
                    Counter Closing Photo Proof <span className="text-rose-500">*</span>
                  </label>
                  {form.closingPhoto ? (
                    <div className="relative aspect-video rounded-lg overflow-hidden border border-slate-200 shadow-2xs">
                      <img src={form.closingPhoto} alt="Closing" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => updateField("closingPhoto", "")}
                        className="absolute top-1 right-1 p-1 bg-black/75 hover:bg-black text-white rounded text-[10px] font-bold cursor-pointer"
                        title="Remove and retake"
                      >
                        ✕
                      </button>
                      <button
                        type="button"
                        onClick={() => setPhotoPreviewModal(form.closingPhoto)}
                        className="absolute bottom-1 right-1 px-2 py-0.5 bg-black/70 hover:bg-black text-white text-[10px] rounded cursor-pointer"
                      >
                        Enlarge
                      </button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-indigo-300 hover:border-indigo-600 rounded-xl cursor-pointer bg-white transition group">
                      <Camera className="w-6 h-6 text-indigo-600 mb-1.5 group-hover:scale-110 transition-transform" />
                      <span className="text-xs font-bold text-slate-800">Capture Closing Photo</span>
                      <span className="text-[10px] text-slate-500 mt-0.5">End of meal / cleanup proof</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={(e) => handlePhotoUpload(e, (url) => updateField("closingPhoto", url))}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                {/* 2B. Remaining Leftover Plates Input */}
                <div className="space-y-1.5 flex flex-col justify-between">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block">
                      Remaining / Leftover Plates <span className="text-rose-500">*</span>
                    </label>
                    <p className="text-[11px] text-slate-500 mb-1.5">
                      Unused food plates left in tray (enter 0 if all consumed).
                    </p>
                    <Input
                      type="number"
                      min="0"
                      placeholder="0"
                      value={form.remainingPlates}
                      onChange={(e) => updateField("remainingPlates", e.target.value)}
                      className="font-mono text-lg font-bold text-indigo-900 bg-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-600">Closing Notes (Optional)</label>
                    <Input
                      type="text"
                      placeholder="e.g. Service finished on schedule"
                      value={form.closingNotes || ""}
                      onChange={(e) => updateField("closingNotes", e.target.value)}
                      className="text-xs bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* REAL-TIME AUTO-CALCULATED RECONCILIATION SUMMARY BOX */}
              <div className="rounded-xl bg-white border border-indigo-200 p-3 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center justify-between">
                  <span>Automatic Plate Reconciliation</span>
                  <span className="text-indigo-600 font-mono text-[10px]">Zero Manual Math</span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center pt-1">
                  <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="text-[10px] text-slate-500">Prepared</div>
                    <div className="text-base font-extrabold text-slate-800 font-mono">{preparedPlates}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-amber-50 border border-amber-100">
                    <div className="text-[10px] text-amber-700">Remaining</div>
                    <div className="text-base font-extrabold text-amber-900 font-mono">{leftoverPlates}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200">
                    <div className="text-[10px] text-emerald-700 font-semibold">Auto Consumed</div>
                    <div className="text-base font-extrabold text-emerald-700 font-mono">{liveConsumed}</div>
                  </div>
                </div>
              </div>

              {/* Stage 2 CTA Button */}
              <Button
                type="button"
                onClick={() => handleCloseMeal(shift, mealType, form)}
                loading={isSavingClose}
                disabled={isSavingClose || !form.closingPhoto}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer py-2"
              >
                <Save className="w-4 h-4 mr-2" />
                <span>Close Counter &amp; Reconcile Service</span>
              </Button>
            </div>
          )}

          {/* State 3: Completed & Reconciled View */}
          {isClosed && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/20 p-4 space-y-3">
              {/* Dual Photo Strip: Opening & Closing Live Proof */}
              <div className="grid grid-cols-2 gap-3">
                {form.openingPhoto && (
                  <div className="space-y-1 text-center">
                    <button
                      type="button"
                      onClick={() => setPhotoPreviewModal(form.openingPhoto)}
                      className="w-full aspect-video rounded-lg overflow-hidden border border-emerald-200 shadow-2xs hover:opacity-90 cursor-pointer block"
                    >
                      <img src={form.openingPhoto} alt="Opening Proof" className="w-full h-full object-cover" />
                    </button>
                    <span className="text-[10px] font-bold text-emerald-800 flex items-center justify-center gap-1">
                      <Camera className="w-3 h-3" /> Opening Proof
                    </span>
                  </div>
                )}

                {form.closingPhoto && (
                  <div className="space-y-1 text-center">
                    <button
                      type="button"
                      onClick={() => setPhotoPreviewModal(form.closingPhoto)}
                      className="w-full aspect-video rounded-lg overflow-hidden border border-indigo-200 shadow-2xs hover:opacity-90 cursor-pointer block"
                    >
                      <img src={form.closingPhoto} alt="Closing Proof" className="w-full h-full object-cover" />
                    </button>
                    <span className="text-[10px] font-bold text-indigo-800 flex items-center justify-center gap-1">
                      <Camera className="w-3 h-3" /> Closing Proof
                    </span>
                  </div>
                )}
              </div>

              {/* Final Reconciled Stats */}
              <div className="grid grid-cols-3 gap-2 text-center p-2 rounded-xl bg-white border border-slate-200 text-xs">
                <div>
                  <div className="text-[10px] text-slate-400">Total Prepared</div>
                  <div className="font-mono font-bold text-slate-800 text-sm">{preparedPlates}</div>
                </div>
                <div>
                  <div className="text-[10px] text-emerald-600 font-semibold">Net Consumed</div>
                  <div className="font-mono font-bold text-emerald-700 text-sm">{form.consumedPlates}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Leftover Balance</div>
                  <div className="font-mono font-bold text-indigo-600 text-sm">{form.remainingPlates}</div>
                </div>
              </div>

              {/* Edit Closing Action */}
              <div className="flex items-center justify-between text-[11px] pt-1">
                <span className="text-slate-500">
                  Closed at {formatTime(form.closedAt)} • Verified by {currentUser?.name || "Operator 1"}
                </span>
                <button
                  type="button"
                  onClick={() => updateField("status", "OPEN")}
                  className="text-indigo-600 hover:text-indigo-800 font-semibold underline cursor-pointer"
                >
                  Adjust Closing Count
                </button>
              </div>
            </div>
          )}
        </div>
      </Card>
    );
  };

  if (currentUser && ["OPERATOR_2", "OPERATOR_3", "OT_SUPERVISOR"].includes(currentUser.role?.code)) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-white border border-slate-200 rounded-2xl shadow-xs text-center space-y-4">
        <div className="w-12 h-12 bg-amber-50 text-amber-700 rounded-2xl flex items-center justify-center mx-auto">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Operator 1 Module Restricted</h2>
        <p className="text-xs text-slate-600">
          Meal counter setups and plate counts are managed exclusively by <b>Operator 1</b>.
          You are currently signed in as <b>{currentUser.name} ({currentUser.role?.name})</b>.
        </p>
        <Link
          href={
            currentUser.role?.code === "OPERATOR_2"
              ? "/operator/checksheets"
              : currentUser.role?.code === "OPERATOR_3"
              ? "/operator/tea-delivery"
              : "/operator/overtime"
          }
        >
          <Button className="mt-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs">
            Go to Your Assigned Workspace →
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-sans">
      {/* 1. TOP HEADER & TELEMETRY STRIP */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Food Service &amp; Dining
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
              2-Stage Workflow (Opening ➔ Closing)
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2 flex items-center gap-2.5">
            <UtensilsCrossed className="w-7 h-7 text-indigo-600" />
            Counter Service Readiness &amp; Plate Audits
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Capture live opening photo and prepared plates at service start, followed by closing photo and automatic leftover reconciliation at service end.
          </p>
        </div>

        {/* Date Selector & Refresh */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="flex-1 sm:w-40 text-xs font-medium"
          />
          <button
            onClick={fetchLogs}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-slate-900 transition cursor-pointer shrink-0"
            title="Refresh Counter Logs"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#0052CC]" : ""}`} />
          </button>
        </div>
      </div>

      {/* FEEDBACK BANNER */}
      {feedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 flex items-center justify-between text-xs text-emerald-800 animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span className="font-semibold">{feedback}</span>
          </div>
          <button onClick={() => setFeedback("")} className="text-emerald-700 font-bold hover:underline cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* 2. TOP TABS SWITCHER: 5 DEDICATED SEPARATE TABS */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto no-scrollbar whitespace-nowrap w-full min-w-0">
        {/* TAB 1: SHIFT 1 */}
        <button
          onClick={() => setActiveTab("SHIFT_1")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            activeTab === "SHIFT_1"
              ? "bg-indigo-600 text-white shadow-xs ring-2 ring-indigo-200"
              : "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-slate-200"
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Shift 1 (Breakfast &amp; Lunch)</span>
        </button>

        {/* TAB 2: GENERAL SHIFT */}
        <button
          onClick={() => setActiveTab("GENERAL")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            activeTab === "GENERAL"
              ? "bg-sky-600 text-white shadow-xs ring-2 ring-sky-200"
              : "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-slate-200"
          }`}
        >
          <Sun className="w-4 h-4 text-amber-300" />
          <span>General Shift (Breakfast &amp; Lunch)</span>
        </button>

        {/* TAB 3: SHIFT 2 */}
        <button
          onClick={() => setActiveTab("SHIFT_2")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            activeTab === "SHIFT_2"
              ? "bg-indigo-600 text-white shadow-xs ring-2 ring-indigo-200"
              : "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-slate-200"
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Shift 2 (Snacks &amp; Dinner)</span>
        </button>

        {/* TAB 4: SHIFT 3 */}
        <button
          onClick={() => setActiveTab("SHIFT_3")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            activeTab === "SHIFT_3"
              ? "bg-indigo-600 text-white shadow-xs ring-2 ring-indigo-200"
              : "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-slate-200"
          }`}
        >
          <Moon className="w-4 h-4 text-indigo-300" />
          <span>Shift 3 (Night Snacks &amp; Dinner)</span>
        </button>

        {/* TAB 5: VIP DINING SUITE */}
        <button
          onClick={() => setActiveTab("VIP")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            activeTab === "VIP"
              ? "bg-amber-600 text-white shadow-xs ring-2 ring-amber-200"
              : "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-slate-200"
          }`}
        >
          <Crown className="w-4 h-4 text-amber-300" />
          <span>VIP Dining Suite (4 Meals)</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* VIEW 1: FIRST SHIFT (BREAKFAST & LUNCH)                                    */}
      {/* ========================================================================= */}
      {activeTab === "SHIFT_1" && (
        <div className="space-y-4">
          <div className="bg-indigo-50/50 border border-indigo-100 rounded-xl p-3 flex items-center justify-between text-xs text-indigo-900">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-600" />
              <span className="font-bold">First Shift Operations (06:00 - 14:00)</span>
              <span className="text-slate-500">• Breakfast Service (07:30 - 09:30) &amp; Lunch Service (11:30 - 13:30)</span>
            </div>
            <span className="text-[11px] font-semibold text-indigo-700 bg-white px-2 py-0.5 rounded border border-indigo-200">
              Stage 1: Open ➔ Stage 2: Close
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {renderCounterCard({
              shift: "SHIFT_1",
              mealType: "BREAKFAST",
              title: "Shift 1 Breakfast Counter",
              subtitle: "Morning Service (Opening & Closing Live Proof)",
              badgeText: "Shift 1 • Breakfast",
              badgeColor: "text-indigo-600",
              form: shift1Forms.BREAKFAST,
              setForm: setShift1Forms,
            })}

            {renderCounterCard({
              shift: "SHIFT_1",
              mealType: "LUNCH",
              title: "Shift 1 Lunch Counter",
              subtitle: "Afternoon Meal Service (Opening & Closing Live Proof)",
              badgeText: "Shift 1 • Lunch",
              badgeColor: "text-indigo-600",
              form: shift1Forms.LUNCH,
              setForm: setShift1Forms,
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 2: GENERAL SHIFT (BREAKFAST & LUNCH)                                  */}
      {/* ========================================================================= */}
      {activeTab === "GENERAL" && (
        <div className="space-y-4">
          <div className="bg-sky-50/40 border border-sky-200/80 rounded-xl p-3 flex items-center justify-between text-xs text-sky-950">
            <div className="flex items-center gap-2">
              <Sun className="w-4 h-4 text-amber-500" />
              <span className="font-bold">General Shift Operations (08:30 - 17:00)</span>
              <span className="text-slate-500">• Office &amp; Staff Breakfast &amp; Lunch Service</span>
            </div>
            <span className="text-[11px] font-semibold text-sky-800 bg-white px-2 py-0.5 rounded border border-sky-200">
              Stage 1: Open ➔ Stage 2: Close
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {renderCounterCard({
              shift: "GENERAL",
              mealType: "BREAKFAST",
              title: "General Shift Breakfast Counter",
              subtitle: "General Shift Service (Opening & Closing Live Proof)",
              badgeText: "General Shift • Breakfast",
              badgeColor: "text-sky-700",
              form: generalForms.BREAKFAST,
              setForm: setGeneralForms,
            })}

            {renderCounterCard({
              shift: "GENERAL",
              mealType: "LUNCH",
              title: "General Shift Lunch Counter",
              subtitle: "General Shift Service (Opening & Closing Live Proof)",
              badgeText: "General Shift • Lunch",
              badgeColor: "text-sky-700",
              form: generalForms.LUNCH,
              setForm: setGeneralForms,
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 3: SHIFT 2 (SNACKS & DINNER)                                          */}
      {/* ========================================================================= */}
      {activeTab === "SHIFT_2" && (
        <div className="space-y-4">
          <div className="bg-amber-50/40 border border-amber-200/80 rounded-xl p-3 flex items-center justify-between text-xs text-amber-950">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-amber-600" />
              <span className="font-bold">Shift 2 Afternoon Operations (14:00 - 22:00)</span>
              <span className="text-slate-500">• Afternoon Snacks (16:00 - 17:30) &amp; Evening Dinner (19:30 - 21:30)</span>
            </div>
            <span className="text-[11px] font-semibold text-amber-800 bg-white px-2 py-0.5 rounded border border-amber-200">
              Stage 1: Open ➔ Stage 2: Close
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {renderCounterCard({
              shift: "SHIFT_2",
              mealType: "SNACKS",
              title: "Shift 2 Snacks Counter",
              subtitle: "Afternoon Refreshment Service (Opening & Closing)",
              badgeText: "Shift 2 • Snacks",
              badgeColor: "text-amber-700",
              form: shift2Forms.SNACKS,
              setForm: setShift2Forms,
            })}

            {renderCounterCard({
              shift: "SHIFT_2",
              mealType: "DINNER",
              title: "Shift 2 Dinner Counter",
              subtitle: "Evening Service (Opening & Closing)",
              badgeText: "Shift 2 • Dinner",
              badgeColor: "text-indigo-600",
              form: shift2Forms.DINNER,
              setForm: setShift2Forms,
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 4: SHIFT 3 (NIGHT SNACKS & DINNER)                                    */}
      {/* ========================================================================= */}
      {activeTab === "SHIFT_3" && (
        <div className="space-y-4">
          <div className="bg-indigo-950/10 border border-indigo-200 rounded-xl p-3 flex items-center justify-between text-xs text-indigo-950">
            <div className="flex items-center gap-2">
              <Moon className="w-4 h-4 text-indigo-700" />
              <span className="font-bold">Shift 3 Night Operations (22:00 - 06:00)</span>
              <span className="text-slate-500">• Night Shift Production Refreshments &amp; Midnight Dinner Service</span>
            </div>
            <span className="text-[11px] font-semibold text-indigo-800 bg-white px-2 py-0.5 rounded border border-indigo-200">
              Stage 1: Open ➔ Stage 2: Close
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {renderCounterCard({
              shift: "SHIFT_3",
              mealType: "SNACKS",
              title: "Shift 3 Night Snacks Counter",
              subtitle: "Night Shift Refreshments (Opening & Closing)",
              badgeText: "Shift 3 • Night Snacks",
              badgeColor: "text-indigo-600",
              form: shift3Forms.SNACKS,
              setForm: setShift3Forms,
            })}

            {renderCounterCard({
              shift: "SHIFT_3",
              mealType: "DINNER",
              title: "Shift 3 Night Dinner Counter",
              subtitle: "Late Night Dinner (Opening & Closing)",
              badgeText: "Shift 3 • Night Dinner",
              badgeColor: "text-indigo-600",
              form: shift3Forms.DINNER,
              setForm: setShift3Forms,
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 5: VIP DINING SUITE (4 MEALS)                                         */}
      {/* ========================================================================= */}
      {activeTab === "VIP" && (
        <div className="space-y-6">
          {/* VIP EXECUTIVE SUMMARY HEADER */}
          {(() => {
            const meals = ["BREAKFAST", "LUNCH", "SNACKS", "DINNER"];
            const totalPrepared = meals.reduce((sum, m) => sum + Number(vipForms[m]?.totalPlates || 0), 0);
            const totalConsumed = meals.reduce((sum, m) => sum + Number(vipForms[m]?.consumedPlates || 0), 0);
            const totalBalance = Math.max(0, totalPrepared - totalConsumed);
            const openCount = meals.filter((m) => vipForms[m]?.status === "OPEN" || vipForms[m]?.status === "CLOSED").length;

            return (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-gradient-to-br from-amber-500/10 to-amber-500/5 border border-amber-200/80 rounded-2xl p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">VIP Prepared</span>
                    <Crown className="w-4 h-4 text-amber-600" />
                  </div>
                  <div className="text-2xl font-extrabold text-amber-950 font-mono mt-1">{totalPrepared}</div>
                  <p className="text-[10px] text-amber-700/80 mt-0.5">Plates across 4 meals</p>
                </div>

                <div className="bg-gradient-to-br from-emerald-500/10 to-emerald-500/5 border border-emerald-200/80 rounded-2xl p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">VIP Consumed</span>
                    <Utensils className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-2xl font-extrabold text-emerald-950 font-mono mt-1">{totalConsumed}</div>
                  <p className="text-[10px] text-emerald-700/80 mt-0.5">Plates consumed today</p>
                </div>

                <div className="bg-gradient-to-br from-indigo-500/10 to-indigo-500/5 border border-indigo-200/80 rounded-2xl p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">VIP Leftover</span>
                    <Sparkles className="w-4 h-4 text-indigo-600" />
                  </div>
                  <div className="text-2xl font-extrabold text-indigo-950 font-mono mt-1">{totalBalance}</div>
                  <p className="text-[10px] text-indigo-700/80 mt-0.5">Plates remaining</p>
                </div>

                <div className="bg-gradient-to-br from-purple-500/10 to-purple-500/5 border border-purple-200/80 rounded-2xl p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-purple-700">Active Services</span>
                    <UtensilsCrossed className="w-4 h-4 text-purple-600" />
                  </div>
                  <div className="text-2xl font-extrabold text-purple-950 font-mono mt-1">{openCount} / 4</div>
                  <p className="text-[10px] text-purple-700/80 mt-0.5">Meals logged today</p>
                </div>
              </div>
            );
          })()}

          {/* 4 MEAL TABS INSIDE VIP */}
          <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar whitespace-nowrap shrink-0">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider px-2">Meal Selection:</span>
              {["BREAKFAST", "LUNCH", "SNACKS", "DINNER"].map((m) => (
                <button
                  key={m}
                  onClick={() => setActiveVipTab(m)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    activeVipTab === m
                      ? "bg-amber-600 text-white shadow-xs"
                      : "bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200"
                  }`}
                >
                  {m === "BREAKFAST" ? "Breakfast" : m === "LUNCH" ? "Lunch" : m === "SNACKS" ? "Snacks" : "Dinner"}
                </button>
              ))}
            </div>

            {/* VIP Filter: ALL, CONSUMED, BALANCE */}
            <div className="flex items-center gap-1.5 text-xs">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-slate-500 font-medium">Filter View:</span>
              {["ALL", "CONSUMED", "BALANCE"].map((f) => (
                <button
                  key={f}
                  onClick={() => setVipFilter(f)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                    vipFilter === f
                      ? "bg-slate-900 text-white"
                      : "bg-white text-slate-600 hover:text-slate-900 border border-slate-200"
                  }`}
                >
                  {f === "ALL" ? "All" : f === "CONSUMED" ? "Consumed Only" : "Balance Only"}
                </button>
              ))}
            </div>
          </div>

          {/* Render Active VIP Meal Card */}
          {renderCounterCard({
            shift: "VIP",
            mealType: activeVipTab,
            title: `VIP Suite ${activeVipTab.charAt(0) + activeVipTab.slice(1).toLowerCase()} Service`,
            subtitle: "Executive Suite Service (2-Stage Opening ➔ Closing Flow)",
            badgeText: `VIP Suite • ${activeVipTab}`,
            badgeColor: "text-amber-700",
            form: vipForms[activeVipTab],
            setForm: setVipForms,
            isVip: true,
          })}
        </div>
      )}

      {/* PHOTO PREVIEW MODAL */}
      {photoPreviewModal && (
        <div
          onClick={() => setPhotoPreviewModal(null)}
          className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 backdrop-blur-xs cursor-pointer"
        >
          <div className="relative max-w-3xl w-full bg-black rounded-2xl overflow-hidden shadow-2xl">
            <button
              onClick={() => setPhotoPreviewModal(null)}
              className="absolute top-3 right-3 p-2 bg-black/80 hover:bg-black text-white rounded-full text-xs font-bold z-10"
            >
              <X className="w-4 h-4" />
            </button>
            <img src={photoPreviewModal} alt="Preview" className="w-full h-auto max-h-[85vh] object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
