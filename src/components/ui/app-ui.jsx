"use client";

import React from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * Unified commercial brand mark shared across Sidebars, Mobile Headers, and Auth screens.
 */
export function BrandMark({
  title = "SAVORA",
  badge = "FLOOR",
  subtitle = "Bajaj Auto Plant II",
  compact = false,
  badgeTone = "brand",
  className = "",
}) {
  const pillStyle =
    badgeTone === "navy"
      ? "bg-navy text-white border-navy"
      : badgeTone === "emerald"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : "bg-primary-soft text-brand border-primary-border";

  return (
    <div className={cn("flex items-center min-w-0", compact ? "gap-2" : "gap-3", className)}>
      <img
        src="/logos/savora-logo.svg"
        alt="Savora Canteen"
        className={cn(
          "rounded-xl shadow-xs shrink-0",
          compact ? "w-7 h-7 rounded-lg" : "w-9 h-9"
        )}
      />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={cn(
              "font-extrabold tracking-tight text-navy truncate leading-tight",
              compact ? "text-xs" : "text-sm"
            )}
          >
            {title}
          </span>
          {badge && !compact && (
            <span
              className={cn(
                "text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 leading-none",
                pillStyle
              )}
            >
              {badge}
            </span>
          )}
        </div>
        {subtitle && (
          <p
            className={cn(
              "font-medium truncate leading-tight",
              compact ? "text-[10px] text-emerald-700" : "text-[11px] text-slate-500 mt-0.5"
            )}
          >
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Shared commercial responsive page header across Admin & Operator views.
 */
export function PageHeader({
  icon: Icon,
  eyebrow,
  eyebrowRight,
  title,
  subtitle,
  actions,
  className = "",
}) {
  return (
    <div
      className={cn(
        "app-card-surface p-3.5 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3",
        className
      )}
    >
      <div className="flex items-start gap-3 min-w-0">
        {Icon && (
          <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-navy text-white flex items-center justify-center shrink-0 shadow-xs">
            <Icon className="w-5 h-5" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          {(eyebrow || eyebrowRight) && (
            <div className="flex items-center gap-1.5 flex-wrap mb-1">
              {eyebrow}
              {eyebrowRight}
            </div>
          )}
          <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-navy truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="text-[11px] sm:text-xs text-slate-500 truncate mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>

      {actions && (
        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}

const KPI_TONES = {
  brand: {
    card: "",
    label: "text-slate-500",
    value: "text-navy",
    sub: "text-slate-500",
    iconBox: "bg-primary-soft text-brand",
  },
  navy: {
    card: "",
    label: "text-slate-500",
    value: "text-navy",
    sub: "text-slate-500",
    iconBox: "bg-slate-100 text-navy",
  },
  emerald: {
    card: "bg-emerald-50/40 border-emerald-200/80",
    label: "text-emerald-800",
    value: "text-emerald-700",
    sub: "text-emerald-700/80",
    iconBox: "bg-emerald-100 text-emerald-700",
  },
  amber: {
    card: "bg-amber-50/40 border-amber-200/80",
    label: "text-amber-800",
    value: "text-amber-700",
    sub: "text-amber-700/80",
    iconBox: "bg-amber-100 text-amber-700",
  },
  rose: {
    card: "bg-rose-50/40 border-rose-200/80",
    label: "text-rose-800",
    value: "text-rose-700",
    sub: "text-rose-700/80",
    iconBox: "bg-rose-100 text-rose-700",
  },
};

/**
 * Shared 2x2 mobile / 4-column desktop executive KPI tile.
 */
export function KpiStatCard({
  label,
  value,
  subtitle,
  icon: Icon,
  tone = "brand",
  className = "",
}) {
  const palette = KPI_TONES[tone] || KPI_TONES.brand;

  return (
    <Card className={cn("p-3.5 sm:p-4 space-y-1", palette.card, className)}>
      <div className="flex items-center justify-between gap-1">
        <span className={cn("text-[10px] sm:text-[11px] font-bold uppercase tracking-wider truncate", palette.label)}>
          {label}
        </span>
        {Icon && (
          <span className={cn("w-7 h-7 rounded-xl flex items-center justify-center shrink-0", palette.iconBox)}>
            <Icon className="w-3.5 h-3.5" />
          </span>
        )}
      </div>
      <div className={cn("text-xl sm:text-2xl font-extrabold font-mono tabular-nums truncate", palette.value)}>
        {value}
      </div>
      {subtitle && (
        <p className={cn("text-[10px] truncate", palette.sub)}>{subtitle}</p>
      )}
    </Card>
  );
}
