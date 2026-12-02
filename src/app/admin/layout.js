import React, { Suspense } from "react";
import AdminSidebar from "@/components/AdminSidebar";
import AdminHeader from "@/components/AdminHeader";
import MobileBottomNav from "@/components/MobileBottomNav";
import { SidebarProvider } from "@/components/SidebarContext";
import AuthSessionGuard from "@/components/AuthSessionGuard";
import LivePushToast from "@/components/LivePushToast";

export const metadata = {
  title: "Bajaj Operations Admin Console 2.0",
  description: "Enterprise Check Sheet, Shift, and Canteen Management",
};

export default function AdminLayout({ children }) {
  return (
    <SidebarProvider>
      <Suspense fallback={null}>
        <AuthSessionGuard scope="admin" />
      </Suspense>
      <LivePushToast />
      <div className="fixed inset-0 h-[100dvh] w-full bg-canvas text-slate-900 flex font-sans overflow-hidden overscroll-none selection:bg-primary-soft selection:text-navy print:static print:h-auto print:overflow-visible print:bg-white print:block">
        {/* Responsive Admin Sidebar (Permanent on desktop >= lg, slide-out drawer on mobile < lg) */}
        <AdminSidebar />

        {/* Main Application Shell */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-canvas print:h-auto print:overflow-visible print:bg-white print:block">
          <AdminHeader />
          <main className="flex-1 w-full max-w-full min-w-0 p-3 sm:p-6 md:p-8 pb-[calc(82px+env(safe-area-inset-bottom))] lg:pb-8 overflow-y-auto overflow-x-hidden overscroll-y-contain print:p-0 print:overflow-visible print:h-auto print:block">
            {children}
          </main>
        </div>

        {/* Native Mobile Bottom Tab Bar & Sheet (< lg) */}
        <Suspense fallback={null}>
          <MobileBottomNav mode="admin" />
        </Suspense>
      </div>
    </SidebarProvider>
  );
}
