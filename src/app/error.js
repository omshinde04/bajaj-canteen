"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  RefreshCw,
  Home,
  Mail,
  PhoneCall,
  Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getCachedUser } from "@/lib/client-session";
import { getRoleHomePath } from "@/lib/roles";

const ADMIN_EMAIL = "oms151567@gmail.com";

export default function GlobalSegmentError({ error, reset }) {
  const [homePath, setHomePath] = useState("/login?nosplash=1");

  useEffect(() => {
    console.error("[Portal UI Error Boundary]", {
      message: error?.message || "Unexpected rendering error",
      digest: error?.digest || null,
    });

    const cached = getCachedUser();
    if (cached?.role?.code) {
      setHomePath(getRoleHomePath(cached.role.code));
    }
  }, [error]);

  return (
    <div className="min-h-[100dvh] w-full bg-canvas flex flex-col justify-center items-center p-4 sm:p-6 font-sans text-slate-900">
      <div className="w-full max-w-lg space-y-4">
        <div className="flex justify-center">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200/90 text-xs font-semibold text-navy shadow-2xs">
            <Building2 className="w-3.5 h-3.5 text-brand" />
            Bajaj Plant II &bull; Savora Canteen Portal
          </span>
        </div>

        <Card className="p-5 sm:p-7 rounded-3xl border-slate-200/90 bg-white shadow-sm space-y-5">
          <div className="flex flex-col items-center text-center space-y-2.5">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
              <AlertTriangle className="w-7 h-7" />
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-navy">
              Temporary Issue Encountered
            </h1>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Your session and saved records remain safe. Please retry loading this screen or return to your workspace.
            </p>

            {error?.digest && (
              <span className="text-[10px] font-mono text-slate-400 bg-slate-100 px-2.5 py-0.5 rounded-full">
                Ref ID: {error.digest}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="default"
              size="lg"
              onClick={() => reset?.()}
              className="w-full rounded-2xl bg-brand hover:bg-primary-hover text-white font-bold"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Try Again</span>
            </Button>

            <Button
              variant="outline"
              size="lg"
              asChild
              className="w-full rounded-2xl border-slate-200 font-semibold text-slate-700"
            >
              <Link href={homePath}>
                <Home className="w-4 h-4" />
                <span>Back to Workspace</span>
              </Link>
            </Button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <a
              href={`mailto:${ADMIN_EMAIL}?subject=${encodeURIComponent(
                `Bajaj Plant II Portal Support${error?.digest ? ` (Ref ${error.digest})` : ""}`
              )}`}
              className="inline-flex items-center gap-2 font-semibold text-brand hover:underline truncate"
            >
              <Mail className="w-4 h-4 shrink-0" />
              <span className="truncate">{ADMIN_EMAIL}</span>
            </a>
            <span className="inline-flex items-center gap-1.5 font-mono font-bold text-slate-700 shrink-0">
              <PhoneCall className="w-3.5 h-3.5 text-emerald-600" />
              Ext. 4402
            </span>
          </div>
        </Card>
      </div>
    </div>
  );
}
