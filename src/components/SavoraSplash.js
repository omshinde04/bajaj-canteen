"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";

/**
 * Full-viewport public splash screen for Savora Canteen with small Bajaj Auto Plant II badge.
 * Renders smoothly across both mobile (with safe-area insets) and desktop screens.
 */
export default function SavoraSplash({ durationMs = 2200 }) {
  const [phase, setPhase] = useState("visible"); // "visible" | "leaving" | "gone"

  useEffect(() => {
    // Allow immediate bypass on ?expired=1 or ?nosplash=1 redirects
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("nosplash") === "1" || params.get("expired") === "1") {
        setPhase("gone");
        return;
      }
    }

    const fadeTimer = setTimeout(() => setPhase("leaving"), durationMs);
    const hideTimer = setTimeout(() => setPhase("gone"), durationMs + 420);

    const onKeyDown = (e) => {
      if (e.key === "Escape" || e.key === "Enter") {
        setPhase("leaving");
        setTimeout(() => setPhase("gone"), 320);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [durationMs]);

  const handleSkip = () => {
    setPhase("leaving");
    setTimeout(() => setPhase("gone"), 320);
  };

  if (phase === "gone") return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Savora Canteen"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-between px-6 py-8 sm:py-12 pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))] bg-[#06182B] text-white overflow-hidden select-none transition-all duration-400 ease-out ${
        phase === "leaving" ? "opacity-0 scale-[1.015] pointer-events-none" : "opacity-100 scale-100"
      }`}
    >
      {/* Subtle Architectural Grid & Dual Brand Ambient Glows */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.07] pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />
      <div
        aria-hidden="true"
        className="absolute -top-32 left-1/2 -translate-x-1/2 w-[360px] sm:w-[540px] h-[360px] sm:h-[540px] rounded-full bg-amber-500/12 blur-[120px] pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-32 right-1/4 w-[320px] sm:w-[460px] h-[320px] sm:h-[460px] rounded-full bg-[#0052CC]/25 blur-[130px] pointer-events-none"
      />

      {/* Top Status Strip */}
      <div className="relative z-10 flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/10 text-[11px] font-medium text-slate-200 backdrop-blur-md animate-savora-rise">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
        <span>Plant II Operations Live &bull; Shift Active</span>
      </div>

      {/* Center Hero Brand Showcase */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-xl mx-auto px-2 space-y-5 sm:space-y-6">
        {/* Savora Logo Crest */}
        <div
          className="relative animate-savora-rise"
          style={{ animationDelay: "60ms" }}
        >
          <div
            aria-hidden="true"
            className="absolute -inset-3 rounded-3xl bg-amber-400/20 blur-xl"
          />
          <img
            src="/logos/savora-logo.svg"
            alt="Savora Canteen Logo"
            className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-[22px] sm:rounded-[26px] shadow-2xl ring-1 ring-amber-300/30"
          />
        </div>

        {/* Brand Eyebrow & Headline */}
        <div
          className="space-y-2.5 animate-savora-rise"
          style={{ animationDelay: "140ms" }}
        >
          <div className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-bold uppercase tracking-[0.22em] text-amber-300/95">
            Savora Hospitality &bull; Canteen OS
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12] text-white">
            Welcome to{" "}
            <span className="bg-linear-to-r from-amber-200 via-amber-400 to-amber-200 bg-clip-text text-transparent">
              Savora Canteen
            </span>
          </h1>

          <p className="text-xs sm:text-sm text-slate-300/90 max-w-md mx-auto leading-relaxed">
            Smart food safety compliance, digital checksheets, kettle tea logistics &amp; automated plant audit reporting.
          </p>
        </div>

        {/* Sleek Animated Progress & Skip Control */}
        <div
          className="flex flex-col items-center gap-3 pt-1 animate-savora-rise"
          style={{ animationDelay: "220ms" }}
        >
          <div className="w-48 sm:w-60 h-1 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full w-full rounded-full bg-linear-to-r from-amber-300 via-amber-400 to-[#38BDF8] animate-savora-progress" />
          </div>

          <button
            type="button"
            onClick={handleSkip}
            className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-slate-300 hover:text-white px-3 py-1 rounded-full hover:bg-white/10 transition cursor-pointer"
          >
            <span>Enter Console</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Bottom Co-Brand Pill with Very Small Bajaj Logo */}
      <div
        className="relative z-10 flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/10 backdrop-blur-md animate-savora-rise"
        style={{ animationDelay: "260ms" }}
      >
        <img
          src="/logos/bajaj-logo.png"
          alt="Bajaj Auto"
          className="w-6 h-6 sm:w-7 sm:h-7 rounded-md object-cover shadow-xs shrink-0 ring-1 ring-white/15"
        />
        <div className="text-left leading-tight">
          <div className="text-[11px] sm:text-xs font-bold text-white tracking-tight flex items-center gap-1.5">
            <span>Bajaj Auto Plant II</span>
            <ShieldCheck className="w-3 h-3 text-emerald-400 shrink-0" />
          </div>
          <div className="text-[9px] sm:text-[10px] text-slate-300/80">
            Official Canteen Partner &bull; HACCP &amp; ISO 22000
          </div>
        </div>
      </div>
    </div>
  );
}
