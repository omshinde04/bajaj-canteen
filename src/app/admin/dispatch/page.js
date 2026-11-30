"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Spinner, LoaderBlock } from "@/components/ui/loader";
import {
  MailCheck,
  Plus,
  Trash2,
  Edit2,
  Mail,
  Phone,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Send,
  Calendar,
  Building2,
  Sparkles,
  Smartphone,
  Shield,
  FileText,
  FileSpreadsheet,
  Download,
} from "lucide-react";

export default function ReportDispatchPage() {
  const [recipients, setRecipients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [testSending, setTestSending] = useState(null);
  const [batchSending, setBatchSending] = useState(false);
  const [successToast, setSuccessToast] = useState("");

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    whatsapp: "",
    frequency: "BOTH",
    departmentName: "All Departments",
    sendDailyReport: true,
    sendMonthlyReport: true,
    includePdf: true,
    includeExcel: true,
  });

  const fetchRecipients = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/report-dispatch");
      const data = await res.json();
      if (data.success) {
        setRecipients(data.recipients || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecipients();
  }, []);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({
      name: "",
      email: "",
      whatsapp: "+91 ",
      frequency: "BOTH",
      departmentName: "All Departments",
      sendDailyReport: true,
      sendMonthlyReport: true,
      includePdf: true,
      includeExcel: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setFormData({
      name: item.name,
      email: item.email,
      whatsapp: item.whatsapp,
      frequency: item.frequency || "BOTH",
      departmentName: item.departmentName || "All Departments",
      sendDailyReport: item.sendDailyReport !== false,
      sendMonthlyReport: item.sendMonthlyReport !== false,
      includePdf: item.includePdf !== false,
      includeExcel: item.includeExcel !== false,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      const url = "/api/report-dispatch";
      const method = editingItem ? "PUT" : "POST";
      const body = editingItem ? { id: editingItem._id, ...formData } : formData;

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        setModalOpen(false);
        fetchRecipients();
        showToast(editingItem ? "Recipient updated successfully!" : "New report recipient added!");
      }
    } catch (e) {
      console.error(e);
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!confirm(`Are you sure you want to remove ${name} from report distribution?`)) return;
    try {
      const res = await fetch(`/api/report-dispatch?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchRecipients();
        showToast("Recipient removed.");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSendTestReport = async (recipient) => {
    setTestSending(recipient._id);
    try {
      const res = await fetch("/api/report-dispatch/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientId: recipient._id }),
      });
      const data = await res.json();
      if (data.success) {
        const result = data.results?.[0];
        const modeNotice = result?.simulated ? " (Simulation Mode)" : " (Live Meta Cloud API)";
        const templateNote = result?.fallbackUsed ? " via approved Meta template" : "";
        showToast(`WhatsApp report dispatched to ${recipient.name}${templateNote}!${modeNotice} Check your WhatsApp.`);
      } else {
        alert(`Failed to dispatch WhatsApp message: ${data.error}`);
      }
    } catch (e) {
      console.error(e);
      alert("Error triggering WhatsApp dispatch.");
    } finally {
      setTestSending(null);
    }
  };

  const handleBatchDispatch = async () => {
    if (!confirm("Are you sure you want to dispatch today's automated audit report to all active daily WhatsApp recipients?")) return;
    setBatchSending(true);
    try {
      const res = await fetch("/api/report-dispatch/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true, frequency: "DAILY" }),
      });
      const data = await res.json();
      if (data.success) {
        fetchRecipients();
        showToast(`WhatsApp batch dispatch complete: ${data.dispatchedCount} delivered via Meta Cloud API! Check your WhatsApp.`);
      } else {
        alert(`Batch dispatch error: ${data.error}`);
      }
    } catch (e) {
      console.error(e);
      alert("Error executing batch dispatch.");
    } finally {
      setBatchSending(false);
    }
  };

  const showToast = (msg) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(""), 3500);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 font-sans">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse" />
            <span className="text-[11px] font-mono font-bold tracking-wider uppercase text-indigo-600">
              Automated Report Dispatch Configuration (Point 6)
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <MailCheck className="w-7 h-7 text-indigo-600" />
            <span>Report Dispatch Settings</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Reports कोणाच्या mail vr आणि whatsapp ver पाठवायचे ते Add, update, delete करा.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open("/api/reports/export?format=pdf&inline=true", "_blank")}
            className="text-rose-700 border-rose-200 bg-rose-50/50 hover:bg-rose-100 hover:text-rose-800 font-medium"
            title="Preview official PDF audit report in new tab"
          >
            <FileText className="w-3.5 h-3.5 mr-1 text-rose-600" />
            <span>Preview PDF</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open("/api/reports/export?format=excel", "_blank")}
            className="text-emerald-700 border-emerald-200 bg-emerald-50/50 hover:bg-emerald-100 hover:text-emerald-800 font-medium"
            title="Download full operational spreadsheet (CSV/Excel)"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 mr-1 text-emerald-600" />
            <span>Export Excel</span>
          </Button>

          <Button
            variant="default"
            size="default"
            onClick={handleBatchDispatch}
            disabled={batchSending || recipients.length === 0}
            className="bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer font-semibold shadow-xs"
            title="Dispatch today's audit report to all active WhatsApp recipients"
          >
            <Send className={`w-4 h-4 mr-1.5 ${batchSending ? "animate-spin" : ""}`} />
            <span>{batchSending ? "Dispatching WhatsApp..." : "Dispatch Daily WhatsApp"}</span>
          </Button>

          <Button
            variant="default"
            size="default"
            onClick={openCreateModal}
          >
            <Plus className="w-4 h-4 text-white" />
            <span>+ Add Report Recipient</span>
          </Button>

          <Button
            variant="outline"
            size="icon"
            onClick={fetchRecipients}
            disabled={loading}
            title="Refresh"
            className="h-9 w-9"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-indigo-600" : ""}`} />
          </Button>
        </div>
      </div>

      {/* META CLOUD API (OPTION A) TELEMETRY BANNER */}
      <div className="p-3.5 rounded-xl bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          <div>
            <span className="font-bold text-emerald-400 mr-2">Meta WhatsApp Cloud API (Option A):</span>
            <span className="text-slate-300">
              Direct official gateway active. Automated daily EOD batch dispatch scheduled.
            </span>
          </div>
        </div>
        <a
          href="/admin/notifications?channel=WHATSAPP"
          className="text-indigo-300 hover:text-white underline font-mono text-[11px] shrink-0"
        >
          View WhatsApp Outgoing Logs &rarr;
        </a>
      </div>

      {/* QUICK DELIVERY TIP */}
      <div className="px-4 py-3 rounded-xl bg-blue-50/70 border border-blue-200/60 text-blue-900 text-xs flex items-start gap-2.5 leading-relaxed">
        <span className="text-base select-none shrink-0">💡</span>
        <div>
          <span className="font-semibold text-blue-950">WhatsApp Delivery Tip: </span>
          Messages are delivered directly to your verified phone via Meta Cloud API. If you reply with any message (e.g., &quot;Hi&quot;) to the WhatsApp test number on your phone, you activate your 24-hour custom text session to receive full multi-line detailed dossiers instantly!
        </div>
      </div>

      {/* TOAST NOTIFICATION */}
      {successToast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2 shadow-xs animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span className="font-medium">{successToast}</span>
        </div>
      )}

      {/* RECIPIENTS CARDS GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <LoaderBlock text="Loading recipient configuration..." />
        ) : recipients.length === 0 ? (
          <Card className="col-span-full py-12 text-center text-slate-400 text-xs">
            No recipients configured yet. Click &quot;+ Add Report Recipient&quot; above.
          </Card>
        ) : (
          recipients.map((r) => (
            <Card
              key={r._id}
              className="p-5 space-y-4 hover:border-slate-300 transition flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">{r.name}</h3>
                    <span className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                      <Building2 className="w-3.5 h-3.5 text-slate-400" />
                      {r.departmentName || "All Departments"}
                    </span>
                  </div>
                  <Badge variant="indigo" className="font-mono">
                    {r.frequency}
                  </Badge>
                </div>

                {/* Email & WhatsApp Details */}
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-2 text-xs font-mono">
                  <div className="flex items-center gap-2 text-slate-700 truncate">
                    <Mail className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span className="truncate">{r.email}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-700">
                    <Smartphone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>{r.whatsapp}</span>
                  </div>
                </div>

                {/* Badges for Daily / Monthly */}
                <div className="flex items-center gap-2 text-[10px] flex-wrap">
                  {r.sendDailyReport && (
                    <Badge variant="success">
                      Daily Report (Active)
                    </Badge>
                  )}
                  {r.sendMonthlyReport && (
                    <Badge variant="indigo">
                      Monthly Report (Active)
                    </Badge>
                  )}
                </div>

                {/* Badges for Attachments (PDF / Excel) */}
                <div className="flex items-center gap-1.5 text-[10px] flex-wrap">
                  {r.includePdf !== false && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                      <FileText className="w-3 h-3 text-rose-500" />
                      PDF Dossier
                    </span>
                  )}
                  {r.includeExcel !== false && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <FileSpreadsheet className="w-3 h-3 text-emerald-500" />
                      Excel Sheet
                    </span>
                  )}
                </div>

                {/* Last Dispatched Timestamp */}
                <div className="text-[10px] text-slate-500 font-mono flex items-center gap-1.5 pt-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                  <span>
                    Last Sent:{" "}
                    <b>
                      {r.lastSentAt
                        ? new Date(r.lastSentAt).toLocaleString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "Never"}
                    </b>
                  </span>
                </div>
              </div>

              {/* Actions Footer */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <Button
                  variant="link"
                  size="sm"
                  onClick={() => handleSendTestReport(r)}
                  disabled={testSending === r._id}
                  className="p-0 h-auto text-indigo-600 font-semibold"
                >
                  <Send className={`w-3.5 h-3.5 mr-1 ${testSending === r._id ? "animate-spin" : ""}`} />
                  <span>{testSending === r._id ? "Dispatching..." : "Send Test Report"}</span>
                </Button>

                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => openEditModal(r)}
                    title="Edit"
                    className="h-8 w-8 text-slate-400 hover:text-slate-700"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(r._id, r.name)}
                    title="Delete"
                    className="h-8 w-8 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Shadcn Dialog: Create / Edit Report Recipient */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent onClose={() => setModalOpen(false)}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MailCheck className="w-4 h-4 text-indigo-600" />
              <span>{editingItem ? "Edit Report Recipient" : "Add Report Recipient"}</span>
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 text-xs">
            <div className="space-y-1">
              <label className="text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                Recipient Name / Title
              </label>
              <Input
                type="text"
                required
                placeholder="e.g. Ramesh Kulkarni (Canteen In-charge)"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>

            <div className="space-y-1">
              <label className="text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                Email Address (Mail वर पाठवण्यासाठी)
              </label>
              <Input
                type="email"
                required
                placeholder="e.g. admin@bajaj.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>

            <div className="space-y-1">
              <label className="text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                WhatsApp Mobile Number (Whatsapp वर पाठवण्यासाठी)
              </label>
              <Input
                type="text"
                required
                placeholder="e.g. +91 98000 00001"
                value={formData.whatsapp}
                onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                  Frequency
                </label>
                <select
                  value={formData.frequency}
                  onChange={(e) => setFormData({ ...formData, frequency: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-900 text-xs focus:outline-none focus:border-indigo-600 focus:bg-white"
                >
                  <option value="BOTH">Daily & Monthly</option>
                  <option value="DAILY">Daily Only</option>
                  <option value="MONTHLY">Monthly Only</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                  Department
                </label>
                <Input
                  type="text"
                  value={formData.departmentName}
                  onChange={(e) => setFormData({ ...formData, departmentName: e.target.value })}
                  placeholder="e.g. All Departments"
                />
              </div>
            </div>

            {/* WhatsApp Attachments Selection */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <label className="text-slate-700 font-semibold uppercase tracking-wider text-[10px] block">
                WhatsApp File Attachments (Point 6)
              </label>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="flex items-center gap-2 p-2.5 bg-white border border-slate-200 rounded-lg cursor-pointer hover:border-slate-300 transition">
                  <input
                    type="checkbox"
                    checked={formData.includePdf}
                    onChange={(e) => setFormData({ ...formData, includePdf: e.target.checked })}
                    className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer"
                  />
                  <FileText className="w-4 h-4 text-rose-500 shrink-0" />
                  <span className="font-medium text-slate-800">Attach Audit PDF</span>
                </label>
                <label className="flex items-center gap-2 p-2.5 bg-white border border-slate-200 rounded-lg cursor-pointer hover:border-slate-300 transition">
                  <input
                    type="checkbox"
                    checked={formData.includeExcel}
                    onChange={(e) => setFormData({ ...formData, includeExcel: e.target.checked })}
                    className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer"
                  />
                  <FileSpreadsheet className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span className="font-medium text-slate-800">Attach Excel Sheet</span>
                </label>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="default"
                loading={formLoading}
              >
                {formLoading ? "Saving..." : "Save Recipient"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
