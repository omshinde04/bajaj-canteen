"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { LoaderBlock, Spinner } from "@/components/ui/loader";
import LivePhotoCapture from "@/components/LivePhotoCapture";
import { DateFilterControl, HistoricalDateBanner } from "@/components/DateFilterControl";
import { useISTDateState } from "@/hooks/useIstDate";
import { hasModuleAccess, getRoleHomePath, isAdminRole } from "@/lib/roles";
import {
  Trash2,
  Camera,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  UtensilsCrossed,
  Leaf,
  Droplets,
  Plus,
  Maximize2,
  X,
  Scale,
  Edit2,
} from "lucide-react";

function roundKg(v) {
  const num = Number(v);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100) / 100;
}

export default function GarbageOperatorPage() {
  const {
    selectedDate: date,
    setSelectedDate: setDate,
    todayStr,
    yesterdayStr,
    goToToday,
  } = useISTDateState();

  const [currentUser, setCurrentUser] = useState(null);
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState({
    totalFoodWasteKg: 0,
    totalDryWasteKg: 0,
    totalWetWasteKg: 0,
    grandTotalWasteKg: 0,
    totalPhotos: 0,
    entriesCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: "success" | "error", text: "" }

  // Main simple waste form state (no shift / no clutter)
  const [foodWasteKg, setFoodWasteKg] = useState("");
  const [dryWasteKg, setDryWasteKg] = useState("");
  const [wetWasteKg, setWetWasteKg] = useState("");
  const [remarks, setRemarks] = useState("");
  const [photos, setPhotos] = useState([]);

  // Add More Photos / Edit Modal for existing logs
  const [photoModalLog, setPhotoModalLog] = useState(null);
  const [appendingPhoto, setAppendingPhoto] = useState(false);

  const [editModalLog, setEditModalLog] = useState(null);
  const [editForm, setEditForm] = useState({
    foodWasteKg: "",
    dryWasteKg: "",
    wetWasteKg: "",
    remarks: "",
    photos: [],
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Fullscreen image viewer
  const [lightboxUrl, setLightboxUrl] = useState("");

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d?.user) setCurrentUser(d.user);
      })
      .catch(() => {});
  }, []);

  const fetchData = useCallback(async () => {
    if (!date) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/garbage?date=${date}`, { cache: "no-store" });
      const json = await res.json();
      if (json.success) {
        setLogs(json.logs || []);
        if (json.summary) setSummary(json.summary);
      }
    } catch (err) {
      console.error("Failed to fetch garbage logs:", err);
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const parsedFood = roundKg(foodWasteKg);
  const parsedDry = roundKg(dryWasteKg);
  const parsedWet = roundKg(wetWasteKg);
  const liveTotalKg = roundKg(parsedFood + parsedDry + parsedWet);

  const handleAddFormPhoto = (uploaded) => {
    setFeedback(null);
    setPhotos((prev) => {
      if (prev.some((p) => p.url === uploaded.url)) return prev;
      return [
        ...prev,
        {
          url: uploaded.url,
          sizeKb: uploaded.sizeKb || 0,
          savedPercent: uploaded.savedPercent || 0,
          filename: uploaded.filename || "",
        },
      ];
    });
  };

  const handleRemoveFormPhoto = (idx) => {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    if (liveTotalKg <= 0) {
      setFeedback({
        type: "error",
        text: "Please enter weight (kg) for at least one waste type: Food, Dry, or Wet waste.",
      });
      return;
    }

    if (photos.length === 0) {
      setFeedback({
        type: "error",
        text: "Please capture at least 1 live photo before saving.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/garbage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          foodWasteKg: parsedFood,
          dryWasteKg: parsedDry,
          wetWasteKg: parsedWet,
          remarks,
          photos,
        }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        setFeedback({ type: "error", text: json.error || "Failed to save garbage entry." });
        return;
      }

      setFeedback({
        type: "success",
        text: json.message || "Garbage entry saved!",
      });
      setFoodWasteKg("");
      setDryWasteKg("");
      setWetWasteKg("");
      setRemarks("");
      setPhotos([]);
      await fetchData();
    } catch (err) {
      setFeedback({ type: "error", text: "Network error while saving entry." });
    } finally {
      setSubmitting(false);
    }
  };

  // Append an unlimited additional photo to an already-submitted log
  const handleAppendPhotoToLog = async (uploaded) => {
    if (!photoModalLog?._id || !uploaded?.url) return;
    setAppendingPhoto(true);
    try {
      const res = await fetch("/api/garbage", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: photoModalLog._id,
          appendPhotos: [uploaded],
        }),
      });
      const json = await res.json();
      if (json.success && json.log) {
        setPhotoModalLog(json.log);
        setFeedback({ type: "success", text: "Additional live photo added to entry." });
        await fetchData();
      } else {
        setFeedback({ type: "error", text: json.error || "Failed to attach photo." });
      }
    } catch {
      setFeedback({ type: "error", text: "Network error while adding photo." });
    } finally {
      setAppendingPhoto(false);
    }
  };

  const openEditModal = (log) => {
    setEditModalLog(log);
    setEditForm({
      foodWasteKg: String(log.foodWasteKg ?? 0),
      dryWasteKg: String(log.dryWasteKg ?? 0),
      wetWasteKg: String(log.wetWasteKg ?? 0),
      remarks: log.remarks || "",
      photos: Array.isArray(log.photos) ? [...log.photos] : [],
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editModalLog?._id) return;
    setSavingEdit(true);
    try {
      const res = await fetch("/api/garbage", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editModalLog._id,
          foodWasteKg: roundKg(editForm.foodWasteKg),
          dryWasteKg: roundKg(editForm.dryWasteKg),
          wetWasteKg: roundKg(editForm.wetWasteKg),
          remarks: editForm.remarks,
          photos: editForm.photos,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ type: "error", text: json.error || "Unable to update entry." });
        return;
      }
      setEditModalLog(null);
      setFeedback({ type: "success", text: "Garbage entry updated." });
      await fetchData();
    } catch {
      setFeedback({ type: "error", text: "Network error while updating entry." });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteEntry = async (logId) => {
    if (!window.confirm("Remove this garbage entry?")) return;
    try {
      const res = await fetch(`/api/garbage?id=${logId}`, { method: "DELETE" });
      const json = await res.json();
      if (json.success) {
        setFeedback({ type: "success", text: "Garbage entry removed." });
        await fetchData();
      } else {
        setFeedback({ type: "error", text: json.error || "Unable to delete entry." });
      }
    } catch {
      setFeedback({ type: "error", text: "Network error while deleting entry." });
    }
  };

  if (currentUser && !hasModuleAccess(currentUser, "garbage")) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-white border border-slate-200 rounded-2xl shadow-xs text-center space-y-4 font-sans">
        <div className="w-12 h-12 bg-emerald-50 text-emerald-700 rounded-2xl flex items-center justify-center mx-auto">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Garbage &amp; Waste Module Restricted</h2>
        <p className="text-xs text-slate-600">
          Your account does not have permission to access <b>Garbage &amp; Waste Log</b>. Signed in as{" "}
          <b>{currentUser.name} ({currentUser.role?.name})</b>.
        </p>
        <Link href={getRoleHomePath(currentUser)}>
          <Button className="mt-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs">
            Go to Your Assigned Workspace →
          </Button>
        </Link>
      </div>
    );
  }

  const isAdmin = isAdminRole(currentUser);

  return (
    <div className="space-y-5 w-full min-w-0 max-w-7xl mx-auto pb-4 font-sans">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 border-b border-slate-200 pb-4">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Trash2 className="w-5 h-5" />
            </span>
            <span className="truncate">Garbage &amp; Waste Log</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Simple Food, Dry &amp; Wet waste weight storage with unlimited live camera photos.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <DateFilterControl
            selectedDate={date}
            todayStr={todayStr}
            yesterdayStr={yesterdayStr}
            onDateChange={setDate}
            compact
          />
          <Button
            variant="outline"
            size="icon"
            onClick={fetchData}
            disabled={loading}
            title="Refresh"
            className="shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-emerald-600" : ""}`} />
          </Button>
        </div>
      </div>

      <HistoricalDateBanner
        selectedDate={date}
        todayStr={todayStr}
        onBackToToday={goToToday}
      />

      {/* TOP 4 KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <Card className="p-3.5 sm:p-4 space-y-1.5 shadow-2xs bg-emerald-50/50 border-emerald-200">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider truncate">
              Total Stored
            </span>
            <span className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <Scale className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-extrabold text-emerald-900 font-mono tabular-nums">
              {summary.grandTotalWasteKg}
            </span>
            <span className="text-xs text-emerald-700 font-semibold">kg</span>
          </div>
          <span className="text-[10px] text-emerald-700/80 block truncate">
            {summary.entriesCount} entry &bull; {summary.totalPhotos} photo(s)
          </span>
        </Card>

        <Card className="p-3.5 sm:p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
              Food Waste
            </span>
            <span className="w-7 h-7 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <UtensilsCrossed className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
              {summary.totalFoodWasteKg}
            </span>
            <span className="text-xs text-slate-500">kg</span>
          </div>
          <span className="text-[10px] text-slate-400 block truncate">Leftover &amp; plate food</span>
        </Card>

        <Card className="p-3.5 sm:p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
              Dry Waste
            </span>
            <span className="w-7 h-7 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Leaf className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
              {summary.totalDryWasteKg}
            </span>
            <span className="text-xs text-slate-500">kg</span>
          </div>
          <span className="text-[10px] text-slate-400 block truncate">Packaging, paper, dry</span>
        </Card>

        <Card className="p-3.5 sm:p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
              Wet Waste
            </span>
            <span className="w-7 h-7 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center shrink-0">
              <Droplets className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
              {summary.totalWetWasteKg}
            </span>
            <span className="text-xs text-slate-500">kg</span>
          </div>
          <span className="text-[10px] text-slate-400 block truncate">Kitchen &amp; organic wet</span>
        </Card>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 p-3.5 rounded-xl border text-xs font-semibold ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
          )}
          <span className="flex-1">{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* MAIN GRID: LEFT SIMPLE ENTRY FORM + RIGHT LIVE HISTORY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT: GARBAGE FORM */}
        <Card className="lg:col-span-5 p-4 sm:p-5 space-y-4 border-slate-200 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                Store Waste Entry
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Enter waste weights (kg) &amp; capture live photo proofs
              </p>
            </div>
            <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 font-mono">
              Total: {liveTotalKg} kg
            </Badge>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  Food Waste (kg)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="0"
                  value={foodWasteKg}
                  onChange={(e) => setFoodWasteKg(e.target.value)}
                  className="font-mono font-bold text-slate-900"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  Dry Waste (kg)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="0"
                  value={dryWasteKg}
                  onChange={(e) => setDryWasteKg(e.target.value)}
                  className="font-mono font-bold text-slate-900"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  Wet Waste (kg)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="0"
                  value={wetWasteKg}
                  onChange={(e) => setWetWasteKg(e.target.value)}
                  className="font-mono font-bold text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                Remarks (Optional)
              </label>
              <Input
                type="text"
                placeholder="e.g., Afternoon kitchen & dining hall waste bins..."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
            </div>

            {/* UNLIMITED LIVE PHOTO CAPTURE */}
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                  Live Photo Proofs ({photos.length} attached) *
                </label>
                <span className="text-[10px] text-emerald-700 font-semibold">
                  Unlimited live photos
                </span>
              </div>

              {photos.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {photos.map((p, idx) => (
                    <div
                      key={p.url + idx}
                      className="relative group rounded-xl overflow-hidden border border-emerald-200 aspect-square bg-slate-100"
                    >
                      <img
                        src={p.url}
                        alt={`Waste proof ${idx + 1}`}
                        className="w-full h-full object-cover cursor-pointer"
                        onClick={() => setLightboxUrl(p.url)}
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveFormPhoto(idx)}
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-lg bg-rose-600 text-white flex items-center justify-center shadow-xs hover:bg-rose-700"
                        title="Remove photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-slate-900/75 text-white text-[9px] font-mono">
                        #{idx + 1}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <LivePhotoCapture
                photoUrl=""
                onUploaded={handleAddFormPhoto}
                onError={(msg) => setFeedback({ type: "error", text: msg })}
                label={photos.length === 0 ? "Take First Live Photo" : "Add Another Live Photo"}
                hint="Click as many live photos as needed • Auto-compressed"
                tone="emerald"
              />
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm"
            >
              {submitting ? (
                <span className="inline-flex items-center gap-2">
                  <Spinner className="w-4 h-4 text-white" /> Saving Entry...
                </span>
              ) : (
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" /> Submit Waste Log ({liveTotalKg} kg)
                </span>
              )}
            </Button>
          </form>
        </Card>

        {/* RIGHT: LOGGED GARBAGE ENTRIES FOR SELECTED DATE */}
        <Card className="lg:col-span-7 p-4 sm:p-5 space-y-4 border-slate-200 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                Waste Logs ({logs.length})
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Date: <span className="font-mono font-semibold">{date}</span> &bull; Add extra photos to any entry anytime
              </p>
            </div>
          </div>

          {loading ? (
            <div className="py-12">
              <LoaderBlock text="Loading garbage logs..." />
            </div>
          ) : logs.length === 0 ? (
            <div className="py-12 text-center space-y-2 border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
              <Trash2 className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">No waste entries logged for {date}</p>
              <p className="text-xs text-slate-500">
                Use the form on the left to record Food, Dry, or Wet waste weights with live photos.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {logs.map((log) => {
                const logPhotos = Array.isArray(log.photos) ? log.photos : [];
                const canManage =
                  isAdmin ||
                  (currentUser?._id &&
                    log.loggedByUserId &&
                    String(log.loggedByUserId) === String(currentUser._id));
                const timeStr = log.createdAt
                  ? new Date(log.createdAt).toLocaleTimeString("en-IN", {
                      timeZone: "Asia/Kolkata",
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: true,
                    })
                  : "";

                return (
                  <div
                    key={log._id}
                    className="p-3.5 sm:p-4 rounded-2xl border border-slate-200 bg-white space-y-3 hover:border-emerald-200 transition-colors"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-base font-extrabold text-slate-900 font-mono">
                            {log.totalWasteKg || 0} kg Total
                          </span>
                          {timeStr && (
                            <Badge variant="outline" className="text-[10px] font-mono">
                              {timeStr} IST
                            </Badge>
                          )}
                          <span className="text-[11px] text-slate-500">
                            by <strong className="text-slate-700">{log.loggedBy || "Operator"}</strong>
                          </span>
                        </div>
                        {log.remarks && (
                          <p className="text-xs text-slate-600 mt-1">{log.remarks}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setPhotoModalLog(log)}
                          className="h-8 text-xs font-bold text-emerald-700 border-emerald-200 bg-emerald-50/60 hover:bg-emerald-100"
                        >
                          <Camera className="w-3.5 h-3.5 mr-1" />
                          Add Photos ({logPhotos.length})
                        </Button>

                        {canManage && (
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              onClick={() => openEditModal(log)}
                              className="h-8 w-8"
                              title="Edit entry"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              onClick={() => handleDeleteEntry(log._id)}
                              className="h-8 w-8 text-rose-600 hover:bg-rose-50"
                              title="Delete entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* 3 CATEGORY PILLS */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="px-2.5 py-2 rounded-xl bg-amber-50/70 border border-amber-100">
                        <div className="text-[10px] font-bold text-amber-700 uppercase">Food Waste</div>
                        <div className="text-sm font-extrabold text-slate-900 font-mono">
                          {log.foodWasteKg || 0} kg
                        </div>
                      </div>
                      <div className="px-2.5 py-2 rounded-xl bg-blue-50/70 border border-blue-100">
                        <div className="text-[10px] font-bold text-blue-700 uppercase">Dry Waste</div>
                        <div className="text-sm font-extrabold text-slate-900 font-mono">
                          {log.dryWasteKg || 0} kg
                        </div>
                      </div>
                      <div className="px-2.5 py-2 rounded-xl bg-cyan-50/70 border border-cyan-100">
                        <div className="text-[10px] font-bold text-cyan-700 uppercase">Wet Waste</div>
                        <div className="text-sm font-extrabold text-slate-900 font-mono">
                          {log.wetWasteKg || 0} kg
                        </div>
                      </div>
                    </div>

                    {/* PHOTO GALLERY */}
                    {logPhotos.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {logPhotos.map((p, idx) => (
                          <button
                            key={p.url + idx}
                            type="button"
                            onClick={() => setLightboxUrl(p.url)}
                            className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-200 hover:border-emerald-400 transition-all group shrink-0"
                            title="View full photo"
                          >
                            <img
                              src={p.url}
                              alt={`Garbage photo ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute inset-0 bg-black/0 group-hover:bg-black/25 flex items-center justify-center transition-colors">
                              <Maximize2 className="w-3.5 h-3.5 text-white opacity-0 group-hover:opacity-100" />
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* MODAL: ADD UNLIMITED MORE PHOTOS ANYTIME TO EXISTING ENTRY */}
      <Dialog open={Boolean(photoModalLog)} onOpenChange={(open) => !open && setPhotoModalLog(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-extrabold">
              <Camera className="w-4 h-4 text-emerald-600" />
              <span>Add Live Photos ({photoModalLog?.photos?.length || 0} attached)</span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap gap-3">
              <span><b>Food:</b> {photoModalLog?.foodWasteKg || 0} kg</span>
              <span><b>Dry:</b> {photoModalLog?.dryWasteKg || 0} kg</span>
              <span><b>Wet:</b> {photoModalLog?.wetWasteKg || 0} kg</span>
              <span className="text-emerald-700 font-bold">Total: {photoModalLog?.totalWasteKg || 0} kg</span>
            </div>

            {photoModalLog?.photos?.length > 0 && (
              <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto">
                {photoModalLog.photos.map((p, idx) => (
                  <button
                    key={p.url + idx}
                    type="button"
                    onClick={() => setLightboxUrl(p.url)}
                    className="rounded-lg overflow-hidden border border-slate-200 aspect-square bg-slate-100"
                  >
                    <img
                      src={p.url}
                      alt={`Attached ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            <LivePhotoCapture
              photoUrl=""
              disabled={appendingPhoto}
              onUploaded={handleAppendPhotoToLog}
              onError={(msg) => setFeedback({ type: "error", text: msg })}
              label={appendingPhoto ? "Attaching Photo..." : "Capture & Attach Another Photo"}
              hint="Each captured photo is immediately saved to this entry"
              tone="emerald"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPhotoModalLog(null)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL: EDIT ENTRY */}
      <Dialog open={Boolean(editModalLog)} onOpenChange={(open) => !open && setEditModalLog(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold">Edit Waste Entry</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase block mb-1">
                  Food (kg)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editForm.foodWasteKg}
                  onChange={(e) => setEditForm((p) => ({ ...p, foodWasteKg: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase block mb-1">
                  Dry (kg)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editForm.dryWasteKg}
                  onChange={(e) => setEditForm((p) => ({ ...p, dryWasteKg: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase block mb-1">
                  Wet (kg)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editForm.wetWasteKg}
                  onChange={(e) => setEditForm((p) => ({ ...p, wetWasteKg: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-700 uppercase block mb-1">
                Remarks
              </label>
              <Input
                type="text"
                value={editForm.remarks}
                onChange={(e) => setEditForm((p) => ({ ...p, remarks: e.target.value }))}
              />
            </div>

            {editForm.photos.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-700 uppercase block">
                  Attached Photos ({editForm.photos.length})
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {editForm.photos.map((p, idx) => (
                    <div
                      key={p.url + idx}
                      className="relative rounded-lg overflow-hidden border border-slate-200 aspect-square"
                    >
                      <img src={p.url} alt="" className="w-full h-full object-cover" />
                      {editForm.photos.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditForm((prev) => ({
                              ...prev,
                              photos: prev.photos.filter((_, i) => i !== idx),
                            }))
                          }
                          className="absolute top-1 right-1 w-5 h-5 rounded bg-rose-600 text-white flex items-center justify-center"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <LivePhotoCapture
              photoUrl=""
              onUploaded={(uploaded) =>
                setEditForm((prev) => ({
                  ...prev,
                  photos: prev.photos.some((p) => p.url === uploaded.url)
                    ? prev.photos
                    : [...prev.photos, uploaded],
                }))
              }
              label="Add Another Photo"
              tone="emerald"
              compact
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditModalLog(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingEdit} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                {savingEdit ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* FULLSCREEN PHOTO LIGHTBOX */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl("")}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl("")}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Garbage waste evidence"
            className="max-w-full max-h-[88vh] rounded-2xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
