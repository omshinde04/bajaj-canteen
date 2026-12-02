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
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
        feedback: "Mobile lock-screen alerts enabled!",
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
            : "Get instant Zomato-style alerts when closed"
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
              ON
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
      <div className="px-4 py-2.5 border-b border-slate-100 bg-primary-soft/50 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {state.subscribed ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            ) : (
              <Smartphone className="w-3.5 h-3.5 text-brand shrink-0" />
            )}
            <span className="text-[11px] font-bold text-navy truncate">
              {state.needsIosInstall
                ? "Install PWA for iOS Push"
                : state.subscribed
                ? "Device Push Alerts On"
                : "Background Device Alerts"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {state.subscribed ? (
              <>
                <button
                  type="button"
                  disabled={state.busy}
                  onClick={handleTest}
                  className="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:border-brand text-[10px] font-bold text-brand cursor-pointer transition"
                >
                  {state.busy ? "..." : "Test"}
                </button>
                <button
                  type="button"
                  disabled={state.busy}
                  onClick={handleDisable}
                  className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition"
                  title="Mute push alerts on this device"
                >
                  <BellOff className="w-3 h-3" />
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={state.busy || !state.configured || !state.supported}
                onClick={handleEnable}
                className="px-2.5 py-1 rounded-lg bg-brand hover:bg-primary-hover text-white text-[10px] font-bold cursor-pointer transition disabled:opacity-50"
              >
                {state.busy ? "Enabling..." : state.needsIosInstall ? "Install" : "Enable"}
              </button>
            )}
          </div>
        </div>

        {(state.feedback || state.error) && (
          <div
            className={`text-[10px] font-medium flex items-center gap-1 ${
              state.error ? "text-rose-600" : "text-emerald-700"
            }`}
          >
            <AlertCircle className="w-3 h-3 shrink-0" />
            <span className="truncate">{state.error || state.feedback}</span>
          </div>
        )}
      </div>
    );
  }

  // Full commercial banner inside Admin Notification Center
  return (
    <div className="app-card-surface p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-primary-soft/60 via-white to-white border-primary-border/80">
      <div className="flex items-start gap-3 min-w-0">
        <span
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            state.subscribed
              ? "bg-emerald-100 text-emerald-700"
              : "bg-brand text-white"
          }`}
        >
          <BellRing className="w-4 h-4" />
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-xs sm:text-sm font-extrabold text-navy">
              Real-Time Mobile &amp; Desktop Push Alerts
            </h3>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                state.subscribed
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-slate-100 text-slate-600 border-slate-200"
              }`}
            >
              {state.subscribed
                ? `Active on This Device (${state.deviceCount} total)`
                : state.deviceCount > 0
                ? `${state.deviceCount} Other Device Active — Enable Here`
                : "Not Enabled Here"}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 mt-0.5">
            {state.needsIosInstall
              ? "On iPhone/iPad: tap Share -> Add to Home Screen first to unlock OS notifications."
              : state.error
              ? state.error
              : state.feedback ||
                "Receive instant Zomato-style lock-screen alerts for OT submissions, defects, tea returns & counter updates even when closed."}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {state.subscribed ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={state.busy}
              onClick={handleTest}
              className="gap-1.5"
            >
              <Send className="w-3.5 h-3.5 text-brand" />
              <span>{state.busy ? "Sending..." : "Send Test Push"}</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={state.busy}
              onClick={handleDisable}
              className="text-slate-500 hover:text-rose-600"
            >
              Mute Device
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={state.busy || !state.configured || !state.supported}
            onClick={handleEnable}
            className="gap-1.5"
          >
            {state.busy ? <Spinner size="xs" className="text-white" /> : <BellRing className="w-3.5 h-3.5" />}
            <span>
              {state.needsIosInstall ? "Install App Guide" : "Enable Push Alerts"}
            </span>
          </Button>
        )}
      </div>
    </div>
  );
}
