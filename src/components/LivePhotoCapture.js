"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Camera,
  RotateCcw,
  Trash2,
  Maximize2,
  X,
  Upload,
  Check,
  AlertCircle,
} from "lucide-react";
import { uploadEvidencePhoto } from "@/lib/image-upload";
import {
  UploadSpinner,
  UploadSuccessBadge,
  getUploadStageText,
} from "@/components/PhotoUploadStatus";

function isMobileCaptureDevice() {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent || "";
  return (
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

/**
 * Reusable Single-Slot Live Photo Capture & Upload Component.
 * - On mobile devices: triggers native rear camera (`capture="environment"`).
 * - On desktop/laptop: opens live webcam viewfinder modal with Capture, Retake & File Fallback.
 * - Supports unlimited Remove + Retake / Reclick cycles cleanly.
 */
export default function LivePhotoCapture({
  photoUrl = "",
  meta = null, // { sizeKb, savedPercent }
  onUploaded, // ({ url, sizeKb, savedPercent, mimeType, filename }) => void
  onRemove, // () => void
  onError, // (message) => void
  label = "Capture Live Photo",
  hint = "Live camera capture • Retake or remove anytime",
  compact = false,
  tone = "indigo", // "indigo" | "emerald" | "amber" | "cobalt"
  disabled = false,
  allowFileFallback = false,
}) {
  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [uploading, setUploading] = useState(false);
  const [uploadStage, setUploadStage] = useState("");
  const [localError, setLocalError] = useState("");
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [capturedPreviewUrl, setCapturedPreviewUrl] = useState("");
  const [capturedBlob, setCapturedBlob] = useState(null);
  const [previewLightboxOpen, setPreviewLightboxOpen] = useState(false);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopCameraStream();
      if (capturedPreviewUrl) {
        URL.revokeObjectURL(capturedPreviewUrl);
      }
    };
  }, [stopCameraStream, capturedPreviewUrl]);

  const reportError = (msg) => {
    setLocalError(msg);
    onError?.(msg);
  };

  const processAndUploadFile = async (file) => {
    if (!file) return;
    setUploading(true);
    setUploadStage("compressing");
    setLocalError("");

    try {
      const data = await uploadEvidencePhoto(file, {
        onStage: (stage) => setUploadStage(stage),
      });
      onUploaded?.({
        url: data.url,
        sizeKb: data.sizeKb,
        savedPercent: data.savedPercent,
        mimeType: data.mimeType || "image/jpeg",
        filename: data.filename || file.name || `live_${Date.now()}.jpg`,
      });
    } catch (err) {
      reportError(err.message || "Photo upload failed. Please try again.");
    } finally {
      setUploading(false);
      setUploadStage("");
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await processAndUploadFile(file);
  };

  const startLiveCamera = async () => {
    setCameraError("");
    if (capturedPreviewUrl) {
      URL.revokeObjectURL(capturedPreviewUrl);
      setCapturedPreviewUrl("");
    }
    setCapturedBlob(null);
    setCameraModalOpen(true);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Live browser camera is unavailable here. Use device camera / file upload below.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch {
      setCameraError(
        "Camera permission blocked or no camera detected. Enable camera access or use upload below."
      );
    }
  };

  const closeCameraModal = () => {
    stopCameraStream();
    if (capturedPreviewUrl) {
      URL.revokeObjectURL(capturedPreviewUrl);
      setCapturedPreviewUrl("");
    }
    setCapturedBlob(null);
    setCameraError("");
    setCameraModalOpen(false);
  };

  const handleShutterClick = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        stopCameraStream();
        const preview = URL.createObjectURL(blob);
        setCapturedBlob(blob);
        setCapturedPreviewUrl(preview);
      },
      "image/jpeg",
      0.92
    );
  };

  const handleConfirmCaptured = async () => {
    if (!capturedBlob) return;
    const file = new File([capturedBlob], `live_photo_${Date.now()}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
    closeCameraModal();
    await processAndUploadFile(file);
  };

  const handleTriggerCapture = () => {
    if (disabled || uploading) return;
    setLocalError("");

    // On mobile/touch devices, open native live rear camera immediately
    if (isMobileCaptureDevice()) {
      fileInputRef.current?.click();
      return;
    }

    // On desktop/laptop, open live camera viewfinder modal (with instant fallback if no webcam)
    if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
      startLiveCamera();
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleRemove = () => {
    setLocalError("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    onRemove?.();
  };

  const toneStyles = {
    indigo: {
      border: "border-slate-200 hover:border-indigo-500 bg-slate-50",
      iconBg: "bg-indigo-50 text-indigo-600",
      btn: "text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border-indigo-200",
    },
    emerald: {
      border: "border-emerald-300 hover:border-emerald-600 bg-emerald-50/30",
      iconBg: "bg-emerald-100 text-emerald-700",
      btn: "text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200",
    },
    amber: {
      border: "border-slate-200 hover:border-amber-500 bg-slate-50",
      iconBg: "bg-amber-100 text-amber-700",
      btn: "text-amber-800 bg-amber-50 hover:bg-amber-100 border-amber-200",
    },
    cobalt: {
      border: "border-blue-300 hover:border-brand bg-blue-50/30",
      iconBg: "bg-blue-100 text-brand",
      btn: "text-brand bg-blue-50 hover:bg-blue-100 border-blue-200",
    },
  }[tone] || {
    border: "border-slate-200 hover:border-indigo-500 bg-slate-50",
    iconBg: "bg-indigo-50 text-indigo-600",
    btn: "text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border-indigo-200",
  };

  return (
    <div className="space-y-1.5">
      {/* Hidden native rear-camera capture input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        disabled={disabled || uploading}
        onChange={handleFileChange}
        className="hidden"
      />

      {photoUrl ? (
        compact ? (
          /* COMPACT PER-CHECKPOINT UPLOADED PREVIEW */
          <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 p-2 rounded-xl bg-emerald-50/70 border border-emerald-200">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setPreviewLightboxOpen(true)}
                className="relative w-12 h-12 rounded-lg overflow-hidden border border-emerald-300 shrink-0 group cursor-pointer"
                title="View full photo"
              >
                <img
                  src={photoUrl}
                  alt="Captured evidence"
                  className="w-full h-full object-cover"
                />
                <span className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition">
                  <Maximize2 className="w-3.5 h-3.5" />
                </span>
              </button>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-emerald-800 flex items-center gap-1">
                  <Check className="w-3 h-3 shrink-0" />
                  <span>Live Photo Attached</span>
                </div>
                {meta?.sizeKb ? (
                  <UploadSuccessBadge
                    sizeKb={meta.sizeKb}
                    savedPercent={meta.savedPercent}
                    className="border-0 p-0 bg-transparent mt-0.5"
                  />
                ) : (
                  <span className="text-[10px] text-emerald-700 block">
                    Tap photo to preview
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={disabled || uploading}
                onClick={handleTriggerCapture}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold transition cursor-pointer disabled:opacity-50"
              >
                {uploading ? (
                  <UploadSpinner size="sm" />
                ) : (
                  <RotateCcw className="w-3 h-3" />
                )}
                <span>{uploading ? "Uploading..." : "Retake"}</span>
              </button>

              {onRemove && (
                <button
                  type="button"
                  disabled={disabled || uploading}
                  onClick={handleRemove}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 text-[11px] font-bold transition cursor-pointer disabled:opacity-50"
                  title="Remove wrong photo"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          /* FULL CARD UPLOADED PREVIEW (COUNTERS / TEA / GENERAL) */
          <div className="space-y-2">
            <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-emerald-200 bg-slate-100">
              <img
                src={photoUrl}
                alt="Captured proof"
                className="w-full h-full object-cover"
              />
              {meta?.sizeKb && (
                <div className="absolute top-2 left-2">
                  <UploadSuccessBadge overlay sizeKb={meta.sizeKb} />
                </div>
              )}
              <button
                type="button"
                onClick={() => setPreviewLightboxOpen(true)}
                className="absolute bottom-2 left-2 px-2.5 py-1 bg-black/75 hover:bg-black text-white text-[10px] font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer transition"
              >
                <Maximize2 className="w-3 h-3" />
                <span>Preview</span>
              </button>

              <div className="absolute bottom-2 right-2 flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={disabled || uploading}
                  onClick={handleTriggerCapture}
                  className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold rounded-lg inline-flex items-center gap-1 cursor-pointer shadow-xs transition disabled:opacity-50"
                >
                  {uploading ? (
                    <UploadSpinner size="sm" />
                  ) : (
                    <RotateCcw className="w-3 h-3" />
                  )}
                  <span>{uploading ? "Uploading..." : "Retake"}</span>
                </button>
                {onRemove && (
                  <button
                    type="button"
                    disabled={disabled || uploading}
                    onClick={handleRemove}
                    aria-label="Remove photo"
                    className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold rounded-lg inline-flex items-center gap-1 cursor-pointer shadow-xs transition disabled:opacity-50"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            </div>

            {meta?.sizeKb && (
              <UploadSuccessBadge
                sizeKb={meta.sizeKb}
                savedPercent={meta.savedPercent}
              />
            )}
          </div>
        )
      ) : compact ? (
        /* COMPACT EMPTY CAPTURE BUTTON (CHECKSHEET POINT) */
        <button
          type="button"
          disabled={disabled || uploading}
          onClick={handleTriggerCapture}
          className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer disabled:opacity-60 ${
            uploading ? "bg-indigo-50 border-indigo-300 text-indigo-700 cursor-wait" : toneStyles.btn
          }`}
        >
          {uploading ? <UploadSpinner size="sm" /> : <Camera className="w-3.5 h-3.5" />}
          <span>{uploading ? getUploadStageText(uploadStage) : label}</span>
        </button>
      ) : (
        /* FULL CARD EMPTY CAPTURE DROPZONE */
        <button
          type="button"
          disabled={disabled || uploading}
          onClick={handleTriggerCapture}
          className={`w-full flex items-center gap-3 p-3.5 border-2 border-dashed rounded-xl transition text-left cursor-pointer active:scale-[0.99] disabled:opacity-60 ${
            uploading ? "border-indigo-400 bg-indigo-50/40 cursor-wait" : toneStyles.border
          }`}
        >
          <span
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${toneStyles.iconBg}`}
          >
            {uploading ? (
              <UploadSpinner size="default" />
            ) : (
              <Camera className="w-5 h-5" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <span className="text-xs font-bold text-slate-900 block">
              {uploading ? getUploadStageText(uploadStage) : label}
            </span>
            <span className="text-[11px] text-slate-500 block truncate">
              {uploading ? "Auto-optimizing live photo for fast upload" : hint}
            </span>
          </div>
        </button>
      )}

      {localError && (
        <p className="text-[11px] font-medium text-rose-600 flex items-center gap-1">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>{localError}</span>
        </p>
      )}

      {/* LIVE CAMERA VIEWFINDER MODAL (DESKTOP / LAPTOP) */}
      {cameraModalOpen && (
        <div className="fixed inset-0 z-[90] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Camera className="w-4 h-4" />
                </span>
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Live Camera Capture</h4>
                  <p className="text-[10px] text-slate-500">
                    Click a live photo or retake before uploading
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeCameraModal}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close camera"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              {cameraError ? (
                <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-3">
                  <AlertCircle className="w-8 h-8 text-amber-500 mx-auto" />
                  <p className="text-xs text-slate-700 font-medium">{cameraError}</p>
                  <button
                    type="button"
                    onClick={() => {
                      closeCameraModal();
                      fileInputRef.current?.click();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Open Device Camera / Photo</span>
                  </button>
                </div>
              ) : capturedPreviewUrl ? (
                <div className="space-y-3">
                  <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-900 border border-slate-200">
                    <img
                      src={capturedPreviewUrl}
                      alt="Captured preview"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={startLiveCamera}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Retake</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmCaptured}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Use &amp; Upload Photo</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-900 border border-slate-200">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    {allowFileFallback ? (
                      <button
                        type="button"
                        onClick={() => {
                          closeCameraModal();
                          fileInputRef.current?.click();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-[11px] font-semibold cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload File</span>
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      onClick={handleShutterClick}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Capture Live Photo</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* LIGHTBOX FULL PHOTO PREVIEW */}
      {previewLightboxOpen && photoUrl && (
        <div
          className="fixed inset-0 z-[95] bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewLightboxOpen(false)}
        >
          <div
            className="relative max-w-3xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-200 p-3 space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold text-slate-800">Photo Evidence Preview</span>
              <button
                type="button"
                onClick={() => setPreviewLightboxOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={photoUrl}
              alt="Full Evidence"
              className="w-full max-h-[75dvh] object-contain rounded-xl bg-slate-900"
            />
          </div>
        </div>
      )}
    </div>
  );
}
