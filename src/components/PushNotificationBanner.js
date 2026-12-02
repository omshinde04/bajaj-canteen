"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ListItem } from "konsta/react";
import {
  BellRing,
  BellOff,
  Send,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import { Spinner } from "@/components/ui/loader";
import { usePwa } from "@/components/PwaPlatformProvider";
import {
  syncExistingPushSubscription,
  enableBrowserPush,
  disableBrowserPush,
  sendTestPush,
} from "@/lib/browser-push";

export default function PushNotificationBanner({
  variant = "compact", // "compact" | "banner" | "list-item"
  onCloseSheet,
}) {
  const { openInstallGuide } = usePwa();
  const [state, setState] = useState({
    loading: true,
    busy: false,
    configured: true,
    supported: true,
    subscribed: false,
    permission: "default",
    needsIosInstall: false,
    deviceCount: 0,
    feedback: "",
    error: "",
  });

  const refreshStatus = useCallback(async () => {
    try {
      const info = await syncExistingPushSubscription();
      setState((prev) => ({
        ...prev,
        loading: false,
        configured: info.configured,
        supported: info.supported,
        subscribed: info.subscribed,
        permission: info.permission,
        needsIosInstall: info.needsIosInstall,
        deviceCount: info.deviceCount || 0,
      }));
    } catch {
      setState((prev) => ({ ...prev, loading: false }));
    }
  }, []);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  const handleEnable = async () => {
    if (state.needsIosInstall) {
      if (onCloseSheet) onCloseSheet();
      openInstallGuide();
      return;
    }

    setState((prev) => ({ ...prev, busy: true, error: "", feedback: "" }));
    const res = await enableBrowserPush();
    if (res.success) {
      await refreshStatus();
      setState((prev) => ({
        ...prev,
        busy: false,
        subscribed: true,
        feedback: "Lock-screen alerts activated on this device!",
      }));
    } else {
      setState((prev) => ({
        ...prev,
        busy: false,
        permission: res.permission || prev.permission,
        error: res.error || "Could not enable push alerts.",
      }));
    }
  };

  const handleDisable = async () => {
    setState((prev) => ({ ...prev, busy: true, error: "", feedback: "" }));
    await disableBrowserPush();
    await refreshStatus();
    setState((prev) => ({
      ...prev,
      busy: false,
      subscribed: false,
      feedback: "Push alerts muted on this device.",
    }));
  };

  const handleTest = async () => {
    setState((prev) => ({ ...prev, busy: true, error: "", feedback: "" }));
    const res = await sendTestPush();
    setState((prev) => ({
      ...prev,
      busy: false,
      feedback: res?.success ? res.message : "",
      error: res?.success ? "" : res?.error || "Test push failed.",
    }));
  };

  if (state.loading) {
    return null;
  }

  // Konsta Mobile Sheet List Item variant
  if (variant === "list-item") {
    return (
      <ListItem
        link
        title={
          state.needsIosInstall
            ? "Install App for Push Alerts"
            : state.subscribed
            ? "Lock-Screen Alerts Active"
            : "Enable Mobile Push Alerts"
        }
        subtitle={
          state.needsIosInstall
            ? "iOS requires Add to Home Screen first"
            : state.subscribed
            ? "Tap to send a live test alert"
            : state.permission === "denied"
            ? "Blocked in browser settings"
            : "Get instant alerts even when closed"
        }
        media={
          state.subscribed ? (
            <BellRing className="w-5 h-5 text-emerald-600" />
          ) : (
            <BellRing className="w-5 h-5 text-brand" />
          )
        }
        after={
          state.busy ? (
            <Spinner size="xs" />
          ) : state.subscribed ? (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
              LIVE
            </span>
          ) : (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary-soft text-brand">
              OFF
            </span>
          )
        }
        onClick={state.subscribed ? handleTest : handleEnable}
      />
    );
  }

  // Compact dropdown bar inside NotificationBell
  if (variant === "compact") {
    return (
      <div className="px-4 py-3 border-b border-white/10 bg-gradient-to-r from-navy-deep via-navy to-[#103864] text-white space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                state.subscribed ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
              }`}
            />
            <span className="text-[11px] font-bold text-white truncate">
              {state.needsIosInstall
                ? "Install PWA for iOS Push"
                : state.subscribed
                ? "Lock-Screen Push Live"
                : "Enable Lock-Screen Push"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {state.subscribed ? (
              <>
                <button
                  type="button"
                  disabled={state.busy}
                  onClick={handleTest}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-[10px] font-bold text-white shadow-xs cursor-pointer active:scale-95 transition"
                >
                  {state.busy ? "..." : "Test Push"}
                </button>
                <button
                  type="button"
                  disabled={state.busy}
                  onClick={handleDisable}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-rose-300 hover:bg-white/10 cursor-pointer transition"
                  title="Mute push alerts on this device"
                >
                  <BellOff className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={state.busy || !state.configured || !state.supported}
                onClick={handleEnable}
                className="px-2.5 py-1 rounded-lg bg-brand hover:bg-primary-hover text-white text-[10px] font-bold shadow-xs cursor-pointer active:scale-95 transition disabled:opacity-50"
              >
                {state.busy ? "Enabling..." : state.needsIosInstall ? "Install" : "Turn On"}
              </button>
            )}
          </div>
        </div>

        {(state.feedback || state.error) && (
          <div
            className={`text-[10px] font-medium flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${
              state.error
                ? "bg-rose-500/20 text-rose-200 border border-rose-400/25"
                : "bg-emerald-500/20 text-emerald-200 border border-emerald-400/25"
            }`}
          >
            <AlertCircle className="w-3 h-3 shrink-0" />
            <span className="truncate">{state.error || state.feedback}</span>
          </div>
        )}
      </div>
    );
  }

  // Flagship commercial hero banner inside Notification Center
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy-deep via-navy to-[#103864] text-white p-4 sm:p-5 border border-white/10 shadow-[var(--theme-shadow-float)]">
      {/* Ambient Brand Glows */}
      <div
        aria-hidden="true"
        className="absolute -top-16 -right-12 w-56 h-56 rounded-full bg-brand/30 blur-3xl pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-16 -left-10 w-44 h-44 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none"
      />

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <div className="relative shrink-0">
            <div
              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center border shadow-md ${
                state.subscribed
                  ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-300"
                  : "bg-brand/30 border-brand/50 text-blue-200"
              }`}
            >
              <BellRing className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <span
              className={`absolute -top-1 -right-1 w-3 h-3 rounded-full border-2 border-navy ${
                state.subscribed ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
              }`}
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-extrabold tracking-tight text-white">
                Instant Lock-Screen Push Alerts
              </h3>
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                  state.subscribed
                    ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/35"
                    : "bg-amber-500/20 text-amber-200 border-amber-400/35"
                }`}
              >
                <Sparkles className="w-2.5 h-2.5" />
                {state.subscribed
                  ? `Live Here • ${state.deviceCount} Active`
                  : state.deviceCount > 0
                  ? `${state.deviceCount} Other Device Active`
                  : "Setup Required"}
              </span>
            </div>

            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              {state.needsIosInstall
                ? "On iPhone/iPad: tap Share -> Add to Home Screen first to unlock native lock-screen notifications."
                : state.error
                ? state.error
                : state.feedback ||
                  "Real-time banners on your lock screen & notification tray for OT logs, checksheet defects, tea waste & stock alerts — even when the app is closed."}
            </p>

            {/* Mini Live Lock-Screen Preview Pill */}
            <div className="mt-3 hidden sm:flex items-center gap-2.5 bg-white/10 backdrop-blur-md border border-white/15 rounded-xl px-3 py-2 max-w-md">
              <img
                src="/logos/savora-logo.svg"
                alt="Savora"
                className="w-7 h-7 rounded-lg shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-bold text-white">SAVORA CANTEEN</span>
                  <span className="text-slate-300 font-mono">now</span>
                </div>
                <p className="text-[11px] text-slate-200 truncate">
                  OT Roster • Engine Assembly logged 15 workers — Tap to review
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
          {state.subscribed ? (
            <>
              <button
                type="button"
                disabled={state.busy}
                onClick={handleTest}
                className="flex-1 sm:flex-none h-10 sm:h-11 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition cursor-pointer disabled:opacity-60"
              >
                {state.busy ? (
                  <Spinner size="xs" className="text-white" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>{state.busy ? "Sending..." : "Send Live Test"}</span>
              </button>
              <button
                type="button"
                disabled={state.busy}
                onClick={handleDisable}
                title="Mute alerts on this device"
                className="h-10 sm:h-11 px-3.5 rounded-xl bg-white/10 hover:bg-rose-500/25 border border-white/15 text-slate-200 hover:text-rose-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <BellOff className="w-3.5 h-3.5" />
                <span>Mute</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={state.busy || !state.configured || !state.supported}
              onClick={handleEnable}
              className="flex-1 sm:flex-none h-10 sm:h-11 px-5 rounded-xl bg-brand hover:bg-primary-hover text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition cursor-pointer disabled:opacity-50"
            >
              {state.busy ? (
                <Spinner size="xs" className="text-white" />
              ) : state.needsIosInstall ? (
                <Smartphone className="w-4 h-4" />
              ) : (
                <BellRing className="w-4 h-4" />
              )}
              <span>
                {state.needsIosInstall ? "Install App Guide" : "Enable Alerts on This Device"}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
