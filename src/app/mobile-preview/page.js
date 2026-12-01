"use client";

import React, { useState } from "react";
import Link from "next/link";
import { KonstaProvider, Sheet } from "konsta/react";
import {
  Wifi,
  WifiOff,
  Download,
  Share,
  PlusSquare,
  ArrowLeft,
  BatteryCharging,
  Signal,
  Smartphone,
  Tablet,
} from "lucide-react";
import MobileScreens from "./components/MobileScreens";
import { PREVIEW_ROLES } from "./mockData";

export default function MobilePwaPreviewPage() {
  const [platform, setPlatform] = useState("ios"); // "ios" | "material"
  const [deviceSize, setDeviceSize] = useState("phone"); // "phone" | "tablet"
  const [roleCode, setRoleCode] = useState("OPERATOR_2");
  const [isOffline, setIsOffline] = useState(false);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);

  const themeClass = platform === "ios" ? "k-ios" : "k-material";

  return (
    <div className="h-[100dvh] md:min-h-screen md:h-auto bg-[#F4F5F7] md:bg-[#E7EBF0] text-slate-900 flex flex-col">
      {/* CLEAN EXECUTIVE DEMO BAR (Desktop Only >= md) */}
      <header className="hidden md:flex items-center justify-between gap-3 px-5 py-2.5 bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Web Console
          </Link>
          <div className="h-4 w-px bg-slate-200" />
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-[#0A2540] text-white text-xs font-black flex items-center justify-center">
              B
            </div>
            <span className="text-xs font-bold text-slate-900">
              Bajaj Canteen Mobile App Preview
            </span>
          </div>
        </div>

        {/* Role Selector Strip */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/70">
          {PREVIEW_ROLES.map((r) => (
            <button
              key={r.code}
              type="button"
              onClick={() => setRoleCode(r.code)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                roleCode === r.code
                  ? "bg-white text-[#0A2540] shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {r.shortLabel}
            </button>
          ))}
        </div>

        {/* OS & Device Controls */}
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200/70">
            <button
              type="button"
              onClick={() => setPlatform("ios")}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                platform === "ios"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-500"
              }`}
            >
              iOS
            </button>
            <button
              type="button"
              onClick={() => setPlatform("material")}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                platform === "material"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-500"
              }`}
            >
              Android
            </button>
          </div>

          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200/70">
            <button
              type="button"
              onClick={() => setDeviceSize("phone")}
              className={`p-1.5 rounded-md cursor-pointer ${
                deviceSize === "phone"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-500"
              }`}
              title="Phone View (390px)"
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDeviceSize("tablet")}
              className={`p-1.5 rounded-md cursor-pointer ${
                deviceSize === "tablet"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-500"
              }`}
              title="Tablet View (620px)"
            >
              <Tablet className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsOffline((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
              isOffline
                ? "bg-amber-50 border-amber-300 text-amber-800"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            {isOffline ? (
              <WifiOff className="w-3.5 h-3.5" />
            ) : (
              <Wifi className="w-3.5 h-3.5 text-emerald-600" />
            )}
            <span>{isOffline ? "Offline" : "Online"}</span>
          </button>

          <button
            type="button"
            onClick={() => setInstallGuideOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0052CC] text-white text-xs font-semibold hover:bg-[#0041A3] transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Install PWA</span>
          </button>
        </div>
      </header>

      {/* DEVICE STAGE (Full Edge-to-Edge on Mobile < md, Centered Realistic Device on Desktop >= md) */}
      <main className="flex-1 min-h-0 flex items-center justify-center md:py-6 md:px-4">
        <div
          className={`w-full h-full flex flex-col overflow-hidden bg-[#F4F5F7] transition-all duration-200 ${
            deviceSize === "tablet"
              ? "md:w-[620px] md:h-[840px] md:max-h-[86vh] md:rounded-[34px]"
              : "md:w-[392px] md:h-[812px] md:max-h-[88vh] md:rounded-[48px]"
          } md:border-[9px] md:border-[#1E2430] md:shadow-[0_24px_60px_-15px_rgba(15,23,42,0.28)]`}
        >
          {/* Realistic Status Bar (Desktop Simulator Only) */}
          <div className="hidden md:flex items-center justify-between px-6 pt-2.5 pb-1.5 bg-white text-slate-900 text-[11px] font-bold shrink-0">
            <span>11:15</span>
            {platform === "ios" ? (
              <div className="w-24 h-5 bg-[#11151C] rounded-full mx-auto" />
            ) : (
              <div className="w-3.5 h-3.5 bg-[#11151C] rounded-full mx-auto" />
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
                onChangePlatform={setPlatform}
                roleCode={roleCode}
                onChangeRole={setRoleCode}
                isOffline={isOffline}
                onOpenInstallGuide={() => setInstallGuideOpen(true)}
              />

              {/* Home Screen Install Sheet */}
              <Sheet
                opened={installGuideOpen}
                onBackdropClick={() => setInstallGuideOpen(false)}
                className="pb-safe"
              >
                <div className="p-5 space-y-4 bg-white">
                  <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto" />
                  <div className="flex items-center gap-3.5">
                    <div className="w-14 h-14 rounded-2xl bg-[#0A2540] flex items-center justify-center text-white text-2xl font-black shadow-md shrink-0 relative">
                      B
                      <span className="w-3 h-3 rounded-full bg-emerald-500 border-2 border-[#0A2540] absolute -top-1 -right-1" />
                    </div>
                    <div>
                      <div className="text-base font-bold text-slate-900">
                        Bajaj Canteen OS
                      </div>
                      <div className="text-xs text-slate-500">
                        {platform === "ios"
                          ? "Install on iPhone (Safari)"
                          : "Install on Android (Chrome)"}
                      </div>
                    </div>
                  </div>

                  {platform === "ios" ? (
                    <div className="rounded-2xl bg-slate-100 p-3.5 space-y-2.5 text-xs text-slate-700">
                      <div className="flex items-center gap-2.5">
                        <Share className="w-4 h-4 text-[#0052CC] shrink-0" />
                        <span>
                          1. Tap <strong>Share</strong> at the bottom of Safari
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <PlusSquare className="w-4 h-4 text-slate-800 shrink-0" />
                        <span>
                          2. Select <strong>Add to Home Screen</strong> to launch
                          fullscreen without Safari bars
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-900">
                      Android Chrome installs in 1 tap directly into your App
                      Drawer — updates roll out automatically without Play Store
                      redownloads.
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setInstallGuideOpen(false)}
                    className="w-full min-h-[46px] rounded-xl bg-[#0052CC] text-white font-bold text-sm cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </Sheet>
            </KonstaProvider>
          </div>

          {/* Device Home Gesture Indicator (Desktop Simulator Only) */}
          <div className="hidden md:flex items-center justify-center py-2 bg-white shrink-0">
            <div className="w-28 h-1 rounded-full bg-slate-300" />
          </div>
        </div>
      </main>
    </div>
  );
}
