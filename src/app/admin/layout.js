import React from "react";
import AdminSidebar from "@/components/AdminSidebar";
import AdminHeader from "@/components/AdminHeader";
import { SidebarProvider } from "@/components/SidebarContext";

export const metadata = {
  title: "Bajaj Operations Admin Console 2.0",
  description: "Enterprise Check Sheet, Shift, and Canteen Management",
};

export default function AdminLayout({ children }) {
  return (
    <SidebarProvider>
      <div className="h-screen w-full bg-[#F8FAFC] text-slate-900 flex font-sans overflow-hidden selection:bg-indigo-100 selection:text-indigo-900 print:h-auto print:overflow-visible print:bg-white print:block">
        {/* Responsive Admin Sidebar (Permanent on desktop >= lg, slide-out drawer on mobile < lg) */}
        <AdminSidebar />

        {/* Main Application Shell */}
        <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden bg-[#F8FAFC] print:h-auto print:overflow-visible print:bg-white print:block">
          <AdminHeader />
          <main className="flex-1 p-3 sm:p-6 md:p-8 overflow-y-auto print:p-0 print:overflow-visible print:h-auto print:block">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
