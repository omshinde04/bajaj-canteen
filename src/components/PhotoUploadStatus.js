"use client";

import React from "react";
import { CheckCircle2 } from "lucide-react";
import { Spinner } from "@/components/ui/loader";
import { formatSizeKb } from "@/lib/image-upload";
import { cn } from "@/lib/utils";

/**
 * Shared green confirmation badge shown after a photo finishes uploading.
 */
export function UploadSuccessBadge({
  sizeKb,
  savedPercent = 0,
  overlay = false,
  className,
}) {
  const sizeLabel = formatSizeKb(sizeKb);
  const details = [
    sizeLabel,
    savedPercent >= 5 ? `-${savedPercent}%` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  if (overlay) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600/95 text-white text-[10px] font-bold shadow-xs",
          className
        )}
      >
        <CheckCircle2 className="w-3 h-3 shrink-0" />
        <span>Uploaded{sizeLabel ? ` · ${sizeLabel}` : ""}</span>
      </span>
    );
  }

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold",
        className
      )}
      role="status"
      aria-live="polite"
    >
      <span className="inline-flex items-center gap-1.5">
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>Photo uploaded</span>
      </span>
      {details && (
        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 shrink-0">
          {details}
        </span>
      )}
    </div>
  );
}

/**
 * Shared uploading spinner label helper.
 */
export function getUploadStageText(stage) {
  if (stage === "compressing") return "Optimizing photo size...";
  return "Uploading photo...";
}

/**
 * Shared inline spinner indicator for photo upload boxes.
 */
export function UploadSpinner({ size = "sm", className }) {
  return <Spinner size={size} className={cn("text-indigo-600", className)} />;
}
