"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Clock,
  CheckCircle2,
  Camera,
  Save,
  Check,
  UtensilsCrossed,
  Sparkles,
  ShieldCheck,
  Crown,
  RefreshCw,
  Moon,
  Sun,
  Lock,
  Layers,
  Utensils,
  X,
  Calendar,
  AlertCircle,
  Maximize2,
  Edit2,
} from "lucide-react";
import { uploadEvidencePhoto } from "@/lib/image-upload";
import {
  UploadSpinner,
  UploadSuccessBadge,
  getUploadStageText,
} from "@/components/PhotoUploadStatus";
import { useISTDateState } from "@/hooks/useIstDate";
import { HistoricalDateBanner } from "@/components/DateFilterControl";

const createEmptyMeal = () => ({
  status: "PENDING", // "PENDING", "OPEN", "CLOSED"
  openedAt: null,
  closedAt: null,
  totalPlates: 0,
  remainingPlates: 0,
  consumedPlates: 0,
  balancePlates: 0,
  openingPhoto: "",
  closingPhoto: "",
  notes: "",
  openingNotes: "",
  closingNotes: "",
  isEditingOpening: false,
});

const createInitialShiftForms = () => ({
  SHIFT_1: {
    BREAKFAST: createEmptyMeal(),
    LUNCH: createEmptyMeal(),
  },
  GENERAL: {
    BREAKFAST: createEmptyMeal(),
    LUNCH: createEmptyMeal(),
  },
  SHIFT_2: {
    SNACKS: createEmptyMeal(),
    DINNER: createEmptyMeal(),
  },
  SHIFT_3: {
    SNACKS: createEmptyMeal(),
    DINNER: createEmptyMeal(),
  },
  VIP: {
    BREAKFAST: createEmptyMeal(),
    LUNCH: createEmptyMeal(),
    SNACKS: createEmptyMeal(),
    DINNER: createEmptyMeal(),
  },
});

const SHIFT_TABS = [
  { key: "SHIFT_1", shortLabel: "Shift 1", icon: Clock },
  { key: "GENERAL", shortLabel: "General", icon: Sun },
  { key: "SHIFT_2", shortLabel: "Shift 2", icon: Layers },
  { key: "SHIFT_3", shortLabel: "Shift 3", icon: Moon },
  { key: "VIP", shortLabel: "VIP Suite", icon: Crown },
];

const SHIFT_META = {
  SHIFT_1: {
    title: "First Shift",
    window: "06:30 – 15:30",
    schedule: "Breakfast 07:30 • Lunch 12:00",
    icon: Clock,
    iconTone: "bg-blue-100 text-brand",
    meals: [
      { mealType: "BREAKFAST", title: "Breakfast Counter", subtitle: "Morning Service (07:30 – 09:30)", badge: "Shift 1 • Breakfast" },
      { mealType: "LUNCH", title: "Lunch Counter", subtitle: "Afternoon Meal Service (12:00 – 14:30)", badge: "Shift 1 • Lunch" },
    ],
  },
  GENERAL: {
    title: "General Shift",
    window: "08:00 – 17:00",
    schedule: "Office Breakfast • Staff Lunch",
    icon: Sun,
    iconTone: "bg-amber-100 text-amber-700",
    meals: [
      { mealType: "BREAKFAST", title: "Breakfast Counter", subtitle: "General Staff Morning Service", badge: "General • Breakfast" },
      { mealType: "LUNCH", title: "Lunch Counter", subtitle: "General Staff Afternoon Service", badge: "General • Lunch" },
    ],
  },
  SHIFT_2: {
    title: "2nd Shift",
    window: "15:30 – 00:30",
    schedule: "Snacks 16:30 • Dinner 20:00",
    icon: Layers,
    iconTone: "bg-sky-100 text-sky-700",
    meals: [
      { mealType: "SNACKS", title: "Snacks Counter", subtitle: "Afternoon Refreshment (16:30 – 18:00)", badge: "Shift 2 • Snacks" },
      { mealType: "DINNER", title: "Dinner Counter", subtitle: "Evening Meal Service (20:00 – 22:30)", badge: "Shift 2 • Dinner" },
    ],
  },
  SHIFT_3: {
    title: "3rd Shift",
    window: "00:30 – 06:00",
    schedule: "Night Snacks • Late Night Meal",
    icon: Moon,
    iconTone: "bg-slate-200 text-navy",
    meals: [
      { mealType: "SNACKS", title: "Night Snacks Counter", subtitle: "Night Shift Refreshments (00:30 – 02:30)", badge: "Shift 3 • Night Snacks" },
      { mealType: "DINNER", title: "Night Dinner Counter", subtitle: "Late Night Meal Service (02:30 – 05:30)", badge: "Shift 3 • Night Dinner" },
    ],
  },
};

