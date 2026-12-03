"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import { KonstaProvider, Sheet } from "konsta/react";
import {
  WifiOff,
  Share,
  PlusSquare,
  Download,
  Smartphone,
  CheckCircle2,
} from "lucide-react";

const PwaContext = createContext({
  platform: "ios",
  setPlatform: () => {},
  isStandalone: false,
  isOnline: true,
  canInstall: false,
  promptInstall: async () => {},
  openInstallGuide: () => {},
  closeInstallGuide: () => {},
});

export function PwaPlatformProvider({ children }) {
  const [mounted, setMounted] = useState(false);
  const [platform, setPlatform] = useState("ios");
  const [isStandalone, setIsStandalone] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
    // 1. Detect mobile OS (iOS vs Android/Material)
    const ua = navigator.userAgent || "";
    const isAppleMobile =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setPlatform(isAppleMobile ? "ios" : "material");

    // 2. Detect standalone PWA display mode
    const standaloneMatch =
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      window.navigator.standalone === true;
    setIsStandalone(Boolean(standaloneMatch));

    // 3. Track online/offline state
    setIsOnline(navigator.onLine);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    // 4. Capture Android/Chromium install prompt
    const onBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);

    // 5. Register static PWA & Web Push service worker
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then((reg) => {
          reg?.update?.().catch(() => {});
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      try {
        await deferredPrompt.userChoice;
      } catch (e) {}
      setDeferredPrompt(null);
      return true;
    }
    setInstallGuideOpen(true);
    return false;
  }, [deferredPrompt]);

  const openInstallGuide = useCallback(() => setInstallGuideOpen(true), []);
  const closeInstallGuide = useCallback(() => setInstallGuideOpen(false), []);

  const effectivePlatform = mounted ? platform : "ios";
  const themeClass = effectivePlatform === "ios" ? "k-ios" : "k-material";

  return (
    <PwaContext.Provider
      value={{
        platform: effectivePlatform,
        setPlatform,
        isStandalone,
        isOnline,
        canInstall: Boolean(deferredPrompt),
        promptInstall,
        openInstallGuide,
        closeInstallGuide,
      }}
    >
      <KonstaProvider theme={effectivePlatform}>
        {/* Offline Network Status Bar */}
        {!isOnline && (
          <div className="bg-amber-500 text-slate-950 px-4 py-1.5 text-xs font-semibold flex items-center justify-center gap-2 z-50 sticky top-0 print:hidden">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>Offline — Waiting for plant Wi-Fi connection...</span>
          </div>
        )}

        {children}

        {/* Native Konsta Home Screen Install Guide Sheet */}
        <div className={themeClass}>
          <Sheet
            opened={installGuideOpen}
            onBackdropClick={() => setInstallGuideOpen(false)}
            className={`pb-safe z-[60] ${
              installGuideOpen ? "" : "invisible pointer-events-none"
            }`}
          >
            <div className="p-5 space-y-4 bg-white">
              <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto" />
              <div className="flex items-center gap-3.5">
                <img
                  src="/logos/savora-logo.svg"
                  alt="Savora Canteen"
                  className="w-14 h-14 rounded-2xl shadow-md shrink-0"
                />
                <div>
                  <div className="text-base font-bold text-navy">
                    Install Savora Canteen
                  </div>
                  <div className="text-xs text-slate-500">
                    Launch fullscreen from your Home Screen
                  </div>
                </div>
              </div>

              {isStandalone ? (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 flex items-center gap-2.5 text-xs text-emerald-900 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Already running in installed standalone app mode!</span>
                </div>
              ) : deferredPrompt ? (
                <button
                  type="button"
                  onClick={async () => {
                    await promptInstall();
                    setInstallGuideOpen(false);
                  }}
                  className="w-full min-h-[46px] rounded-xl bg-brand hover:bg-primary-hover text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Install App Now</span>
                </button>
              ) : platform === "ios" ? (
                <div className="rounded-2xl bg-slate-100 p-3.5 space-y-2.5 text-xs text-slate-700">
                  <div className="flex items-center gap-2.5">
                    <Share className="w-4 h-4 text-brand shrink-0" />
                    <span>
                      1. Tap the <strong>Share</strong> icon in Safari toolbar
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <PlusSquare className="w-4 h-4 text-slate-800 shrink-0" />
                    <span>
                      2. Tap <strong>Add to Home Screen</strong> →{" "}
                      <strong>Add</strong>
                    </span>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-slate-100 p-3.5 space-y-2 text-xs text-slate-700">
                  <div className="flex items-center gap-2 font-semibold text-slate-900">
                    <Smartphone className="w-4 h-4 text-brand shrink-0" />
                    <span>Install on Android (Chrome / Edge)</span>
                  </div>
                  <p>
                    Tap the browser <strong>⋮ Menu</strong> and select{" "}
                    <strong>Add to Home screen</strong> /{" "}
                    <strong>Install app</strong>.
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => setInstallGuideOpen(false)}
                className="w-full min-h-[44px] rounded-xl bg-slate-100 text-slate-800 font-semibold text-sm cursor-pointer"
              >
                Close
              </button>
            </div>
          </Sheet>
        </div>
      </KonstaProvider>
    </PwaContext.Provider>
  );
}

export function usePwa() {
  return useContext(PwaContext);
}
