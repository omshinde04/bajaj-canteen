"use client";

import React, { useState } from "react";
import Link from "next/link";
import { KonstaProvider, Sheet, Button } from "konsta/react";
import {
  Smartphone,
  Wifi,
  WifiOff,
  Download,
  Share,
  PlusSquare,
  ArrowLeft,
  Sparkles,
  BatteryCharging,
  Signal,
  Maximize2,
  Minimize2,
} from "lucide-react";
import MobileScreens from "./components/MobileScreens";
import { PREVIEW_ROLES } from "./mockData";

export default function MobilePwaPreviewPage() {
  const [platform, setPlatform] = useState("ios"); // "ios" | "material"
  const [roleCode, setRoleCode] = useState("OPERATOR_2");
  const [isOffline, setIsOffline] = useState(false);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);
  const [fullScreenMobile, setFullScreenMobile] = useState(false);

  const themeClass = platform === "ios" ? "k-ios" : "k-material";

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex flex-col md:flex-row overflow-x-hidden">
      {/* LEFT STUDIO CONTROLS (Desktop / Tablet Client Demo Rail) */}
      {!fullScreenMobile && (
        <aside className="hidden md:flex md:w-80 lg:w-96 flex-col justify-between border-r border-slate-800/80 bg-[#0F172A]/95 p-6 shrink-0">
          <div className="space-y-6">
            {/* Brand Header */}
            <div className="space-y-2">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Web Console
              </Link>
              <div className="flex items-center gap-3 pt-1">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center font-black text-white shadow-lg shadow-indigo-600/30">
                  B
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-400">
                    PWA Mobile Prototype
                  </div>
                  <h1 className="text-lg font-bold text-white leading-tight">
                    Bajaj Canteen OS
                  </h1>
                </div>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Interactive native-feel mobile UI powered by{" "}
                <strong className="text-slate-200">Konsta UI</strong>. Toggle
                between Apple iOS &amp; Android Material below without affecting
                the Desktop Web Console.
              </p>
            </div>

            {/* Platform Switcher */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                1. Device OS Style
              </div>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-900 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setPlatform("ios")}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                    platform === "ios"
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Apple iOS
                </button>
                <button
                  type="button"
                  onClick={() => setPlatform("material")}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                    platform === "material"
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Android Material
                </button>
              </div>
            </div>

            {/* Role Terminal Switcher */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                2. Preview Role Screen
              </div>
              <div className="space-y-1.5">
                {PREVIEW_ROLES.map((r) => {
                  const active = r.code === roleCode;
                  return (
                    <button
                      key={r.code}
                      type="button"
                      onClick={() => setRoleCode(r.code)}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                        active
                          ? "bg-indigo-600/20 border-indigo-500 text-white"
                          : "bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold">{r.name}</div>
                        <div className="text-[10px] text-slate-400">
                          {r.subtitle}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          active
                            ? "bg-indigo-500 text-white"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {r.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive Simulators */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                3. PWA Capabilities
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsOffline((v) => !v)}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                    isOffline
                      ? "bg-amber-500/20 border-amber-500 text-amber-300"
                      : "bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  {isOffline ? (
                    <WifiOff className="w-3.5 h-3.5" />
                  ) : (
                    <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  <span>{isOffline ? "Offline ON" : "Online"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setInstallGuideOpen(true)}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-800 bg-slate-900 text-slate-200 hover:border-indigo-500 text-xs font-semibold transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Install Preview</span>
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3 text-[11px] text-slate-400 space-y-1">
            <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Instant Updates • Zero Store Delays</span>
            </div>
            <p className="leading-relaxed">
              Push updates live in 60s across iOS &amp; Android without waiting
              for App Store review.
            </p>
          </div>
        </aside>
      )}

      {/* RIGHT PHONE STAGE (Full Screen on real mobile, centered bezel on Desktop) */}
      <main className="flex-1 flex flex-col items-center justify-center md:p-6 relative">
        {/* Top Mobile Quick Bar (visible on small phones or fullscreen toggle) */}
        <div className="w-full md:hidden flex items-center justify-between px-3 py-2 bg-slate-900 border-b border-slate-800 text-xs">
          <div className="flex items-center gap-1.5">
            <Smartphone className="w-4 h-4 text-indigo-400" />
            <span className="font-bold">Bajaj PWA</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setPlatform((p) => (p === "ios" ? "material" : "ios"))
              }
              className="px-2.5 py-1 rounded-lg bg-slate-800 font-semibold text-[11px]"
            >
              {platform === "ios" ? "iOS Style" : "Android Style"}
            </button>
            <button
              type="button"
              onClick={() => setInstallGuideOpen(true)}
              className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-semibold text-[11px]"
            >
              Install
            </button>
          </div>
        </div>

        {/* Desktop Fullscreen Expand Toggle */}
        <button
          type="button"
          onClick={() => setFullScreenMobile((v) => !v)}
          className="hidden md:flex items-center gap-1.5 absolute top-5 right-5 px-3 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 transition cursor-pointer z-20"
        >
          {fullScreenMobile ? (
            <>
              <Minimize2 className="w-3.5 h-3.5" /> Show Studio Controls
            </>
          ) : (
            <>
              <Maximize2 className="w-3.5 h-3.5" /> Expand Phone
            </>
          )}
        </button>

        {/* PHONE FRAME CONTAINER */}
        <div
          className={`w-full flex-1 md:flex-none flex flex-col overflow-hidden bg-[#F2F2F7] ${
            fullScreenMobile
              ? "md:w-[430px] md:h-[880px] md:max-h-[92vh] md:rounded-[48px] md:border-[10px] md:border-slate-800 md:shadow-2xl"
              : "md:w-[395px] md:h-[800px] md:max-h-[90vh] md:rounded-[46px] md:border-[10px] md:border-slate-800 md:shadow-[0_25px_70px_-15px_rgba(79,70,229,0.35)]"
          }`}
        >
          {/* Realistic Device Status Bar (Desktop Preview Bezel) */}
          <div className="hidden md:flex items-center justify-between px-6 pt-2.5 pb-1.5 bg-white text-slate-900 text-[11px] font-bold shrink-0 relative">
            <span>11:05</span>
            {platform === "ios" ? (
              <div className="w-24 h-5 bg-slate-950 rounded-full mx-auto" />
            ) : (
              <div className="w-3.5 h-3.5 bg-slate-950 rounded-full mx-auto" />
            )}
            <div className="flex items-center gap-1.5 text-slate-800">
              <Signal className="w-3.5 h-3.5" />
              <BatteryCharging className="w-4 h-4 text-emerald-600" />
            </div>
          </div>

          {/* KONSTA UI SCOPED MOBILE RUNTIME */}
          <div
            className={`flex-1 min-h-0 relative overflow-hidden ${themeClass}`}
            style={{ transform: "translate3d(0, 0, 0)" }}
          >
            <KonstaProvider theme={platform}>
              <MobileScreens
                platform={platform}
                roleCode={roleCode}
                onChangeRole={setRoleCode}
                isOffline={isOffline}
                onOpenInstallGuide={() => setInstallGuideOpen(true)}
              />

              {/* Home Screen Install Preview Sheet */}
              <Sheet
                opened={installGuideOpen}
                onBackdropClick={() => setInstallGuideOpen(false)}
                className="pb-safe"
              >
                <div className="p-5 space-y-4">
                  <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto" />
                  <div className="flex items-center gap-3.5">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-900 via-indigo-700 to-blue-600 flex items-center justify-center text-white text-2xl font-black shadow-lg shrink-0 relative">
                      B
                      <span className="w-3 h-3 rounded-full bg-emerald-400 border-2 border-indigo-900 absolute -top-1 -right-1" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        Bajaj Canteen OS 2.0
                      </div>
                      <div className="text-xs text-slate-500">
                        {platform === "ios"
                          ? "iPhone Home Screen App (Safari PWA)"
                          : "Android Home Screen App (Chrome PWA)"}
                      </div>
                    </div>
                  </div>

                  {platform === "ios" ? (
                    <div className="rounded-2xl bg-slate-100 p-3.5 space-y-2.5 text-xs text-slate-700">
                      <div className="flex items-center gap-2.5">
                        <Share className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>
                          1. Tap the <strong>Share</strong> icon in Safari
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <PlusSquare className="w-4 h-4 text-slate-800 shrink-0" />
                        <span>
                          2. Tap <strong>Add to Home Screen</strong> — opens
                          fullscreen like a native iOS app!
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-900">
                      Android Chrome shows a <strong>1-Tap Install Banner</strong>{" "}
                      automatically — installs straight into the App Drawer with
                      zero Play Store update delays.
                    </div>
                  )}

                  <Button
                    large
                    rounded
                    onClick={() => setInstallGuideOpen(false)}
                  >
                    Got It
                  </Button>
                </div>
              </Sheet>
            </KonstaProvider>
          </div>

          {/* Device Home Gesture Indicator */}
          <div className="hidden md:flex items-center justify-center py-2 bg-white shrink-0">
            <div className="w-28 h-1 rounded-full bg-slate-300" />
          </div>
        </div>
      </main>
    </div>
  );
}