const VIP_MEALS = [
  { key: "BREAKFAST", label: "Breakfast" },
  { key: "LUNCH", label: "Lunch" },
  { key: "SNACKS", label: "Snacks" },
  { key: "DINNER", label: "Dinner" },
];

function extractPhotos(log) {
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
}

function hydrateMeal(log) {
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
}

function formatTime(isoString) {
  if (!isoString) return "";
  try {
    return new Date(isoString).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return "";
  }
}

export default function OperatorCountersPage() {
  const {
    selectedDate: date,
    setSelectedDate: setDate,
    todayStr,
    goToToday,
  } = useISTDateState();
  const [currentUser, setCurrentUser] = useState(null);
  const [activeTab, setActiveTab] = useState("SHIFT_1");
  const [activeVipTab, setActiveVipTab] = useState("BREAKFAST");
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingMeal, setSavingMeal] = useState("");
  const [uploadingSlot, setUploadingSlot] = useState("");
  const [uploadStage, setUploadStage] = useState("uploading");
  const [uploadedMetaBySlot, setUploadedMetaBySlot] = useState({});
  const [feedback, setFeedback] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [photoPreviewModal, setPhotoPreviewModal] = useState(null);
  const [formsByShift, setFormsByShift] = useState(createInitialShiftForms);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.user) setCurrentUser(d.user);
      })
      .catch(() => {});
  }, []);

  const showSuccess = (msg) => {
    setErrorMsg("");
    setFeedback(msg);
    setTimeout(() => setFeedback(""), 5000);
  };

  const showError = (msg) => {
    setFeedback("");
    setErrorMsg(msg);
    setTimeout(() => setErrorMsg(""), 6000);
  };

  const fetchLogs = async () => {
    if (!date) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/counter-logs?date=${date}`, { cache: "no-store" });
      const json = await res.json();
      if (json.success) {
        setLogs(json.logs || []);
        const nextForms = createInitialShiftForms();

        (json.logs || []).forEach((log) => {
          if (nextForms[log.shift] && nextForms[log.shift][log.mealType]) {
            nextForms[log.shift][log.mealType] = hydrateMeal(log);
          }
        });

        setFormsByShift(nextForms);
      }
    } catch (e) {
      console.error(e);
      showError("Unable to load counter logs. Pull to refresh.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [date]);

  const updateMealField = (shift, mealType, field, val) => {
    setFormsByShift((prev) => ({
      ...prev,
      [shift]: {
        ...prev[shift],
        [mealType]: {
          ...prev[shift][mealType],
          [field]: val,
        },
      },
    }));
  };

  const handlePhotoUpload = async (e, slotKey, onUploaded) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSlot(slotKey);
    setUploadStage("compressing");
    setErrorMsg("");
    try {
      const data = await uploadEvidencePhoto(file, {
        onStage: (stage) => setUploadStage(stage),
      });
      setUploadedMetaBySlot((prev) => ({
        ...prev,
        [slotKey]: {
          sizeKb: data.sizeKb,
          savedPercent: data.savedPercent,
        },
      }));
      onUploaded(data.url);
    } catch (err) {
      console.error("Photo upload failed:", err);
      showError(err.message || "Network error while uploading photo.");
    } finally {
      setUploadingSlot("");
      e.target.value = "";
    }
  };

  const handleOpenMeal = async (shift, mealType, form) => {
    if (!form.openingPhoto) {
      showError("Please capture the Counter Opening Photo first.");
      return;
    }
    if (!form.totalPlates || Number(form.totalPlates) <= 0) {
      showError("Please enter a valid Total Prepared Plates count.");
      return;
    }

    setSavingMeal(`${shift}_${mealType}_OPEN`);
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
        showSuccess(json.message || "Counter opened and prepared count logged.");
        await fetchLogs();
      } else {
        showError(json.error || "Failed to open counter.");
      }
    } catch (e) {
      console.error(e);
      showError(e.message || "Error opening counter.");
    } finally {
      setSavingMeal("");
    }
  };

  const handleCloseMeal = async (shift, mealType, form) => {
    if (!form.closingPhoto) {
      showError("Please capture the Counter Closing Photo first.");
      return;
    }
    if (form.remainingPlates === undefined || form.remainingPlates === "") {
      showError("Please enter Remaining / Leftover Plates (0 if empty).");
      return;
    }

    setSavingMeal(`${shift}_${mealType}_CLOSE`);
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
        showSuccess(json.message || "Counter closed and plates reconciled.");
        await fetchLogs();
      } else {
        showError(json.error || "Failed to close counter.");
      }
    } catch (e) {
      console.error(e);
      showError(e.message || "Error closing counter.");
    } finally {
      setSavingMeal("");
    }
  };

  const shiftStats = useMemo(() => {
    const out = {};
    Object.keys(formsByShift).forEach((shiftKey) => {
      const mealList = Object.values(formsByShift[shiftKey] || {});
      const total = mealList.length;
      const closed = mealList.filter((m) => m.status === "CLOSED").length;
      const open = mealList.filter((m) => m.status === "OPEN").length;
      out[shiftKey] = { total, closed, open, activeOrClosed: open + closed };
    });
    return out;
  }, [formsByShift]);

  const vipSummary = useMemo(() => {
    const meals = ["BREAKFAST", "LUNCH", "SNACKS", "DINNER"];
    const vip = formsByShift.VIP || {};
    const totalPrepared = meals.reduce((sum, m) => sum + Number(vip[m]?.totalPlates || 0), 0);
    const totalConsumed = meals.reduce((sum, m) => sum + Number(vip[m]?.consumedPlates || 0), 0);
    const totalBalance = Math.max(0, totalPrepared - totalConsumed);
    const openCount = meals.filter(
      (m) => vip[m]?.status === "OPEN" || vip[m]?.status === "CLOSED"
    ).length;
    return { totalPrepared, totalConsumed, totalBalance, openCount };
  }, [formsByShift]);

  const renderPhotoBox = ({ photoUrl, slotKey, altText, emptyLabel, emptyHint, tone, onRemove, onUpload }) => {
    const isUploading = uploadingSlot === slotKey;
    const uploadMeta = uploadedMetaBySlot[slotKey];
    if (photoUrl) {
      return (
        <div className="space-y-1.5">
          <div className="relative aspect-video rounded-xl overflow-hidden border border-emerald-200 bg-slate-100 shadow-2xs">
            <img src={photoUrl} alt={altText} className="w-full h-full object-cover" />
            <div className="absolute top-2 left-2">
              <UploadSuccessBadge overlay sizeKb={uploadMeta?.sizeKb} />
            </div>
            {onRemove && (
              <button
                type="button"
                onClick={() => {
                  setUploadedMetaBySlot((prev) => {
                    const next = { ...prev };
                    delete next[slotKey];
                    return next;
                  });
                  onRemove();
                }}
                aria-label="Remove photo"
                className="absolute top-2 right-2 w-7 h-7 bg-black/75 hover:bg-black text-white rounded-full flex items-center justify-center cursor-pointer transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setPhotoPreviewModal(photoUrl)}
              className="absolute bottom-2 right-2 px-2.5 py-1 bg-black/75 hover:bg-black text-white text-[10px] font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer transition"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Preview</span>
            </button>
          </div>
          {uploadMeta && (
            <UploadSuccessBadge
              sizeKb={uploadMeta.sizeKb}
              savedPercent={uploadMeta.savedPercent}
            />
          )}
        </div>
      );
    }

    const borderTone =
      tone === "cobalt"
        ? "border-blue-300 hover:border-brand bg-blue-50/30"
        : "border-emerald-300 hover:border-emerald-600 bg-emerald-50/30";
    const iconTone =
      tone === "cobalt" ? "bg-blue-100 text-brand" : "bg-emerald-100 text-emerald-700";

    return (
      <label
        className={`flex items-center gap-3 p-3.5 border-2 border-dashed rounded-xl bg-white transition ${
          isUploading
            ? "border-indigo-400 bg-indigo-50/40 cursor-wait"
            : `cursor-pointer active:scale-[0.99] ${borderTone}`
        }`}
      >
        <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconTone}`}>
          {isUploading ? (
            <UploadSpinner size="default" />
          ) : (
            <Camera className="w-5 h-5" />
          )}
        </span>
        <div className="min-w-0">
          <span className="text-xs font-bold text-slate-900 block">
            {isUploading ? getUploadStageText(uploadStage) : emptyLabel}
          </span>
          <span className="text-[11px] text-slate-500 block truncate">
            {isUploading ? "Auto-compressing for faster mobile upload" : emptyHint}
          </span>
        </div>
        <input
          type="file"
          accept="image/*"
          capture="environment"
          disabled={isUploading}
          onChange={(e) => handlePhotoUpload(e, slotKey, onUpload)}
          className="hidden"
        />
      </label>
    );
  };

  const renderCounterCard = ({ shift, mealType, title, subtitle, badgeText, form, isVip = false }) => {
    const openSlot = `${shift}_${mealType}_OPEN`;
    const closeSlot = `${shift}_${mealType}_CLOSE`;
    const isSavingOpen = savingMeal === openSlot;
    const isSavingClose = savingMeal === closeSlot;

    const status = form.status || "PENDING";
    const isPending = status === "PENDING";
    const isOpen = status === "OPEN";
    const isClosed = status === "CLOSED";

    const preparedPlates = Math.max(0, Number(form.totalPlates || 0));
    const leftoverPlates = Math.max(0, Number(form.remainingPlates || 0));
    const liveConsumed = Math.max(0, preparedPlates - leftoverPlates);

    return (
      <Card
        key={`${shift}_${mealType}`}
        className={`p-4 sm:p-5 rounded-2xl space-y-4 shadow-xs transition-all bg-white ${
          isVip ? "border-amber-200/90" : "border-slate-200/90"
        }`}
      >
        {/* CARD HEADER */}
        <div className="flex items-start justify-between gap-2.5 border-b border-slate-100 pb-3">
          <div className="min-w-0">
            <span
              className={`text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 ${
                isVip ? "text-amber-700" : "text-brand"
              }`}
            >
              {isVip && <Crown className="w-3 h-3 shrink-0" />}
              {badgeText}
            </span>
            <h3 className="text-base sm:text-lg font-extrabold text-navy truncate mt-0.5">
              {title}
            </h3>
            <p className="text-[11px] text-slate-500 truncate">{subtitle}</p>
          </div>

          <div className="shrink-0">
            {isPending && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">
                <Clock className="w-3 h-3" />
                <span>Pending</span>
              </span>
            )}
            {isOpen && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-mono tabular-nums">{formatTime(form.openedAt) || "Live"}</span>
              </span>
            )}
            {isClosed && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-brand text-[11px] font-bold">
                <CheckCircle2 className="w-3 h-3" />
                <span>Closed</span>
              </span>
            )}
          </div>
        </div>

        {/* STAGE 1: COUNTER OPENING */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                  isPending ? "bg-emerald-600 text-white" : "bg-emerald-100 text-emerald-800"
                }`}
              >
                {isPending ? "1" : <Check className="w-3 h-3" />}
              </span>
              <span className="text-xs font-bold text-slate-800 truncate">
                Stage 1: Opening &amp; Prepared
              </span>
            </div>

            {isOpen || isClosed ? (
              <button
                type="button"
                onClick={() => updateMealField(shift, mealType, "isEditingOpening", !form.isEditingOpening)}
                className="text-[11px] text-brand font-bold inline-flex items-center gap-1 hover:underline cursor-pointer shrink-0"
              >
                <Edit2 className="w-3 h-3" />
                <span>{form.isEditingOpening ? "Cancel" : "Edit"}</span>
              </button>
            ) : (
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider shrink-0">
                Required
              </span>
            )}
          </div>

          {isPending || form.isEditingOpening ? (
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-3.5">
              {renderPhotoBox({
                photoUrl: form.openingPhoto,
                slotKey: openSlot,
                altText: "Opening photo proof",
                emptyLabel: "Capture Opening Photo *",
                emptyHint: "Tap to take live counter setup proof",
                tone: "emerald",
                onRemove: () => updateMealField(shift, mealType, "openingPhoto", ""),
                onUpload: (url) => updateMealField(shift, mealType, "openingPhoto", url),
              })}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 block">
                    Prepared Plates (Cooked) <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    placeholder="e.g. 500"
                    value={form.totalPlates || ""}
                    onChange={(e) => updateMealField(shift, mealType, "totalPlates", e.target.value)}
                    className="h-11 rounded-xl font-mono text-base font-extrabold text-navy bg-white tabular-nums"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-600 block">
                    Opening Notes (Optional)
                  </label>
                  <Input
                    type="text"
                    placeholder="e.g. Counter sanitized, trays ready"
                    value={form.openingNotes || ""}
                    onChange={(e) => updateMealField(shift, mealType, "openingNotes", e.target.value)}
                    className="h-11 rounded-xl text-xs bg-white"
                  />
                </div>
              </div>

              <Button
                type="button"
                onClick={() => handleOpenMeal(shift, mealType, form)}
                loading={isSavingOpen}
                disabled={isSavingOpen || uploadingSlot === openSlot}
                className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs"
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>
                  {form.isEditingOpening ? "Update Prepared Count" : "Open Counter & Log Prepared"}
                </span>
              </Button>
            </div>
          ) : (
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-2.5 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                {form.openingPhoto && (
                  <button
                    type="button"
                    onClick={() => setPhotoPreviewModal(form.openingPhoto)}
                    className="w-11 h-11 rounded-xl overflow-hidden border border-emerald-200 shrink-0 cursor-pointer"
                  >
                    <img src={form.openingPhoto} alt="Opening" className="w-full h-full object-cover" />
                  </button>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    Opening Verified{" "}
                    <span className="font-mono text-[10px] font-semibold text-emerald-700">
                      • {formatTime(form.openedAt) || "Saved"}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-600 truncate">
                    {form.openingNotes || "Live counter photo captured"}
                  </p>
                </div>
              </div>

              <span className="text-xs font-mono font-extrabold text-emerald-800 bg-white border border-emerald-200 px-2.5 py-1 rounded-xl shrink-0 tabular-nums">
                {preparedPlates}
              </span>
            </div>
          )}
        </div>

        {/* STAGE 2: COUNTER CLOSING */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                  isOpen
                    ? "bg-brand text-white"
                    : isClosed
                    ? "bg-blue-100 text-brand"
                    : "bg-slate-200 text-slate-500"
                }`}
              >
                {isClosed ? <Check className="w-3 h-3" /> : "2"}
              </span>
              <span className="text-xs font-bold text-slate-800 truncate">
                Stage 2: Closing &amp; Reconciliation
              </span>
            </div>

            {isClosed ? (
              <span className="text-[10px] font-bold text-brand bg-blue-50 px-2 py-0.5 rounded-full">
                Reconciled
              </span>
            ) : isOpen ? (
              <span className="text-[10px] text-amber-700 font-bold bg-amber-50 px-2 py-0.5 rounded-full">
                Due at Close
              </span>
            ) : (
              <span className="text-[10px] text-slate-400 font-semibold">Locked</span>
            )}
          </div>

          {isPending && (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3.5 py-3 flex items-center gap-2.5 text-slate-500">
              <Lock className="w-4 h-4 text-slate-400 shrink-0" />
              <p className="text-[11px] leading-snug">
                Complete <b>Stage 1</b> opening photo &amp; plate count above to unlock closing reconciliation.
              </p>
            </div>
          )}

          {isOpen && (
            <div className="rounded-2xl border border-blue-200 bg-blue-50/25 p-3.5 space-y-3.5">
              {renderPhotoBox({
                photoUrl: form.closingPhoto,
                slotKey: closeSlot,
                altText: "Closing photo proof",
                emptyLabel: "Capture Closing Photo *",
                emptyHint: "End of meal service & cleanup proof",
                tone: "cobalt",
                onRemove: () => updateMealField(shift, mealType, "closingPhoto", ""),
                onUpload: (url) => updateMealField(shift, mealType, "closingPhoto", url),
              })}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 block">
                    Leftover / Remaining Plates <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    placeholder="0"
                    value={form.remainingPlates}
                    onChange={(e) => updateMealField(shift, mealType, "remainingPlates", e.target.value)}
                    className="h-11 rounded-xl font-mono text-base font-extrabold text-navy bg-white tabular-nums"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-600 block">
                    Closing Notes (Optional)
                  </label>
                  <Input
                    type="text"
                    placeholder="e.g. Service ended on time"
                    value={form.closingNotes || ""}
                    onChange={(e) => updateMealField(shift, mealType, "closingNotes", e.target.value)}
                    className="h-11 rounded-xl text-xs bg-white"
                  />
                </div>
              </div>

              {/* LIVE AUTO RECONCILIATION */}
              <div className="grid grid-cols-3 gap-2 text-center bg-white rounded-xl border border-blue-100 p-2.5">
                <div>
                  <p className="text-[9px] font-bold uppercase text-slate-400">Prepared</p>
                  <p className="text-sm font-extrabold text-slate-900 font-mono tabular-nums">
                    {preparedPlates}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase text-amber-600">Leftover</p>
                  <p className="text-sm font-extrabold text-amber-700 font-mono tabular-nums">
                    {leftoverPlates}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase text-emerald-600">Consumed</p>
                  <p className="text-sm font-extrabold text-emerald-700 font-mono tabular-nums">
                    {liveConsumed}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                onClick={() => handleCloseMeal(shift, mealType, form)}
                loading={isSavingClose}
                disabled={isSavingClose || uploadingSlot === closeSlot}
                className="w-full h-11 rounded-xl bg-brand hover:bg-primary-hover text-white font-bold shadow-xs"
              >
                <Save className="w-4 h-4 shrink-0" />
                <span>Close Counter &amp; Reconcile</span>
              </Button>
            </div>
          )}

          {isClosed && (
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                {form.openingPhoto && (
                  <button
                    type="button"
                    onClick={() => setPhotoPreviewModal(form.openingPhoto)}
                    className="group relative aspect-video rounded-xl overflow-hidden border border-slate-200 cursor-pointer block"
                  >
                    <img src={form.openingPhoto} alt="Opening Proof" className="w-full h-full object-cover" />
                    <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md bg-black/70 text-white text-[9px] font-bold">
                      Opening
                    </span>
                  </button>
                )}
                {form.closingPhoto && (
                  <button
                    type="button"
                    onClick={() => setPhotoPreviewModal(form.closingPhoto)}
                    className="group relative aspect-video rounded-xl overflow-hidden border border-slate-200 cursor-pointer block"
                  >
                    <img src={form.closingPhoto} alt="Closing Proof" className="w-full h-full object-cover" />
                    <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md bg-black/70 text-white text-[9px] font-bold">
                      Closing
                    </span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 text-center bg-white rounded-xl border border-slate-200/70 p-2">
                <div>
                  <p className="text-[9px] font-bold uppercase text-slate-400">Prepared</p>
                  <p className="text-sm font-extrabold text-slate-900 font-mono tabular-nums">
                    {preparedPlates}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase text-emerald-600">Consumed</p>
                  <p className="text-sm font-extrabold text-emerald-700 font-mono tabular-nums">
                    {form.consumedPlates}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase text-brand">Balance</p>
                  <p className="text-sm font-extrabold text-brand font-mono tabular-nums">
                    {form.remainingPlates}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-500 truncate">
                  Closed {formatTime(form.closedAt)} • {currentUser?.name || "Operator 1"}
                </span>
                <button
                  type="button"
                  onClick={() => updateMealField(shift, mealType, "status", "OPEN")}
                  className="text-brand font-bold hover:underline cursor-pointer shrink-0"
                >
                  Adjust Closing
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
      <div className="max-w-xl mx-auto my-10 p-6 bg-white border border-slate-200 rounded-2xl shadow-xs text-center space-y-4">
        <div className="w-12 h-12 bg-amber-50 text-amber-700 rounded-2xl flex items-center justify-center mx-auto">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-navy">Operator 1 Module Restricted</h2>
        <p className="text-xs text-slate-600">
          Meal counter setups and plate counts are managed exclusively by <b>Operator 1</b>. You are signed in as{" "}
          <b>
            {currentUser.name} ({currentUser.role?.name})
          </b>
          .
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
          <Button className="mt-2 rounded-xl bg-brand hover:bg-primary-hover text-white text-xs">
            Go to Your Assigned Workspace
          </Button>
        </Link>
      </div>
    );
  }

  const activeShiftMeta = SHIFT_META[activeTab];

  return (
    <div className="space-y-4 sm:space-y-5 max-w-7xl mx-auto pb-2 font-sans">
      {/* COMPACT HEADER & DATE BAR */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200/80 pb-3.5">
        <div className="flex items-start justify-between gap-3 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-navy text-white flex items-center justify-center shrink-0 shadow-xs">
              <UtensilsCrossed className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-navy truncate">
                Meal Counters
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                2-stage opening photo, cooked plates &amp; closing reconciliation
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchLogs}
            disabled={loading}
            aria-label="Refresh counter logs"
            className="md:hidden h-9 w-9 rounded-xl bg-white border border-slate-200/90 text-slate-600 hover:bg-slate-50 flex items-center justify-center shrink-0 active:scale-95 transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-brand" : ""}`} />
          </button>
        </div>

        {/* Date Picker Pill & Desktop Refresh */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="flex-1 md:flex-none flex items-center gap-2 bg-white border border-slate-200/90 rounded-xl px-3 h-10 shadow-2xs">
            <Calendar className="w-4 h-4 text-brand shrink-0" />
            <input
              type="date"
              value={date}
              max={todayStr || undefined}
              onChange={(e) => setDate(e.target.value)}
              className="flex-1 bg-transparent text-xs sm:text-sm font-mono font-semibold text-slate-900 focus:outline-none tabular-nums"
            />
            {todayStr && date !== todayStr && (
              <button
                type="button"
                onClick={goToToday}
                className="text-[10px] font-bold text-brand bg-blue-50 px-2 py-0.5 rounded-md cursor-pointer shrink-0"
              >
                Today
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={fetchLogs}
            disabled={loading}
            title="Refresh Counter Logs"
            className="hidden md:flex h-10 w-10 rounded-xl bg-white border border-slate-200/90 text-slate-600 hover:bg-slate-50 items-center justify-center shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-brand" : ""}`} />
          </button>
        </div>
      </div>

      <HistoricalDateBanner
        selectedDate={date}
        todayStr={todayStr}
        onBackToToday={goToToday}
      />

      {/* FEEDBACK & ERROR BANNERS */}
      {feedback && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 flex items-center justify-between gap-2 text-xs text-emerald-900 shadow-xs">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold truncate">{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback("")}
            className="text-emerald-700 font-bold px-1.5 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 flex items-center justify-between gap-2 text-xs text-rose-900 shadow-xs">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-semibold">{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg("")}
            className="text-rose-700 font-bold px-1.5 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* CLEAN SHIFT PILL BAR WITH PROGRESS BADGES */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {SHIFT_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          const st = shiftStats[tab.key] || { total: 0, closed: 0, open: 0 };
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`h-9 px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer active:scale-95 ${
                isActive
                  ? "bg-navy text-white shadow-xs"
                  : "bg-white text-slate-600 hover:text-slate-900 border border-slate-200/90"
              }`}
            >
              <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? "text-blue-300" : "text-slate-400"}`} />
              <span>{tab.shortLabel}</span>
              <span
                className={`text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded-full ${
                  isActive
                    ? "bg-white/15 text-white"
                    : st.closed === st.total && st.total > 0
                    ? "bg-emerald-50 text-emerald-700"
                    : st.open > 0
                    ? "bg-blue-50 text-brand"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {st.closed}/{st.total}
              </span>
            </button>
          );
        })}
      </div>

      {/* SHIFT VIEWS 1–4 */}
      {activeShiftMeta && (
        <div className="space-y-3.5">
          {/* Compact Shift Info Strip */}
          {(() => {
            const ShiftIcon = activeShiftMeta.icon;
            const st = shiftStats[activeTab] || { total: 2, closed: 0, open: 0 };
            return (
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs px-3.5 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${activeShiftMeta.iconTone}`}>
                    <ShiftIcon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-extrabold text-navy truncate">
                        {activeShiftMeta.title}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400 shrink-0 tabular-nums">
                        {activeShiftMeta.window}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">{activeShiftMeta.schedule}</p>
                  </div>
                </div>

                <span
                  className={`text-[10px] font-mono font-bold px-2.5 py-1 rounded-full shrink-0 tabular-nums ${
                    st.closed === st.total
                      ? "bg-emerald-50 text-emerald-700"
                      : st.open > 0
                      ? "bg-blue-50 text-brand"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {st.closed}/{st.total} Done
                </span>
              </div>
            );
          })()}

          {/* Counter Cards Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {activeShiftMeta.meals.map((m) =>
              renderCounterCard({
                shift: activeTab,
                mealType: m.mealType,
                title: m.title,
                subtitle: m.subtitle,
                badgeText: m.badge,
                form: formsByShift[activeTab]?.[m.mealType] || createEmptyMeal(),
              })
            )}
          </div>
        </div>
      )}

      {/* VIEW 5: VIP DINING SUITE */}
      {activeTab === "VIP" && (
        <div className="space-y-4">
          {/* 2-Column Mobile / 4-Column Desktop KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3">
            <Card className="p-3.5 rounded-2xl border-slate-200/80 shadow-xs space-y-1 bg-white">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  VIP Prepared
                </span>
                <span className="w-7 h-7 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <Crown className="w-3.5 h-3.5" />
                </span>
              </div>
              <div className="text-xl font-extrabold text-navy font-mono tabular-nums">
                {vipSummary.totalPrepared}
              </div>
            </Card>

            <Card className="p-3.5 rounded-2xl border-slate-200/80 shadow-xs space-y-1 bg-white">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Consumed
                </span>
                <span className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <Utensils className="w-3.5 h-3.5" />
                </span>
              </div>
              <div className="text-xl font-extrabold text-emerald-700 font-mono tabular-nums">
                {vipSummary.totalConsumed}
              </div>
            </Card>

            <Card className="p-3.5 rounded-2xl border-slate-200/80 shadow-xs space-y-1 bg-white">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Leftover
                </span>
                <span className="w-7 h-7 rounded-xl bg-blue-100 text-brand flex items-center justify-center shrink-0">
                  <Sparkles className="w-3.5 h-3.5" />
                </span>
              </div>
              <div className="text-xl font-extrabold text-brand font-mono tabular-nums">
                {vipSummary.totalBalance}
              </div>
            </Card>

            <Card className="p-3.5 rounded-2xl border-slate-200/80 shadow-xs space-y-1 bg-white">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Logged Meals
                </span>
                <span className="w-7 h-7 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                  <UtensilsCrossed className="w-3.5 h-3.5" />
                </span>
              </div>
              <div className="text-xl font-extrabold text-slate-900 font-mono tabular-nums">
                {vipSummary.openCount} / 4
              </div>
            </Card>
          </div>

          {/* Native 4-Meal Segmented Selector */}
          <div className="bg-slate-200/75 p-1 rounded-2xl grid grid-cols-4 gap-1">
            {VIP_MEALS.map((m) => {
              const mealState = formsByShift.VIP?.[m.key]?.status || "PENDING";
              const isSelected = activeVipTab === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setActiveVipTab(m.key)}
                  className={`h-9 rounded-xl px-1.5 text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                    isSelected
                      ? "bg-white text-navy shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      mealState === "CLOSED"
                        ? "bg-emerald-500"
                        : mealState === "OPEN"
                        ? "bg-brand animate-pulse"
                        : "bg-slate-300"
                    }`}
                  />
                  <span className="truncate">{m.label}</span>
                </button>
              );
            })}
          </div>

          {renderCounterCard({
            shift: "VIP",
            mealType: activeVipTab,
            title: `VIP ${activeVipTab.charAt(0) + activeVipTab.slice(1).toLowerCase()} Service`,
            subtitle: "Executive Dining Suite (2-Stage Proof)",
            badgeText: `VIP Suite • ${activeVipTab}`,
            form: formsByShift.VIP?.[activeVipTab] || createEmptyMeal(),
            isVip: true,
          })}
        </div>
      )}

      {/* PHOTO PREVIEW MODAL */}
      {photoPreviewModal && (
        <div
          onClick={() => setPhotoPreviewModal(null)}
          className="fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-4 backdrop-blur-xs cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-3xl w-full bg-black rounded-2xl overflow-hidden shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setPhotoPreviewModal(null)}
              aria-label="Close photo preview"
              className="absolute top-3 right-3 w-8 h-8 bg-black/80 hover:bg-black text-white rounded-full flex items-center justify-center z-10 cursor-pointer"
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
