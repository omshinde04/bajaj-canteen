"use client";

import React from "react";
import { Calendar, History } from "lucide-react";
import { formatISTDateLabel } from "@/lib/ist-date";
import { cn } from "@/lib/utils";

/**
 * Shared IST Date Filter Control with Today / Yesterday presets, optional All toggle,
 * and native date picker capped at today's IST date.
 */
export function DateFilterControl({
  selectedDate,
  todayStr,
  yesterdayStr,
  onDateChange,
  allowAll = false,
  compact = false,
  className,
}) {
  const isAll = selectedDate === "ALL";
  const isToday = Boolean(todayStr && selectedDate === todayStr);
  const isYesterday = Boolean(yesterdayStr && selectedDate === yesterdayStr);

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 flex-wrap",
        className
      )}
    >
      {/* Quick Presets */}
      <div className="inline-flex items-center bg-slate-100 border border-slate-200/90 rounded-xl p-0.5 text-[11px] font-semibold">
        <button
          type="button"
          onClick={() => todayStr && onDateChange(todayStr)}
          className={cn(
            "px-2.5 py-1.5 rounded-lg transition cursor-pointer whitespace-nowrap",
            isToday
              ? "bg-white text-brand font-bold shadow-2xs"
              : "text-slate-600 hover:text-slate-900"
          )}
        >
          Today
        </button>
        <button
          type="button"
          onClick={() => yesterdayStr && onDateChange(yesterdayStr)}
          className={cn(
            "px-2.5 py-1.5 rounded-lg transition cursor-pointer whitespace-nowrap",
            isYesterday
              ? "bg-white text-brand font-bold shadow-2xs"
              : "text-slate-600 hover:text-slate-900"
          )}
        >
          Yesterday
        </button>
        {allowAll && (
          <button
            type="button"
            onClick={() => onDateChange("ALL")}
            className={cn(
              "px-2.5 py-1.5 rounded-lg transition cursor-pointer whitespace-nowrap",
              isAll
                ? "bg-white text-brand font-bold shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            )}
          >
            All Dates
          </button>
        )}
      </div>

      {/* Native Date Input */}
      <div
        className={cn(
          "flex items-center gap-1.5 bg-white border rounded-xl px-2.5 shadow-2xs",
          compact ? "h-9" : "h-9 sm:h-10",
          !isToday && !isAll ? "border-amber-300 bg-amber-50/40" : "border-slate-200/90"
        )}
      >
        <Calendar
          className={cn(
            "w-3.5 h-3.5 shrink-0",
            !isToday && !isAll ? "text-amber-600" : "text-brand"
          )}
        />
        <input
          type="date"
          value={isAll ? "" : selectedDate || ""}
          max={todayStr || undefined}
          onChange={(e) => {
            const val = e.target.value;
            if (val) onDateChange(val);
          }}
          aria-label="Filter by date"
          className="bg-transparent text-xs font-mono font-semibold text-slate-900 focus:outline-none tabular-nums cursor-pointer min-w-[115px]"
        />
      </div>
    </div>
  );
}

/**
 * Compact banner shown whenever a dashboard is filtered to a past date instead of Today.
 */
export function HistoricalDateBanner({
  selectedDate,
  todayStr,
  onBackToToday,
  className,
}) {
  if (!selectedDate || !todayStr || selectedDate === todayStr || selectedDate === "ALL") {
    return null;
  }

  return (
    <div
      className={cn(
        "rounded-2xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-amber-900",
        className
      )}
    >
      <div className="flex items-center gap-2 min-w-0">
        <History className="w-4 h-4 text-amber-600 shrink-0" />
        <span className="truncate">
          Viewing historical data for{" "}
          <strong className="font-mono">{formatISTDateLabel(selectedDate)}</strong> ({selectedDate})
        </span>
      </div>
      <button
        type="button"
        onClick={onBackToToday}
        className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-amber-800 hover:bg-amber-100 text-[11px] font-bold shrink-0 cursor-pointer transition"
      >
        Back to Today
      </button>
    </div>
  );
}
