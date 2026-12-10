"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Sheet, List, ListItem, BlockTitle, Badge } from "konsta/react";
import {
  LayoutDashboard,
  FileSpreadsheet,
  FileDown,
  MailCheck,
  UtensilsCrossed,
  ClipboardCheck,
  PackageCheck,
  Coffee,
  Clock,
  SlidersHorizontal,
  Building2,
  Users,
  BellRing,
  Download,
  LogOut,
  ArrowLeftRight,
  Smartphone,
  X,
  Trash2,
} from "lucide-react";
import { usePwa } from "@/components/PwaPlatformProvider";
import { getCachedUser, fetchCurrentUser, logoutSession } from "@/lib/client-session";
import PushNotificationBanner from "@/components/PushNotificationBanner";
import { resolveUserModules, isAdminRole } from "@/lib/roles";

export default function MobileBottomNav({ mode = "operator" }) {
  const pathname = usePathname();
  const router = useRouter();
  const { platform, setPlatform, isStandalone, promptInstall } = usePwa();

  const [mounted, setMounted] = useState(false);
  const [user, setUser] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let active = true;
    const cached = getCachedUser();
    if (cached) {
      setUser(cached);
    }

    fetchCurrentUser().then((resolvedUser) => {
      if (active) setUser(resolvedUser);
    });

    if (mode === "admin") {
      fetch("/api/notifications")
        .then((r) => r.json())
        .then((data) => {
          if (active && data?.success && data.unreadCount !== undefined) {
            setUnreadCount(data.unreadCount);
          }
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [pathname, mode]);

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    setLoggingOut(true);
    await logoutSession();
  };

  const roleCode = user?.role?.code || "";
  const isAdmin = isAdminRole(user);
  const allowedModules = resolveUserModules(user);
  const allowedSet = new Set(allowedModules);
  const effectivePlatform = mounted ? platform : "ios";
  const effectiveStandalone = mounted ? isStandalone : false;
  const themeClass = effectivePlatform === "ios" ? "k-ios" : "k-material";
  const isAuthPending = mode !== "admin" && !user;

  // Build bottom tab bar items
  let tabs = [];
  let moreLinks = [];

  if (mode === "admin") {
    tabs = [
      { label: "Overview", href: "/admin/dashboard", icon: LayoutDashboard },
      { label: "Checks", href: "/admin/checksheets", icon: FileSpreadsheet },
      { label: "Reports", href: "/admin/reports", icon: FileDown },
      { label: "Dispatch", href: "/admin/dispatch", icon: MailCheck },
    ];
    moreLinks = [
      { label: "Tea Logistics", subtitle: "Liters dispatched & wastage", href: "/admin/tea-count", icon: Coffee },
      { label: "Departments & Shifts", subtitle: "Plant units & shift timings", href: "/admin/departments", icon: Building2 },
      { label: "Users & Roles", subtitle: "Access governance", href: "/admin/users", icon: Users },
      {
        label: "Notifications",
        subtitle: "WhatsApp, Email & alerts",
        href: "/admin/notifications",
        icon: BellRing,
        badge: unreadCount > 0 ? unreadCount : null,
      },
      { label: "Switch to Floor View", subtitle: "Operator terminal workspace", href: "/operator", icon: ArrowLeftRight },
    ];
  } else if (isAuthPending) {
    tabs = [];
    moreLinks = [];
  } else {
    const mobileModuleTabs = [
      { moduleKey: "counters", label: "Counters", subtitle: "Shifts & VIP plates", href: "/operator/counters", icon: UtensilsCrossed },
      { moduleKey: "checksheets", label: "Checksheets", subtitle: "Daily inspections", href: "/operator/checksheets", icon: ClipboardCheck },
      { moduleKey: "tea-delivery", label: "Tea Kettles", subtitle: "Kettle liters & returns", href: "/operator/tea-delivery", icon: Coffee },
      { moduleKey: "biscuit-audit", label: "Biscuits", subtitle: "Opening & closing balance", href: "/operator/biscuit-audit", icon: PackageCheck },
      { moduleKey: "overtime", label: "OT Roster", subtitle: "Department OT logs", href: "/operator/overtime", icon: Clock },
      { moduleKey: "garbage", label: "Garbage", subtitle: "Food, dry & wet waste", href: "/operator/garbage", icon: Trash2 },
    ].filter((item) => isAdmin || allowedSet.has(item.moduleKey));

    if (roleCode === "OT_SUPERVISOR" && mobileModuleTabs.length === 1 && mobileModuleTabs[0].moduleKey === "overtime") {
      tabs = [mobileModuleTabs[0]];
    } else if (isAdmin) {
      tabs = [
        { label: "Floor Hub", href: "/operator", icon: LayoutDashboard },
        ...mobileModuleTabs.slice(0, 3),
      ];
      moreLinks = [
        ...mobileModuleTabs.slice(3).map(({ label, subtitle, href, icon }) => ({ label, subtitle, href, icon })),
        {
          label: "Return to Admin Console",
          subtitle: "KPIs, Reports & Dispatch",
          href: "/admin/dashboard",
          icon: ArrowLeftRight,
        },
      ];
    } else if (mobileModuleTabs.length <= 3) {
      tabs = [
        ...mobileModuleTabs,
        { label: "Overview", href: "/operator", icon: LayoutDashboard },
      ];
    } else {
      tabs = [
        { label: "Floor Hub", href: "/operator", icon: LayoutDashboard },
        ...mobileModuleTabs.slice(0, 3),
      ];
      moreLinks = mobileModuleTabs.slice(3).map(({ label, subtitle, href, icon }) => ({
        label,
        subtitle,
        href,
        icon,
      }));
    }
  }

  return (
    <>
      {/* FIXED MOBILE BOTTOM TAB BAR (< lg only) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/92 backdrop-blur-xl border-t border-slate-200/80 px-1.5 pt-1.5 pb-[max(8px,env(safe-area-inset-bottom))] flex items-center justify-around shadow-[0_-4px_20px_-6px_rgba(15,23,42,0.08)] print:hidden select-none"
      >
        {isAuthPending ? (
          <div className="flex items-center justify-center gap-3 py-1.5 px-4 animate-pulse">
            <div className="w-16 h-8 rounded-xl bg-slate-100" />
            <div className="w-14 h-8 rounded-xl bg-slate-100" />
          </div>
        ) : (
          tabs.map((tab) => {
          const IconComp = tab.icon;
          const isActive =
            pathname === tab.href ||
            (tab.href !== "/operator" &&
              tab.href !== "/admin/dashboard" &&
              pathname.startsWith(tab.href));

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-col items-center justify-center min-w-[56px] py-1 rounded-xl transition active:scale-95 ${
                isActive ? "text-brand" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <div
                className={`px-3 py-1 rounded-full transition relative ${
                  effectivePlatform === "material" && isActive
                    ? "bg-brand/12"
                    : "bg-transparent"
                }`}
              >
                <IconComp className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.9} />
              </div>
              <span
                className={`text-[10px] mt-0.5 leading-none ${
                  isActive ? "font-bold" : "font-medium"
                }`}
              >
                {tab.label}
              </span>
            </Link>
          );
        })
        )}

        {/* More / Terminal Menu Button */}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={`flex flex-col items-center justify-center min-w-[56px] py-1 rounded-xl transition active:scale-95 cursor-pointer relative ${
            moreOpen ? "text-brand" : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <div className="px-3 py-1 rounded-full relative">
            <SlidersHorizontal className="w-5 h-5" strokeWidth={moreOpen ? 2.4 : 1.9} />
            {mode === "admin" && unreadCount > 0 && (
              <span className="absolute top-0.5 right-1.5 w-2 h-2 rounded-full bg-rose-600" />
            )}
          </div>
          <span className="text-[10px] mt-0.5 leading-none font-medium">
            Menu
          </span>
        </button>
      </nav>

      {/* NATIVE KONSTA BOTTOM SHEET MENU */}
      <div className={`${themeClass} lg:hidden`}>
        <Sheet
          opened={moreOpen}
          onBackdropClick={() => setMoreOpen(false)}
          className={`pb-safe z-50 max-h-[85dvh] overflow-y-auto ${
            moreOpen ? "" : "invisible pointer-events-none"
          }`}
        >
          <div className="bg-slate-50 pt-3 pb-6">
            <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-3" />

            {/* User Profile Card */}
            <div className="px-4 pb-2 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-navy text-white text-sm font-bold flex items-center justify-center shrink-0">
                  {user?.name?.[0] || "S"}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {user?.name || "Savora Operations"}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {user?.role?.name || (mode === "admin" ? "Administrator" : "Loading role...")}
                    {user?.department?.name ? ` • ${user.department.name}` : ""}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="p-2 rounded-full bg-slate-200/70 text-slate-600 cursor-pointer"
                aria-label="Close menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {moreLinks.length > 0 && (
              <>
                <BlockTitle>Modules &amp; Navigation</BlockTitle>
                <List strong inset>
                  {moreLinks.map((item) => {
                    const ItemIcon = item.icon;
                    return (
                      <ListItem
                        key={item.href}
                        link
                        title={item.label}
                        subtitle={item.subtitle}
                        media={<ItemIcon className="w-5 h-5 text-brand" />}
                        after={
                          item.badge ? (
                            <Badge colors={{ bg: "bg-rose-600" }}>{item.badge}</Badge>
                          ) : null
                        }
                        onClick={() => {
                          setMoreOpen(false);
                          router.push(item.href);
                        }}
                      />
                    );
                  })}
                </List>
              </>
            )}

            <BlockTitle>App &amp; Session</BlockTitle>
            <List strong inset>
              <PushNotificationBanner
                variant="list-item"
                onCloseSheet={() => setMoreOpen(false)}
              />
              <ListItem
                title="Mobile UI Style"
                subtitle={effectivePlatform === "ios" ? "Apple iOS Theme" : "Android Material Theme"}
                media={<Smartphone className="w-5 h-5 text-slate-600" />}
                after={
                  <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setPlatform("ios")}
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                        effectivePlatform === "ios" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-500"
                      }`}
                    >
                      iOS
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlatform("material")}
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                        effectivePlatform === "material" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-500"
                      }`}
                    >
                      Android
                    </button>
                  </div>
                }
              />
              {!effectiveStandalone && (
                <ListItem
                  link
                  title="Install App on Home Screen"
                  subtitle="Fullscreen iOS & Android PWA"
                  media={<Download className="w-5 h-5 text-emerald-600" />}
                  onClick={() => {
                    setMoreOpen(false);
                    promptInstall();
                  }}
                />
              )}
              <ListItem
                link
                title={loggingOut ? "Signing out..." : "Logout Session"}
                subtitle="Clear terminal authentication"
                media={<LogOut className="w-5 h-5 text-rose-600" />}
                onClick={handleLogout}
              />
            </List>
          </div>
        </Sheet>
      </div>
    </>
  );
}
