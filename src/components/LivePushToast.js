"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { X, ArrowRight, Sparkles, AlertTriangle } from "lucide-react";

/**
 * Zomato / Swiggy-inspired floating top alert banner for live foreground Web Push events.
 * Listens directly to Service Worker broadcasts (`SAVORA_PUSH_RECEIVED`).
 */
export default function LivePushToast() {
  const router = useRouter();
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    let timer = null;
    const onMessage = (event) => {
      if (event?.data?.type === "SAVORA_PUSH_RECEIVED" && event.data.payload) {
        const p = event.data.payload;
        setAlert({
          id: Date.now(),
          title: p.title || "Savora Canteen Alert",
          body: p.body || "New operational update received.",
          url: p.url || "/admin/notifications",
          priority: p.priority || "NORMAL",
        });

        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          setAlert(null);
        }, 6500);
      }
    };

    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => {
      if (timer) clearTimeout(timer);
      navigator.serviceWorker.removeEventListener("message", onMessage);
    };
  }, []);

  if (!alert) return null;

  const isUrgent = alert.priority === "HIGH" || alert.priority === "CRITICAL";

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-[max(12px,env(safe-area-inset-top))] inset-x-3 sm:inset-x-auto sm:right-5 sm:w-[400px] z-[90] animate-in slide-in-from-top-4 fade-in duration-300 font-sans print:hidden"
    >
      <div className="relative overflow-hidden rounded-2xl bg-navy/95 backdrop-blur-xl text-white border border-white/15 shadow-[0_22px_50px_-12px_rgba(6,24,43,0.68)]">
        {/* Top Accent Glow */}
        <div
          aria-hidden="true"
          className={`absolute -top-10 -right-10 w-32 h-32 rounded-full blur-2xl pointer-events-none ${
            isUrgent ? "bg-amber-500/25" : "bg-brand/35"
          }`}
        />

        <div className="relative p-3.5 sm:p-4 flex items-start gap-3">
          {/* Brand App Emblem with Status Ring */}
          <div className="relative shrink-0">
            <img
              src="/logos/savora-logo.svg"
              alt="Savora"
              className="w-10 h-10 rounded-xl shadow-md border border-white/15"
            />
            <span
              className={`absolute -top-1 -right-1 w-3 h-3 rounded-full border-2 border-navy animate-pulse ${
                isUrgent ? "bg-amber-400" : "bg-emerald-400"
              }`}
            />
          </div>

          {/* Content */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300 flex items-center gap-1">
                  {isUrgent ? (
                    <AlertTriangle className="w-3 h-3 text-amber-300 shrink-0" />
                  ) : (
                    <Sparkles className="w-3 h-3 text-emerald-300 shrink-0" />
                  )}
                  Savora Live
                </span>
                <span className="text-[10px] text-slate-400 font-mono">&bull; now</span>
              </div>

              <button
                type="button"
                onClick={() => setAlert(null)}
                className="p-1 -mr-1 -mt-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                aria-label="Dismiss live alert"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="text-xs sm:text-[13px] font-extrabold text-white leading-snug mt-0.5 truncate">
              {alert.title}
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed mt-0.5 line-clamp-2">
              {alert.body}
            </p>

            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span
                className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                  isUrgent
                    ? "bg-amber-500/20 text-amber-200 border-amber-400/30"
                    : "bg-white/10 text-blue-200 border-white/15"
                }`}
              >
                {isUrgent ? "Priority Alert" : "Bajaj Plant II"}
              </span>

              <button
                type="button"
                onClick={() => {
                  const target = alert.url || "/admin/notifications";
                  setAlert(null);
                  router.push(target);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand hover:bg-primary-hover text-white text-[11px] font-bold shadow-xs active:scale-95 transition cursor-pointer"
              >
                <span>Open</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Auto-dismiss Timer Bar */}
        <div className="h-0.5 w-full bg-white/10 overflow-hidden">
          <div
            className={`h-full w-full origin-left ${
              isUrgent ? "bg-amber-400" : "bg-emerald-400"
            }`}
            style={{
              animation: "savoraProgress 6.5s linear forwards",
            }}
          />
        </div>
      </div>
    </div>
  );
}
