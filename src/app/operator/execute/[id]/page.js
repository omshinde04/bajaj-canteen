"use client";

import React, { useState, useEffect, use } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Camera,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Building2,
  ShieldCheck,
  Send,
  Trash2,
  Sparkles,
  Info,
  Fingerprint,
  RotateCcw,
} from "lucide-react";
import LivePhotoCapture from "@/components/LivePhotoCapture";
import { UploadSuccessBadge } from "@/components/PhotoUploadStatus";
import {
  hasModuleAccess,
  getRoleHomePath,
  canAccessDepartmentChecksheet,
} from "@/lib/roles";
import { getISTDateStr, isValidDateStr } from "@/lib/ist-date";

export default function CheckSheetExecutionWizard({ params }) {
  const unwrappedParams = use(params);
  const checkSheetId = unwrappedParams.id;
  const router = useRouter();
  const searchParams = useSearchParams();
  const todayStr = getISTDateStr();
  const initialQueryDate = searchParams?.get("date");
  const resolvedInitialDate =
    isValidDateStr(initialQueryDate) && initialQueryDate <= todayStr ? initialQueryDate : todayStr;

  const [checkSheet, setCheckSheet] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [executionDate, setExecutionDate] = useState(resolvedInitialDate);

  // Dynamic responses mapping: fieldId -> { value, isConforming, remarks }
  const [responses, setResponses] = useState({});
  // Per-point single live photo: fieldId -> { url, caption, fieldId, fileSizeKb, savedPercent, mimeType, uploadedAt }
  const [fieldPhotos, setFieldPhotos] = useState({});
  const [operatorNotes, setOperatorNotes] = useState("");
  const [digitalSignChecked, setDigitalSignChecked] = useState(false);
  const [startedAtIso] = useState(() => new Date().toISOString());

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const [csRes, userRes] = await Promise.all([
          fetch(`/api/checksheets/${checkSheetId}`).then((r) => r.json()),
          fetch("/api/auth/me").then((r) => r.json()).catch(() => ({})),
        ]);

        if (userRes.user) {
          setCurrentUser(userRes.user);
        }

        if (csRes.success && csRes.checkSheet) {
          const cs = csRes.checkSheet;
          setCheckSheet(cs);

          // Initialize default responses for each field
          const initial = {};
          (cs.fields || []).forEach((f) => {
            let defValue = "";
            let defConforming = true;
            if (f.fieldType === "boolean") {
              defValue = "Yes"; // Default to Yes (Yes / NA)
            } else if (f.fieldType === "number") {
              defValue = f.minValue !== null && f.minValue !== undefined ? f.minValue : "";
            } else if (f.fieldType === "select" && f.options?.length > 0) {
              defValue = f.options[0];
            }
            initial[f.fieldId] = {
              value: defValue,
              isConforming: defConforming,
              remarks: "",
            };
          });
          setResponses(initial);
        } else {
          setErrorMessage(csRes.error || "Failed to load check sheet template");
        }
      } catch (err) {
        setErrorMessage(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [checkSheetId]);

  // Handle value change for a field
  const handleValueChange = (field, val) => {
    let isConforming = true;

    // Boundary check for numbers
    if (field.fieldType === "number") {
      const num = Number(val);
      if (field.minValue !== null && field.minValue !== undefined && num < field.minValue) {
        isConforming = false;
      }
      if (field.maxValue !== null && field.maxValue !== undefined && num > field.maxValue) {
        isConforming = false;
      }
    } else if (field.fieldType === "boolean") {
      // Only Yes and NA options: both are valid inspection states
      isConforming = true;
    }

    setResponses((prev) => ({
      ...prev,
      [field.fieldId]: {
        ...prev[field.fieldId],
        value: val,
        isConforming,
      },
    }));
  };

  // Handle remarks change
  const handleRemarksChange = (fieldId, remarks) => {
    setResponses((prev) => ({
      ...prev,
      [fieldId]: {
        ...prev[fieldId],
        remarks,
      },
    }));
  };

  const handleFieldPhotoUploaded = (field, photoData) => {
    setErrorMessage("");
    setFieldPhotos((prev) => ({
      ...prev,
      [field.fieldId]: {
        url: photoData.url,
        caption: `${field.label} — Live Photo`,
        fieldId: field.fieldId,
        fileSizeKb: photoData.sizeKb,
        savedPercent: photoData.savedPercent,
        mimeType: photoData.mimeType || "image/jpeg",
        uploadedAt: new Date().toISOString(),
      },
    }));
  };

  const handleRemoveFieldPhoto = (fieldId) => {
    setFieldPhotos((prev) => {
      const next = { ...prev };
      delete next[fieldId];
      return next;
    });
  };

  const isFieldValueNA = (resp) => {
    const str = String(resp?.value ?? "").trim().toUpperCase();
    return str === "NA" || str === "N/A";
  };

  // Per-point live photo list for evidence counts & submission
  const pointPhotoList = (checkSheet?.fields || [])
    .map((f) => fieldPhotos[f.fieldId])
    .filter((p) => Boolean(p?.url));
  const totalAttachedPhotosCount = pointPhotoList.length;

  // Effective mandatory photo count (NA selections waive photo requirement)
  const hasPerPointRequired = (checkSheet?.fields || []).some((f) => f.requiresPhoto);
  const applicableRequiredPointsCount = (checkSheet?.fields || []).filter(
    (f) => f.requiresPhoto && !isFieldValueNA(responses[f.fieldId])
  ).length;
  const applicableFieldsCount = (checkSheet?.fields || []).filter(
    (f) => !isFieldValueNA(responses[f.fieldId])
  ).length;
  const effectiveMandatoryPhotoCount = hasPerPointRequired
    ? Math.min(checkSheet?.mandatoryPhotoCount || 0, applicableRequiredPointsCount)
    : Math.min(checkSheet?.mandatoryPhotoCount || 0, applicableFieldsCount);

  // Calculate live compliance score
  const responseList = Object.values(responses);
  const defectCount = responseList.filter((r) => r.isConforming === false).length;
  const totalCount = checkSheet?.fields?.length || 1;
  const currentCompliance = Math.max(
    0,
    Math.round(((totalCount - defectCount) / totalCount) * 100)
  );

  // Submit check sheet
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");

    // 1. Validate per-point mandatory photos (optional when operator selects NA)
    const missingPointPhotos = (checkSheet.fields || []).filter(
      (f) => f.requiresPhoto && !isFieldValueNA(responses[f.fieldId]) && !fieldPhotos[f.fieldId]?.url
    );
    if (missingPointPhotos.length > 0) {
      setErrorMessage(
        `Please capture a live photo for required point(s): ${missingPointPhotos
          .map((f) => f.label)
          .join(", ")}`
      );
      return;
    }

    // 2. Validate overall mandatory photo count across applicable (non-NA) checkpoints
    if (effectiveMandatoryPhotoCount > 0 && pointPhotoList.length < effectiveMandatoryPhotoCount) {
      setErrorMessage(
        `Please capture at least ${effectiveMandatoryPhotoCount} live checkpoint photograph(s) before submitting.`
      );
      return;
    }

    if (!digitalSignChecked) {
      setErrorMessage("Please confirm and digitally sign the operational verification statement below.");
      return;
    }

    try {
      setSubmitting(true);

      // Build structured responses array
      const payloadResponses = (checkSheet.fields || []).map((f) => {
        const resp = responses[f.fieldId] || {};
        return {
          fieldId: f.fieldId,
          label: f.label,
          fieldType: f.fieldType,
          value: resp.value,
          unit: f.unit || "",
          isConforming: resp.isConforming !== false,
          remarks: resp.remarks || "",
          photoUrl: fieldPhotos[f.fieldId]?.url || "",
        };
      });

      const payload = {
        checkSheetId: checkSheet._id,
        departmentId: checkSheet.department?._id || checkSheet.department,
        shiftId:
          checkSheet.allowedShifts?.[0]?._id ||
          checkSheet.allowedShifts?.[0] ||
          currentUser?.shift ||
          "67431c3c983d5a2d12345678", // Fallback Shift A
        responses: payloadResponses,
        photos: pointPhotoList.map((p) => ({
          url: p.url,
          caption: p.caption,
          fieldId: p.fieldId || "",
          fileSizeKb: p.fileSizeKb,
          mimeType: p.mimeType,
        })),
        startedAt: startedAtIso,
        submissionDate: executionDate,
        notes: operatorNotes,
      };

      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit checksheet");
      }

      setSubmittedSuccess(data.submission);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center space-y-3 font-sans">
        <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs text-slate-500">Loading check sheet wizard...</p>
      </div>
    );
  }

  if (submittedSuccess) {
    return (
      <div className="w-full max-w-3xl mx-auto py-12 px-4 text-center space-y-6 animate-fadeIn font-sans">
        <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 mx-auto shadow-xs">
          <CheckCircle2 className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <span className="text-[10px] font-bold tracking-wider uppercase px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
            Submission Dispatched Successfully
          </span>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            Check Sheet Queued for Supervisor Review
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {checkSheet.title} ({checkSheet.code}) has been committed to the live supervisor approval queue and logged in the immutable audit trail.
          </p>
        </div>

        {/* Submission Details Card */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200 text-left space-y-3 shadow-xs">
          <div className="flex items-center justify-between text-xs pb-3 border-b border-slate-100">
            <span className="text-slate-500">Submission Reference ID</span>
            <span className="font-mono font-bold text-slate-900">{submittedSuccess._id}</span>
          </div>
          <div className="flex items-center justify-between text-xs pb-3 border-b border-slate-100">
            <span className="text-slate-500">Compliance Index</span>
            <span className="font-bold text-indigo-600 font-mono">{submittedSuccess.complianceScore}%</span>
          </div>
          <div className="flex items-center justify-between text-xs pb-3 border-b border-slate-100">
            <span className="text-slate-500">Defects / Non-Conformances</span>
            <span className={submittedSuccess.hasDefects ? "text-rose-600 font-bold" : "text-emerald-600 font-bold"}>
              {submittedSuccess.hasDefects ? "Flagged for Correction" : "Zero Defects"}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">Evidence Uploads</span>
            <span className="text-slate-900 font-medium">
              {(submittedSuccess.photos?.length ?? totalAttachedPhotosCount)} live photograph(s) attached
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-4">
          <Link
            href="/operator"
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-xs"
          >
            Back to Shift Taskboard
          </Link>
        </div>
      </div>
    );
  }

  if (!loading && currentUser && !hasModuleAccess(currentUser, "checksheets")) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-white border border-slate-200 rounded-2xl shadow-xs text-center space-y-4 font-sans">
        <ShieldCheck className="w-10 h-10 text-indigo-600 mx-auto" />
        <h3 className="text-lg font-bold text-slate-900">Checksheets Module Restricted</h3>
        <p className="text-xs text-slate-600">
          Your account does not have permission to execute checksheets.
        </p>
        <Link
          href={getRoleHomePath(currentUser)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold shadow-xs"
        >
          <span>Go to Assigned Workspace →</span>
        </Link>
      </div>
    );
  }

  if (
    !loading &&
    currentUser &&
    checkSheet &&
    !canAccessDepartmentChecksheet(currentUser, checkSheet)
  ) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-white border border-slate-200 rounded-2xl shadow-xs text-center space-y-4 font-sans">
        <ShieldCheck className="w-10 h-10 text-amber-600 mx-auto" />
        <h3 className="text-lg font-bold text-slate-900">Department Checksheet Restricted</h3>
        <p className="text-xs text-slate-600">
          This checksheet belongs to another department. Your account is scoped exclusively to{" "}
          <b>{currentUser.department?.name || "your assigned department"}</b>.
        </p>
        <Link
          href="/operator/checksheets"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold shadow-xs"
        >
          <span>Back to Department Checksheets →</span>
        </Link>
      </div>
    );
  }

  if (!checkSheet) {
    return (
      <div className="py-20 text-center space-y-4 font-sans">
        <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
        <h3 className="text-lg font-bold text-slate-900">Check Sheet Not Found</h3>
        <p className="text-xs text-slate-500">{errorMessage || "The requested template does not exist."}</p>
        <Link
          href="/operator"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold shadow-xs"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Tasks</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-2 w-full font-sans max-w-7xl mx-auto">
      {/* Top Header & Breadcrumb Bar (Spans 100% full width) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <Link
            href="/operator"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-all p-1.5 rounded-lg hover:bg-slate-100"
            title="Return to Shift Taskboard"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Tasks</span>
          </Link>

          <div className="h-4 w-px bg-slate-200" />

          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-lg">
              {checkSheet.code}
            </span>
            <span className="text-xs text-slate-500 uppercase tracking-wider font-semibold hidden md:inline">
              {checkSheet.category}
            </span>
          </div>
        </div>

        {/* Quick Metadata & Live Compliance Pill */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500">
            <Building2 className="w-3.5 h-3.5 text-slate-400" />
            <span>{checkSheet.department?.name || "Kitchen Operations"}</span>
          </div>

          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-slate-200 text-xs shadow-xs">
            <span className="text-slate-500">Live Score:</span>
            <span
              className={`font-mono font-bold ${
                currentCompliance < 100 ? "text-amber-600" : "text-emerald-600"
              }`}
            >
              {currentCompliance}%
            </span>
            {defectCount > 0 && (
              <span className="text-[10px] text-rose-600 font-semibold">({defectCount} defect)</span>
            )}
          </div>
        </div>
      </div>

      {/* Check Sheet Banner (Compact Full-Width Card) */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
        <div className="space-y-1">
          <h1 className="text-lg sm:text-2xl font-bold text-slate-900 tracking-tight">
            {checkSheet.title}
          </h1>
          <p className="text-xs text-slate-500">
            Bajaj Plant II Canteen Facility &bull; Active Shift Execution &bull; Record all operational telemetry before handover.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 text-xs text-slate-500">
          <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold">
            <Calendar className="w-3.5 h-3.5 text-indigo-600" />
            <span className="text-[11px] text-slate-500">Date:</span>
            <input
              type="date"
              max={todayStr}
              value={executionDate}
              onChange={(e) => {
                const val = e.target.value;
                if (isValidDateStr(val) && val <= todayStr) {
                  setExecutionDate(val);
                }
              }}
              className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none cursor-pointer"
            />
          </label>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>Target SLA: {checkSheet.slaHours}h</span>
          </div>
          {effectiveMandatoryPhotoCount > 0 && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-700 font-semibold">
              <Camera className="w-3.5 h-3.5 text-indigo-600" />
              <span>{effectiveMandatoryPhotoCount} Mandatory Photo</span>
            </div>
          )}
        </div>
      </div>

      {/* Backdated / Previous Date Indicator */}
      {executionDate !== todayStr && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold">
            <Calendar className="w-4 h-4 shrink-0 text-amber-600" />
            <span>
              Logging previous-date checksheet entry for{" "}
              <strong>{executionDate.split("-").reverse().join("/")}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setExecutionDate(todayStr)}
            className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-800 hover:bg-amber-100 cursor-pointer"
          >
            Switch to Today
          </button>
        </div>
      )}

      {/* Error Alert Banner */}
      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 animate-fadeIn">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2-COLUMN BALANCED INDUSTRIAL WORKBENCH (FULL WIDTH, PROPER SPACING)       */}
      {/* ========================================================================= */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-5 w-full items-start">
        {/* LEFT COLUMN: Inspection Parameters & Remarks (Spans 7 of 12 columns) */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          <div className="p-5 rounded-2xl bg-white border border-slate-200 space-y-4 shadow-xs">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <span>Inspection Parameters & Readings</span>
                <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 font-mono text-[10px]">
                  {checkSheet.fields?.length || 0}
                </span>
              </h3>
              <span className="text-[11px] text-slate-400 font-mono">Real-time CCP Guardrails</span>
            </div>

            <div className="space-y-3">
              {(checkSheet.fields || []).map((field, idx) => {
                const currentResp = responses[field.fieldId] || {};
                const isNonConforming = currentResp.isConforming === false;
                const isNA = isFieldValueNA(currentResp);
                const isPhotoRequired = Boolean(field.requiresPhoto && !isNA);

                return (
                  <div
                    key={field.fieldId || idx}
                    className={`p-3.5 sm:p-4 rounded-xl border transition-all ${
                      isNonConforming
                        ? "bg-rose-50/50 border-rose-200"
                        : "bg-slate-50/70 border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      {/* Label & Description */}
                      <div className="space-y-0.5 max-w-md">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">{field.label}</span>
                          {field.isRequired && (
                            <span className="text-[10px] text-rose-500 font-bold">*</span>
                          )}
                          {field.requiresPhoto && (
                            <span
                              className={`text-[9px] px-1.5 py-0.2 rounded border ${
                                isNA
                                  ? "text-slate-500 bg-slate-100 border-slate-200"
                                  : "text-indigo-700 bg-indigo-50 border-indigo-200"
                              }`}
                            >
                              {isNA ? "Photo Optional" : "Photo"}
                            </span>
                          )}
                        </div>
                        {field.fieldType === "number" &&
                          (field.minValue !== null || field.maxValue !== null) && (
                            <p className="text-[10px] text-slate-500 font-mono">
                              Tolerance:{" "}
                              {field.minValue !== null ? `Min: ${field.minValue}${field.unit} ` : ""}
                              {field.maxValue !== null ? `Max: ${field.maxValue}${field.unit}` : ""}
                            </p>
                          )}
                      </div>

                      {/* Controls */}
                      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 w-full sm:w-auto justify-start sm:justify-end">
                        {/* 1. Yes / NA Toggle */}
                        {field.fieldType === "boolean" && (
                          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white border border-slate-200">
                            <button
                              type="button"
                              onClick={() => handleValueChange(field, "Yes")}
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                currentResp.value === "Yes" || currentResp.value === true
                                  ? "bg-emerald-600 text-white shadow-xs"
                                  : "text-slate-500 hover:text-slate-900"
                              }`}
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              onClick={() => handleValueChange(field, "NA")}
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                currentResp.value === "NA"
                                  ? "bg-amber-400 text-slate-950 shadow-xs"
                                  : "text-slate-500 hover:text-slate-900"
                              }`}
                            >
                              NA
                            </button>
                          </div>
                        )}

                        {/* 2. Number Input */}
                        {field.fieldType === "number" && (
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              step="any"
                              value={currentResp.value ?? ""}
                              onChange={(e) => handleValueChange(field, e.target.value)}
                              placeholder="0.0"
                              className={`w-28 bg-white border rounded-xl px-3 py-2 text-xs font-mono text-slate-900 text-right focus:outline-none ${
                                isNonConforming
                                  ? "border-rose-400 focus:border-rose-500"
                                  : "border-slate-200 focus:border-indigo-600"
                              }`}
                            />
                            {field.unit && (
                              <span className="text-xs text-slate-500 font-mono min-w-[20px]">
                                {field.unit}
                              </span>
                            )}
                          </div>
                        )}

                        {/* 3. Select Dropdown */}
                        {field.fieldType === "select" && (
                          <select
                            value={currentResp.value || ""}
                            onChange={(e) => handleValueChange(field, e.target.value)}
                            className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-600"
                          >
                            {(field.options || []).map((opt, oIdx) => (
                              <option key={oIdx} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        )}

                        {/* 4. Text / General */}
                        {(field.fieldType === "text" || field.fieldType === "remarks") && (
                          <input
                            type="text"
                            value={currentResp.value || ""}
                            onChange={(e) => handleValueChange(field, e.target.value)}
                            placeholder="Record observation..."
                            className="w-full sm:w-44 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-600"
                          />
                        )}
                      </div>
                    </div>

                    {/* Per-Point Single Live Photo Capture (Remove & Retake Supported) */}
                    <div className="mt-3 pt-2.5 border-t border-slate-200/70 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-600 flex items-center gap-1.5">
                          <Camera className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Checkpoint Live Photo (1 per point)</span>
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            fieldPhotos[field.fieldId]?.url
                              ? "bg-emerald-100 text-emerald-700"
                              : isPhotoRequired
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {fieldPhotos[field.fieldId]?.url
                            ? "Captured"
                            : isPhotoRequired
                            ? "Required"
                            : isNA && field.requiresPhoto
                            ? "Optional (NA)"
                            : "Optional"}
                        </span>
                      </div>

                      <LivePhotoCapture
                        compact
                        tone="indigo"
                        photoUrl={fieldPhotos[field.fieldId]?.url || ""}
                        meta={
                          fieldPhotos[field.fieldId]
                            ? {
                                sizeKb: fieldPhotos[field.fieldId].fileSizeKb,
                                savedPercent: fieldPhotos[field.fieldId].savedPercent,
                              }
                            : null
                        }
                        label={isPhotoRequired ? "Capture Required Live Photo" : "Capture Live Photo"}
                        onUploaded={(data) => handleFieldPhotoUploaded(field, data)}
                        onRemove={() => handleRemoveFieldPhoto(field.fieldId)}
                        onError={(msg) => setErrorMessage(msg)}
                      />
                    </div>

                    {/* Non-conformance breach alert & defect explanation */}
                    {isNonConforming && (
                      <div className="mt-2.5 pt-2.5 border-t border-rose-200 space-y-1.5 animate-fadeIn">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Critical Parameter Breach Detected!</span>
                        </div>
                        <input
                          type="text"
                          placeholder="Provide mandatory defect details and immediate corrective action..."
                          value={currentResp.remarks || ""}
                          onChange={(e) => handleRemarksChange(field.fieldId, e.target.value)}
                          className="w-full bg-white border border-rose-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-rose-500"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Operator Remarks / Observations */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200 space-y-2 shadow-xs">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-900 block">
              Shift Observations & Handover Remarks
            </label>
            <textarea
              rows={3}
              value={operatorNotes}
              onChange={(e) => setOperatorNotes(e.target.value)}
              placeholder="Record any equipment noises, calibration notes, or specific handover instructions for Shift B..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600 focus:bg-white"
            />
          </div>
        </div>

        {/* RIGHT COLUMN: Evidence, Verification & Dispatch Cockpit (Spans 5 of 12 columns) */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-4 lg:sticky lg:top-4">
          {/* 1. Quality & Compliance Scorecard */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200 space-y-3 shadow-xs">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold uppercase tracking-wider text-slate-500">Quality Index</span>
              <span className="text-[10px] text-slate-400 font-mono">Real-Time Evaluation</span>
            </div>

            <div className="flex items-baseline justify-between pt-1">
              <div className="text-3xl font-extrabold font-mono text-indigo-600">
                {currentCompliance}%
              </div>
              <div className="text-right">
                <div className="text-xs font-semibold text-slate-900">
                  {totalCount - defectCount} / {totalCount} Conforming
                </div>
                <div className={`text-[10px] font-bold ${defectCount > 0 ? "text-rose-600" : "text-emerald-600"}`}>
                  {defectCount > 0 ? `${defectCount} Defect Flagged` : "Zero Defects"}
                </div>
              </div>
            </div>

            <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  currentCompliance < 100 ? "bg-amber-500" : "bg-emerald-500"
                }`}
                style={{ width: `${currentCompliance}%` }}
              />
            </div>
          </div>

          {/* 2. Read-only Checkpoint Photo Evidence Summary */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <Camera className="w-4 h-4 text-indigo-600" />
                <span>Photo Evidence</span>
              </h3>
              <span
                className={`text-[10px] font-mono font-bold ${
                  totalAttachedPhotosCount >= effectiveMandatoryPhotoCount
                    ? "text-emerald-600"
                    : "text-amber-600"
                }`}
              >
                {totalAttachedPhotosCount} / {effectiveMandatoryPhotoCount} Minimum
              </span>
            </div>

            <div
              className={`p-3 rounded-xl border text-[11px] font-semibold flex items-center justify-between ${
                pointPhotoList.length > 0
                  ? "bg-emerald-50/70 border-emerald-200 text-emerald-800"
                  : "bg-slate-50 border-slate-200 text-slate-600"
              }`}
            >
              <span>Checkpoint Live Photos</span>
              <span className="font-mono">
                {pointPhotoList.length} / {checkSheet.fields?.length || 0} Captured
              </span>
            </div>

            {pointPhotoList.length > 0 ? (
              <div className="grid grid-cols-3 gap-2">
                {pointPhotoList.map((p, idx) => (
                  <div
                    key={p.fieldId || idx}
                    className="rounded-lg overflow-hidden border border-emerald-200 aspect-square bg-slate-100"
                    title={p.caption}
                  >
                    <img
                      src={p.url}
                      alt={p.caption || "Point photo"}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Capture live photos directly on each inspection point on the left. Wrong photos can be removed or retaken anytime.
              </p>
            )}
          </div>

          {/* 3. Operator Attestation & Submit CTA */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200 space-y-4 shadow-xs">
            <div className="flex items-start gap-2.5">
              <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-100 shrink-0 mt-0.5">
                <Fingerprint className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Digital Verification
                </h4>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  I certify that all readings reflect true physical measurements on the floor.
                </p>
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={digitalSignChecked}
                onChange={(e) => setDigitalSignChecked(e.target.checked)}
                className="w-4 h-4 rounded accent-indigo-600 mt-0.5"
              />
              <span className="text-[11px] font-semibold text-slate-700 leading-snug">
                I, <strong className="text-slate-900">{currentUser?.name || "Ramesh Pawar"}</strong> ({currentUser?.employeeId || "BAJAJ-OP-01"}), confirm and submit this checksheet.
              </span>
            </label>

            {/* Submit Action */}
            <div className="space-y-2 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-brand hover:bg-primary-hover text-white text-sm font-bold transition-all shadow-xs active:scale-[0.98] disabled:opacity-50 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Dispatching Submission...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Submit for Supervisor Approval</span>
                  </>
                )}
              </button>

              <Link
                href="/operator"
                className="w-full block text-center py-2 text-xs font-semibold text-slate-500 hover:text-slate-700 transition-colors"
              >
                Cancel & Return to Tasks
              </Link>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
