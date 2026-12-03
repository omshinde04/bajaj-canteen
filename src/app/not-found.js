"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Compass,
  ArrowLeft,
  Home,
  Mail,
  PhoneCall,
  ShieldCheck,
  Clock,
  Pause,
  Play,
  Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getCachedUser, fetchCurrentUser } from "@/lib/client-session";
import { getRoleHomePath } from "@/lib/roles";

const ADMIN_EMAIL = "oms151567@gmail.com";
const PLANT_EXT = "Ext. 4402";

export default function NotFoundPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [checkedSession, setCheckedSession] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(12);
  const [autoRedirectPaused, setAutoRedirectPaused] = useState(false);

  useEffect(() => {
    let active = true;
    const cached = getCachedUser();
    if (cached) {
      setUser(cached);
    }

    fetchCurrentUser()
      .then((resolved) => {
        if (active) {
          setUser(resolved || null);
          setCheckedSession(true);
        }
      })
      .catch(() => {
        if (active) setCheckedSession(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const roleCode = user?.role?.code || "";
  const destinationPath = getRoleHomePath(roleCode);
  const destinationLabel = !checkedSession && !user
    ? "Checking Workspace..."
    : roleCode === "SUPER_ADMIN" || roleCode === "ADMIN"
    ? "Go to Admin Dashboard"
    : roleCode
    ? "Go to Assigned Terminal"
    : "Go to Sign In";

  useEffect(() => {
    if (autoRedirectPaused || !checkedSession) return;
    if (secondsLeft <= 0) {
      router.replace(destinationPath);
      return;
    }
    const timer = setTimeout(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [autoRedirectPaused, checkedSession, secondsLeft, destinationPath, router]);

  return (
    <div className="min-h-[100dvh] w-full bg-canvas flex flex-col justify-center items-center p-4 sm:p-6 font-sans text-slate-900">
      <div className="w-full max-w-xl space-y-4">
        {/* Plant Identity Strip */}
        <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200/90 shadow-2xs font-semibold text-navy">
            <Building2 className="w-3.5 h-3.5 text-brand" />
            Bajaj Plant II &bull; Savora Canteen Portal
          </span>
        </div>

        {/* Main 404 Card */}
        <Card className="p-5 sm:p-8 rounded-3xl border-slate-200/90 bg-white shadow-sm space-y-6">
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-100 text-brand flex items-center justify-center shadow-2xs">
              <Compass className="w-8 h-8" />
            </div>

            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-mono font-bold text-slate-600">
              <span>HTTP 404</span>
              <span className="text-slate-300">&bull;</span>
              <span>Route Not Found</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-navy">
              Page Could Not Be Found
            </h1>

            <p className="text-xs sm:text-sm text-slate-600 max-w-md leading-relaxed">
              The link you opened may have moved, expired, or been typed incorrectly. Use the buttons below to return safely to your active workspace.
            </p>
          </div>

          {/* Gentle Auto-Redirect Notice with Pause Control */}
          <div className="rounded-2xl bg-blue-50/70 border border-blue-200/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-navy font-medium">
              <Clock className="w-4 h-4 text-brand shrink-0" />
              <span>
                {autoRedirectPaused
                  ? "Automatic redirect paused."
                  : !checkedSession
                  ? "Detecting your active workspace..."
                  : `Redirecting automatically in ${secondsLeft}s...`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setAutoRedirectPaused((p) => !p)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-[11px] font-bold text-brand hover:bg-blue-50 transition cursor-pointer"
            >
              {autoRedirectPaused ? (
                <>
                  <Play className="w-3 h-3" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Pause className="w-3 h-3" />
                  <span>Stay Here</span>
                </>
              )}
            </button>
          </div>

          {/* Primary Navigation Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <Button
              variant="default"
              size="lg"
              asChild
              className="w-full rounded-2xl bg-brand hover:bg-primary-hover text-white font-bold shadow-xs"
            >
              <Link href={destinationPath}>
                <Home className="w-4 h-4" />
                <span>{destinationLabel}</span>
              </Link>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => router.back()}
              className="w-full rounded-2xl border-slate-200 font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Go Back</span>
            </Button>
          </div>

          {/* Contact System / Plant Admin Panel */}
          <div className="rounded-2xl border border-slate-200/90 bg-slate-50/90 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-xl bg-navy text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-xs sm:text-sm font-bold text-navy">
                  Need Access or Still Seeing This Page?
                </h2>
                <p className="text-[11px] text-slate-500">
                  Contact the Bajaj Plant II Administrator for route permissions or support.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <a
                href={`mailto:${ADMIN_EMAIL}?subject=${encodeURIComponent(
                  "Bajaj Plant II Portal — 404 / Route Assistance"
                )}`}
                className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white border border-slate-200/90 hover:border-brand/40 transition text-slate-800"
              >
                <span className="w-8 h-8 rounded-lg bg-blue-50 text-brand flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Email Admin
                  </div>
                  <div className="font-semibold text-brand truncate">{ADMIN_EMAIL}</div>
                </div>
              </a>

              <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white border border-slate-200/90 text-slate-800">
                <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <PhoneCall className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Supervisor Hotline
                  </div>
                  <div className="font-mono font-bold text-slate-900">
                    {PLANT_EXT} &bull; Plant II
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>
                {user
                  ? `Signed in as ${user.name} (${user.role?.name || roleCode})`
                  : "Not signed in"}
              </span>
              <Link href="/login?nosplash=1" className="font-bold text-brand hover:underline">
                Switch Account / Login &rarr;
              </Link>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
