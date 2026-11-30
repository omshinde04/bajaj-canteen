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
  Clock,
  Settings,
  Power,
  Play,
  Check,
  AlertCircle,
  History,
  Zap,
} from "lucide-react";

const ALL_DAYS = [
  { code: "MON", label: "Monday" },
  { code: "TUE", label: "Tuesday" },
  { code: "WED", label: "Wednesday" },
  { code: "THU", label: "Thursday" },
  { code: "FRI", label: "Friday" },
  { code: "SAT", label: "Saturday" },
  { code: "SUN", label: "Sunday" },
];

const PRESET_TIMES = [
  { time: "14:30", label: "Post Shift A (14:30)", desc: "Trigger after morning shift sign-off" },
  { time: "17:30", label: "General Shift (17:30)", desc: "End of plant administrative hours" },
  { time: "18:00", label: "Standard EOD (18:00)", desc: "Standard reconciled plant summary" },
  { time: "22:30", label: "Post Shift B (22:30)", desc: "Trigger after second shift close" },
];

export default function ReportDispatchPage() {
  const [activeTab, setActiveTab] = useState("recipients"); // "recipients" | "schedule"
  const [recipients, setRecipients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [testSending, setTestSending] = useState(null);
  const [batchSending, setBatchSending] = useState(false);
  const [successToast, setSuccessToast] = useState("");
  const [errorToast, setErrorToast] = useState("");

  // Cron schedule state
  const [cronSettings, setCronSettings] = useState(null);
  const [cronHistory, setCronHistory] = useState([]);
  const [cronLoading, setCronLoading] = useState(false);
  const [cronSaving, setCronSaving] = useState(false);
  const [cronExecuting, setCronExecuting] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState("");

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

  const fetchCronSettings = async () => {
    setCronLoading(true);
    try {
      const res = await fetch("/api/cron/settings");
      const data = await res.json();
      if (data.success) {
        setCronSettings(data.schedule);
        setCronHistory(data.history || []);
        setTimeRemaining(data.timeRemaining || "");
      }
    } catch (e) {
      console.error("Failed to load cron settings:", e);
    } finally {
      setCronLoading(false);
    }
  };

  useEffect(() => {
    fetchRecipients();
    fetchCronSettings();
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
    setSuccessToast("");
    setErrorToast("");
    try {
      const res = await fetch("/api/report-dispatch/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientId: recipient._id }),
      });
      const data = await res.json();
      if (data.success) {
        fetchRecipients();
        const result = data.results?.[0];
        if (result?.status === "FAILED") {
          showErrorToast(result.error || "WhatsApp delivery failed via Meta Cloud API.");
          return;
        }
        const modeNotice = result?.simulated ? " (Simulation Mode)" : " (Live Meta Cloud API)";
        const templateNote = result?.notice ? " (Official template)" : "";
        showToast(`WhatsApp report dispatched to ${recipient.name}${templateNote}!${modeNotice} Check your WhatsApp.`);
      } else {
        showErrorToast(data.error || "Failed to dispatch WhatsApp message.");
      }
    } catch (e) {
      console.error(e);
      showErrorToast("Error triggering WhatsApp dispatch.");
    } finally {
      setTestSending(null);
    }
  };

  const handleBatchDispatch = async () => {
    if (!confirm("Are you sure you want to dispatch today's automated audit report to all active daily WhatsApp recipients?")) return;
    setBatchSending(true);
    setSuccessToast("");
    setErrorToast("");
    try {
      const res = await fetch("/api/report-dispatch/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true, frequency: "DAILY" }),
      });
      const data = await res.json();
      if (data.success) {
        fetchRecipients();
        if (data.failedCount > 0 && data.dispatchedCount === 0) {
          const firstError = data.results?.find((r) => r.status === "FAILED")?.error || "All dispatches failed via Meta Cloud API.";
          showErrorToast(`WhatsApp batch failed (0/${data.results?.length || 0} delivered): ${firstError}`);
        } else if (data.failedCount > 0) {
          showToast(`WhatsApp batch partial: ${data.dispatchedCount} sent, ${data.failedCount} failed.`);
        } else {
          showToast(`WhatsApp batch dispatch complete: ${data.dispatchedCount} delivered via Meta Cloud API! Check your WhatsApp.`);
        }
      } else {
        showErrorToast(data.error || "Batch dispatch error.");
      }
    } catch (e) {
      console.error(e);
      showErrorToast("Error executing batch dispatch.");
    } finally {
      setBatchSending(false);
    }
  };

  const handleSaveCronSettings = async () => {
    if (!cronSettings) return;
    setCronSaving(true);
    try {
      const res = await fetch("/api/cron/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cronSettings),
      });
      const data = await res.json();
      if (data.success) {
        setCronSettings(data.schedule);
        setTimeRemaining(data.timeRemaining || "");
        showToast("Automated cron schedule saved successfully!");
      } else {
        alert(`Failed to save schedule: ${data.error}`);
      }
    } catch (e) {
      console.error(e);
      alert("Error saving cron settings.");
    } finally {
      setCronSaving(false);
    }
  };

  const handleExecuteCronNow = async () => {
    if (!confirm("Are you sure you want to trigger the automated cron batch right now? Real WhatsApp reports and documents will be sent to all active daily recipients.")) return;
    setCronExecuting(true);
    try {
      const res = await fetch("/api/cron/daily-dispatch?force=true", {
        method: "POST",
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Cron batch executed: ${data.dispatchedCount} sent, ${data.failedCount} failed.`);
        fetchCronSettings();
        fetchRecipients();
      } else {
        alert(`Cron run error: ${data.error}`);
      }
    } catch (e) {
      console.error(e);
      alert("Error executing cron run.");
    } finally {
      setCronExecuting(false);
    }
  };

  const toggleCronDay = (dayCode) => {
    if (!cronSettings) return;
    const currentDays = cronSettings.activeDays || [];
    const nextDays = currentDays.includes(dayCode)
      ? currentDays.filter((d) => d !== dayCode)
      : [...currentDays, dayCode];
    if (nextDays.length === 0) {
      alert("At least one active dispatch day must be selected.");
      return;
    }
    setCronSettings({ ...cronSettings, activeDays: nextDays });
  };

  const showToast = (msg) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(""), 5000);
  };

  const showErrorToast = (msg) => {
    setErrorToast(msg);
    setTimeout(() => setErrorToast(""), 8000);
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
            <span>Report Dispatch &amp; Schedule Settings</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage WhatsApp recipients, automate shift timings, and configure cron report dispatches.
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
            title="Download full operational spreadsheet (XLSX)"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 mr-1 text-emerald-600" />
            <span>Export Excel</span>
          </Button>

          {activeTab === "recipients" ? (
            <>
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
            </>
          ) : (
            <Button
              variant="default"
              size="default"
              onClick={handleExecuteCronNow}
              disabled={cronExecuting}
              className="bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer font-semibold shadow-xs"
              title="Force trigger the automated cron batch right now"
            >
              <Zap className={`w-4 h-4 mr-1.5 ${cronExecuting ? "animate-spin" : ""}`} />
              <span>{cronExecuting ? "Executing Cron..." : "Run Cron Batch Now"}</span>
            </Button>
          )}

          <Button
            variant="outline"
            size="icon"
            onClick={() => {
              fetchRecipients();
              fetchCronSettings();
            }}
            disabled={loading || cronLoading}
            title="Refresh"
            className="h-9 w-9"
          >
            <RefreshCw className={`w-4 h-4 ${loading || cronLoading ? "animate-spin text-indigo-600" : ""}`} />
          </Button>
        </div>
      </div>

      {/* NAVIGATION TABS */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab("recipients")}
          className={`flex items-center gap-2 pb-3 px-3.5 text-xs font-bold border-b-2 transition cursor-pointer ${
            activeTab === "recipients"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Report Recipients &amp; Distribution ({recipients.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("schedule")}
          className={`flex items-center gap-2 pb-3 px-3.5 text-xs font-bold border-b-2 transition cursor-pointer ${
            activeTab === "schedule"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Automated Schedule &amp; Cron Engine</span>
          {cronSettings?.isEnabled ? (
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" title="Cron Active" />
          ) : (
            <span className="w-2 h-2 rounded-full bg-amber-400" title="Cron Paused" />
          )}
        </button>
      </div>

      {/* TOAST NOTIFICATIONS */}
      {successToast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between gap-2 shadow-xs animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span className="font-medium">{successToast}</span>
          </div>
          <button
            onClick={() => setSuccessToast("")}
            className="text-emerald-700 hover:text-emerald-950 font-bold px-1.5 cursor-pointer"
          >
            &times;
          </button>
        </div>
      )}

      {errorToast && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-2 shadow-xs animate-in fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span className="font-medium">{errorToast}</span>
          </div>
          <button
            onClick={() => setErrorToast("")}
            className="text-rose-700 hover:text-rose-950 font-bold px-1.5 cursor-pointer"
          >
            &times;
          </button>
        </div>
      )}

      {/* TAB 1: RECIPIENTS & DISTRIBUTION */}
      {activeTab === "recipients" && (
        <div className="space-y-6">
          {/* META CLOUD API (OPTION A) TELEMETRY BANNER */}
          <div className="p-3.5 rounded-xl bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-xs">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              <div>
                <span className="font-bold text-emerald-400 mr-2">Meta WhatsApp Cloud API (Option A):</span>
                <span className="text-slate-300">
                  Direct official gateway active. Scheduled daily EOD batch dispatch active.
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
              Official templates and documents (PDF &amp; XLSX) deliver directly to verified handsets. Reply with any message (e.g. &quot;Hi&quot;) to the WhatsApp sender on your mobile to activate your 24-hour custom text session!
            </div>
          </div>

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
                          Excel (.xlsx)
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
                      className="p-0 h-auto text-indigo-600 font-semibold cursor-pointer"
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
                        className="h-8 w-8 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(r._id, r.name)}
                        title="Delete"
                        className="h-8 w-8 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: AUTOMATED CRON & SCHEDULE ENGINE */}
      {activeTab === "schedule" && (
        <div className="space-y-6">
          {cronLoading || !cronSettings ? (
            <LoaderBlock text="Loading automated cron scheduling engine..." />
          ) : (
            <>
              {/* TOP TELEMETRY STATUS CARDS */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 1. Engine Status */}
                <Card className="p-4 border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Automation Engine
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        cronSettings.isEnabled
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {cronSettings.isEnabled ? "ACTIVE" : "PAUSED"}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-xl font-extrabold text-slate-900">
                      {cronSettings.isEnabled ? "Daily Cron Online" : "Dispatch Paused"}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {cronSettings.isEnabled
                      ? `Automated EOD batch triggers at ${cronSettings.dispatchTime} IST.`
                      : "Automatic dispatches are temporarily halted."}
                  </p>
                </Card>

                {/* 2. Next Scheduled Run */}
                <Card className="p-4 border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Next Scheduled Run
                    </span>
                    <Clock className="w-4 h-4 text-indigo-600" />
                  </div>
                  <div className="text-xl font-extrabold text-indigo-700">
                    {timeRemaining || "Scheduled"}
                  </div>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {cronSettings.nextRunAt
                      ? new Date(cronSettings.nextRunAt).toLocaleString("en-IN", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        }) + " IST"
                      : "Pending calculation"}
                  </p>
                </Card>

                {/* 3. Last Run Status */}
                <Card className="p-4 border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Last Execution
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        cronSettings.lastRunStatus === "SUCCESS"
                          ? "bg-emerald-100 text-emerald-800"
                          : cronSettings.lastRunStatus === "PARTIAL"
                          ? "bg-amber-100 text-amber-800"
                          : cronSettings.lastRunStatus === "FAILED"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {cronSettings.lastRunStatus || "IDLE"}
                    </span>
                  </div>
                  <div className="text-xl font-extrabold text-slate-900">
                    {cronSettings.lastRunSummary
                      ? `${cronSettings.lastRunSummary.successfulCount || 0} Sent (${cronSettings.lastRunSummary.failedCount || 0} Failed)`
                      : "Ready"}
                  </div>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {cronSettings.lastRunAt
                      ? new Date(cronSettings.lastRunAt).toLocaleString("en-IN", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        }) + " IST"
                      : "No runs yet today"}
                  </p>
                </Card>
              </div>

              {/* CRON CONFIGURATION FORM */}
              <Card className="p-6 border-slate-200 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <Settings className="w-5 h-5 text-indigo-600" />
                      <span>Cron Timing &amp; Dispatch Rules</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Configure factory automated report timings, operating days, and document attachment policies.
                    </p>
                  </div>

                  {/* MASTER TOGGLE SWITCH */}
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-slate-700">
                      {cronSettings.isEnabled ? "Automation Enabled" : "Automation Disabled"}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCronSettings({ ...cronSettings, isEnabled: !cronSettings.isEnabled })
                      }
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        cronSettings.isEnabled ? "bg-emerald-600" : "bg-slate-300"
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                          cronSettings.isEnabled ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* 1. TIMING CONFIGURATION & PRESETS */}
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                        Daily Execution Time (24-Hour Format IST)
                      </label>
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-slate-400" />
                        <Input
                          type="time"
                          value={cronSettings.dispatchTime || "18:00"}
                          onChange={(e) =>
                            setCronSettings({ ...cronSettings, dispatchTime: e.target.value })
                          }
                          className="font-mono text-sm w-40"
                        />
                        <span className="text-xs text-slate-500 font-medium">Indian Standard Time (IST)</span>
                      </div>
                    </div>

                    {/* Factory Presets */}
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                        Quick Factory Shift Presets:
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {PRESET_TIMES.map((preset) => (
                          <button
                            key={preset.time}
                            type="button"
                            onClick={() =>
                              setCronSettings({ ...cronSettings, dispatchTime: preset.time })
                            }
                            className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                              cronSettings.dispatchTime === preset.time
                                ? "border-indigo-600 bg-indigo-50/70 text-indigo-900"
                                : "border-slate-200 bg-white hover:border-slate-300 text-slate-700"
                            }`}
                          >
                            <div className="font-bold text-xs flex items-center justify-between">
                              <span>{preset.label}</span>
                              {cronSettings.dispatchTime === preset.time && (
                                <Check className="w-3.5 h-3.5 text-indigo-600" />
                              )}
                            </div>
                            <div className="text-[10px] text-slate-500 mt-0.5">{preset.desc}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* 2. ACTIVE OPERATION DAYS */}
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                        Active Plant Operation Days
                      </label>
                      <p className="text-xs text-slate-500">
                        Select which days of the week the automated cron report should dispatch.
                      </p>
                      <div className="flex flex-wrap gap-2 pt-2">
                        {ALL_DAYS.map((d) => {
                          const isActive = cronSettings.activeDays?.includes(d.code);
                          return (
                            <button
                              key={d.code}
                              type="button"
                              onClick={() => toggleCronDay(d.code)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                                isActive
                                  ? "bg-indigo-600 text-white shadow-xs"
                                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200"
                              }`}
                            >
                              {d.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Automated File Attachments Policies */}
                    <div className="space-y-2 pt-3 border-t border-slate-100">
                      <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                        Automated File Attachments
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        <label className="flex items-center gap-2.5 p-2.5 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer hover:border-slate-300 transition">
                          <input
                            type="checkbox"
                            checked={cronSettings.autoAttachPdf}
                            onChange={(e) =>
                              setCronSettings({
                                ...cronSettings,
                                autoAttachPdf: e.target.checked,
                              })
                            }
                            className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer"
                          />
                          <FileText className="w-4 h-4 text-rose-500 shrink-0" />
                          <div className="text-xs">
                            <span className="font-bold text-slate-800 block">Attach PDF Dossier</span>
                            <span className="text-[10px] text-slate-500">Vector multi-page document</span>
                          </div>
                        </label>

                        <label className="flex items-center gap-2.5 p-2.5 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer hover:border-slate-300 transition">
                          <input
                            type="checkbox"
                            checked={cronSettings.autoAttachExcel}
                            onChange={(e) =>
                              setCronSettings({
                                ...cronSettings,
                                autoAttachExcel: e.target.checked,
                              })
                            }
                            className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer"
                          />
                          <FileSpreadsheet className="w-4 h-4 text-emerald-500 shrink-0" />
                          <div className="text-xs">
                            <span className="font-bold text-slate-800 block">Attach Excel (.xlsx)</span>
                            <span className="text-[10px] text-slate-500">Full multi-tab workbook</span>
                          </div>
                        </label>
                      </div>
                    </div>
                  </div>
                </div>

                {/* BOTTOM ACTION BAR */}
                <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-slate-500 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span>Cron endpoint: <code className="font-mono text-[11px] bg-slate-100 px-1 py-0.5 rounded">/api/cron/daily-dispatch</code></span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <Button
                      variant="outline"
                      size="default"
                      onClick={fetchCronSettings}
                      disabled={cronSaving}
                      className="cursor-pointer text-xs"
                    >
                      Reset Changes
                    </Button>

                    <Button
                      variant="default"
                      size="default"
                      onClick={handleSaveCronSettings}
                      disabled={cronSaving}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer font-semibold shadow-xs text-xs"
                    >
                      <Check className="w-4 h-4 mr-1.5" />
                      <span>{cronSaving ? "Saving Configuration..." : "Save Schedule Settings"}</span>
                    </Button>
                  </div>
                </div>
              </Card>

              {/* CRON EXECUTION HISTORY LOG */}
              <Card className="p-6 border-slate-200 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                      <History className="w-4 h-4 text-slate-500" />
                      <span>Recent Automated Cron Execution Logs</span>
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Audit ledger of recent scheduled and forced WhatsApp report dispatches.
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={fetchCronSettings}
                    className="text-xs text-slate-500 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 mr-1" />
                    Refresh Logs
                  </Button>
                </div>

                {cronHistory.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 text-xs">
                    No execution logs recorded yet. Use &quot;Run Cron Batch Now&quot; above to execute a test run.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-50/70">
                          <th className="py-2.5 px-3">Execution Time</th>
                          <th className="py-2.5 px-3">Trigger Type</th>
                          <th className="py-2.5 px-3">Report Date</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3">Recipients</th>
                          <th className="py-2.5 px-3">Attachments</th>
                          <th className="py-2.5 px-3">Duration</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                        {cronHistory.map((item) => (
                          <tr key={item._id} className="hover:bg-slate-50/50 transition">
                            <td className="py-2.5 px-3 text-slate-800">
                              {new Date(item.dispatchedAt || item.createdAt).toLocaleString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                                second: "2-digit",
                              })}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="font-semibold text-slate-700">
                                {item.triggerType === "SCHEDULED_CRON" ? "⏰ Scheduled Cron" : "⚡ Manual Force"}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">{item.targetDate}</td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  item.status === "SUCCESS"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : item.status === "PARTIAL"
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-rose-100 text-rose-800"
                                }`}
                              >
                                {item.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-800 font-bold">
                              {item.successfulCount} / {item.totalRecipients}
                              {item.failedCount > 0 && (
                                <span className="text-rose-600 ml-1">({item.failedCount} fail)</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-1">
                                {item.attachmentsDispatched?.includes("PDF") && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                    PDF
                                  </span>
                                )}
                                {item.attachmentsDispatched?.includes("EXCEL") && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    XLSX
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-500">{item.durationMs || 0}ms</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      )}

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
                  <option value="BOTH">Daily &amp; Monthly</option>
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
                  <span className="font-medium text-slate-800">Attach Excel (.xlsx)</span>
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
