import React, { Suspense } from "react";
import OperatorSidebar from "@/components/OperatorSidebar";
import OperatorHeader from "@/components/OperatorHeader";
import MobileBottomNav from "@/components/MobileBottomNav";
import { SidebarProvider } from "@/components/SidebarContext";
import AuthSessionGuard from "@/components/AuthSessionGuard";
import LivePushToast from "@/components/LivePushToast";

export const metadata = {
  title: "Bajaj Floor Operations Terminal",
  description: "Touchscreen Check Sheet Execution & Quality Monitoring",
};

export default function OperatorLayout({ children }) {
  return (
    <SidebarProvider>
      <Suspense fallback={null}>
        <AuthSessionGuard scope="operator" />
      </Suspense>
      <LivePushToast />
      <div className="fixed inset-0 h-[100dvh] w-full bg-canvas text-slate-900 flex font-sans overflow-hidden overscroll-none selection:bg-brand selection:text-white">
        {/* Responsive Operator Sidebar (Permanent on desktop >= lg, slide-out drawer on mobile < lg) */}
        <Suspense fallback={<div className="hidden lg:flex w-64 bg-white border-r border-slate-200 shrink-0 h-full" />}>
          <OperatorSidebar />
        </Suspense>

        {/* Main Terminal Shell with Header & Independent Scrollable Content */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          <Suspense fallback={<div className="h-14 lg:h-16 bg-white border-b border-slate-200 shrink-0" />}>
            <OperatorHeader />
          </Suspense>
          <main className="flex-1 w-full max-w-full min-w-0 p-3 sm:p-5 md:p-6 pb-[calc(82px+env(safe-area-inset-bottom))] lg:pb-6 overflow-y-auto overflow-x-hidden overscroll-y-contain">
            <Suspense fallback={<div className="py-20 text-center text-xs text-slate-500">Loading Floor Terminal...</div>}>
              {children}
            </Suspense>
          </main>
        </div>

        {/* Native Mobile Bottom Tab Bar & Sheet (< lg) */}
        <Suspense fallback={null}>
          <MobileBottomNav mode="operator" />
        </Suspense>
      </div>
    </SidebarProvider>
  );
}
