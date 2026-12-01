"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  LogOut,
  Clock,
  X,
  Menu,
  KeyRound,
} from "lucide-react";
import NotificationBell from "@/components/NotificationBell";
import { useSidebar } from "@/components/SidebarContext";
import AdminOtpPasswordModal from "@/components/AdminOtpPasswordModal";

export default function AdminHeader() {
  const router = useRouter();
  const { toggle } = useSidebar();
  const [user, setUser] = useState({ name: "Admin", role: { name: "Admin" }, email: "admin@bajaj.com" });
  const [loggingOut, setLoggingOut] = useState(false);
  const [headerSearch, setHeaderSearch] = useState("");
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [otpToast, setOtpToast] = useState("");

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (data.authenticated && data.user) {
          setUser(data.user);
        }
      })
      .catch(() => {});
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

  const handleHeaderSearch = (e) => {
    e.preventDefault();
    if (headerSearch.trim()) {
      router.push(`/admin/checksheets?search=${encodeURIComponent(headerSearch.trim())}`);
    }
  };

  return (
    <header className="h-14 lg:h-16 pt-safe border-b border-slate-200/80 bg-white/95 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between sticky top-0 z-40 shadow-2xs font-sans print:hidden">
      {/* Left: Mobile Bajaj Brand + Hamburger Toggle + Search / Context bar */}
      <div className="flex items-center gap-2 sm:gap-4 min-w-0">
        {/* Mobile Hamburger Menu Button (visible on screens < lg) */}
        <button
          type="button"
          onClick={toggle}
          className="lg:hidden p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 active:scale-95 transition cursor-pointer shrink-0"
          aria-label="Toggle navigation drawer"
          title="Toggle Navigation"
        >
          <Menu className="w-5 h-5 text-slate-700" />
        </button>

        {/* Mobile App Brand Pill (< md) */}
        <div className="flex items-center gap-2 md:hidden min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#0A2540] text-white text-xs font-black flex items-center justify-center shrink-0">
            B
          </div>
          <span className="text-xs font-bold text-slate-900 truncate">Admin OS</span>
        </div>

        <form onSubmit={handleHeaderSearch} className="relative w-48 sm:w-64 md:w-80 hidden md:block">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={headerSearch}
            onChange={(e) => setHeaderSearch(e.target.value)}
            placeholder="Search checksheets, departments, tea counts..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl py-1.5 pl-9 pr-8 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition"
          />
          {headerSearch && (
            <button
              type="button"
              onClick={() => setHeaderSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>

        {/* Live Shift Pill (Responsive) */}
        <div className="hidden xs:flex sm:flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-full bg-slate-100 border border-slate-200/80 text-[11px] sm:text-xs text-slate-700 shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
          <span className="font-semibold text-slate-900">Shift A</span>
          <span className="text-[10px] text-slate-500 font-mono hidden sm:inline">(06:00 – 14:00)</span>
        </div>
      </div>

      {/* Right User Bar */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        {/* In-App Live Notifications Bell */}
        <NotificationBell role="ADMIN" />

        {/* User Badge */}
        <div className="flex items-center gap-2 sm:gap-3 pl-1 sm:pl-2 border-l border-slate-200">
          <div className="w-8 h-8 rounded-full sm:rounded-xl bg-[#0A2540] flex items-center justify-center font-bold text-xs text-white shadow-xs shrink-0">
            {user.name?.[0] || "A"}
          </div>
          <div className="hidden md:block text-left">
            <div className="text-xs font-semibold text-slate-900 truncate max-w-[120px]">{user.name}</div>
            <div className="text-[10px] text-[#0052CC] font-medium">{user.role?.name || "Admin"}</div>
          </div>

          <button
            type="button"
            onClick={() => setPasswordModalOpen(true)}
            className="p-2 rounded-xl text-slate-500 hover:text-[#0052CC] hover:bg-blue-50 transition cursor-pointer"
            title="Update Password via Outlook OTP"
            aria-label="Update Password via Outlook OTP"
          >
            <KeyRound className="w-4 h-4" />
          </button>

          {/* Logout Button (Desktop & Tablet; mobile uses Bottom Menu Sheet) */}
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="hidden sm:flex p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {otpToast && (
        <div className="fixed top-16 right-4 z-50 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold shadow-lg">
          {otpToast}
        </div>
      )}

      <AdminOtpPasswordModal
        open={passwordModalOpen}
        onOpenChange={setPasswordModalOpen}
        defaultEmail={user?.email || ""}
        purpose="UPDATE_PASSWORD"
        lockEmail={true}
        onSuccess={({ message }) => {
          setOtpToast(message || "Admin password updated!");
          setTimeout(() => setOtpToast(""), 4000);
        }}
      />
    </header>
  );
}
