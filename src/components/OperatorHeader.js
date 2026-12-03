"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Clock,
  Building2,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  LogOut,
  Menu,
} from "lucide-react";
import NotificationBell from "@/components/NotificationBell";
import { useSidebar } from "@/components/SidebarContext";
import { logoutSession } from "@/lib/client-session";
import { BrandMark } from "@/components/ui/app-ui";
import { getCurrentISTShiftStatus, PLANT_SHIFTS } from "@/lib/shift-schedule";

export default function OperatorHeader() {
  const router = useRouter();
  const { toggle } = useSidebar();
  const [currentTime, setCurrentTime] = useState("");
  const [shiftStatus, setShiftStatus] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    const updateTime = () => {
      const status = getCurrentISTShiftStatus();
      setCurrentTime(status.time24hSeconds);
      setShiftStatus(status);
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleLogout = async () => {
    setLoggingOut(true);
    await logoutSession();
  };

  return (
    <header className="pt-[env(safe-area-inset-top)] border-b border-slate-200/80 bg-white/95 backdrop-blur-md sticky top-0 z-40 font-sans shadow-2xs shrink-0">
      <div className="h-14 lg:h-16 px-3 sm:px-6 flex items-center justify-between gap-2">
        {/* Left: Mobile Brand + Hamburger menu on mobile + Quick Search Bar */}
        <div className="flex items-center gap-2 sm:gap-4 min-w-0">
        {/* Mobile Hamburger Menu Toggle Button (visible on < lg) */}
        <button
          type="button"
          onClick={toggle}
          className="lg:hidden p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 active:scale-95 transition cursor-pointer shrink-0"
          aria-label="Toggle navigation drawer"
          title="Toggle Navigation"
        >
          <Menu className="w-5 h-5 text-slate-700" />
        </button>

        {/* Mobile App Title (< md) */}
        <BrandMark
          compact
          title="Savora Floor"
          subtitle="Plant II • Shift Active"
          className="md:hidden"
        />

        <div className="relative w-48 sm:w-64 md:w-80 hidden md:block">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search checklists, machines, logs..."
            className="w-full bg-surface-subtle border border-slate-200 rounded-xl py-1.5 pl-9 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-brand focus:ring-1 focus:ring-brand transition"
          />
        </div>
      </div>

      {/* Center: Active Shift Execution Status Pill (Responsive) */}
      <div className="hidden md:flex items-center gap-2 sm:gap-3 px-3 py-1 rounded-full bg-primary-soft border border-primary-border text-xs text-brand font-mono">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
          <span className="text-navy font-bold">
            {shiftStatus?.shortLabel || PLANT_SHIFTS.SHIFT_1.shortName}
          </span>
          <span className="text-brand/40 hidden sm:inline">•</span>
          <span className="text-brand hidden sm:inline">
            {shiftStatus?.window24h || PLANT_SHIFTS.SHIFT_1.window24h}
          </span>
        </div>
        <div className="w-px h-3.5 bg-primary-border hidden lg:block" />
        <div className="hidden lg:flex items-center gap-1.5 text-brand">
          <Clock className="w-3.5 h-3.5 text-brand" />
          <span>{currentTime || "08:30:00"} IST</span>
        </div>
      </div>

      {/* Right Actions: Notifications, Status & 1-Click Logout */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        {/* Plant Online Pill (Desktop only) */}
        <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Bajaj Auto Plant II • Floor Active</span>
        </div>

        {/* Notifications Dropdown with Live Badge */}
        <NotificationBell role="OPERATOR" />

        {/* Header 1-Click Logout Button */}
        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="p-1.5 sm:p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition border border-transparent hover:border-rose-200 cursor-pointer"
          title="Sign Out / Logout"
          aria-label="Sign Out"
        >
          <LogOut className="w-4 h-4" />
        </button>
        </div>
      </div>
    </header>
  );
}
