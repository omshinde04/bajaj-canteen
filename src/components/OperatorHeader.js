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

export default function OperatorHeader() {
  const router = useRouter();
  const { toggle } = useSidebar();
  const [currentTime, setCurrentTime] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      );
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch (e) {
      console.error("Logout error:", e);
    } finally {
      window.location.href = "/login";
    }
  };

  return (
    <header className="h-14 lg:h-16 pt-safe border-b border-slate-200/80 bg-white/95 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between sticky top-0 z-40 font-sans shadow-2xs">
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
        <div className="flex items-center gap-2 md:hidden min-w-0">
          <img
            src="/logos/savora-logo.svg"
            alt="Savora Canteen"
            className="w-7 h-7 rounded-lg shadow-2xs shrink-0"
          />
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-[#0A2540] leading-tight truncate tracking-tight">Savora Floor</div>
            <div className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1 leading-tight">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Plant II &bull; Shift Active</span>
            </div>
          </div>
        </div>

        <div className="relative w-48 sm:w-64 md:w-80 hidden md:block">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search checklists, machines, logs..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl py-1.5 pl-9 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition"
          />
        </div>
      </div>

      {/* Center: Active Shift Execution Status Pill (Responsive) */}
      <div className="hidden md:flex items-center gap-2 sm:gap-3 px-3 py-1 rounded-full bg-indigo-50/80 border border-indigo-100 text-xs text-indigo-700 font-mono">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
          <span className="text-indigo-950 font-bold">Shift 1 &amp; Gen</span>
          <span className="text-indigo-300 hidden sm:inline">•</span>
          <span className="text-indigo-700 hidden sm:inline">06:00 – 14:00</span>
        </div>
        <div className="w-px h-3.5 bg-indigo-200 hidden lg:block" />
        <div className="hidden lg:flex items-center gap-1.5 text-indigo-600">
          <Clock className="w-3.5 h-3.5 text-indigo-500" />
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
    </header>
  );
}
