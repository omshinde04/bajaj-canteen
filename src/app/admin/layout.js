import React, { Suspense } from "react";
import AdminSidebar from "@/components/AdminSidebar";
import AdminHeader from "@/components/AdminHeader";
import MobileBottomNav from "@/components/MobileBottomNav";
import { SidebarProvider } from "@/components/SidebarContext";

export const metadata = {
  title: "Bajaj Operations Admin Console 2.0",
  description: "Enterprise Check Sheet, Shift, and Canteen Management",
};

export default function AdminLayout({ children }) {
  return (
    <SidebarProvider>
      <div className="h-[100dvh] w-full bg-[#F4F5F7] text-slate-900 flex font-sans overflow-hidden selection:bg-blue-100 selection:text-blue-900 print:h-auto print:overflow-visible print:bg-white print:block">
        {/* Responsive Admin Sidebar (Permanent on desktop >= lg, slide-out drawer on mobile < lg) */}
        <AdminSidebar />

        {/* Main Application Shell */}
        <div className="flex-1 flex flex-col min-w-0 h-[100dvh] overflow-hidden bg-[#F4F5F7] print:h-auto print:overflow-visible print:bg-white print:block">
          <AdminHeader />
          <main className="flex-1 w-full max-w-full min-w-0 p-3 sm:p-6 md:p-8 pb-[calc(70px+env(safe-area-inset-bottom))] lg:pb-8 overflow-y-auto overflow-x-hidden print:p-0 print:overflow-visible print:h-auto print:block">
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
