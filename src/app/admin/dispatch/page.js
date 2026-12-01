"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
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
import { LoaderBlock } from "@/components/ui/loader";
import {
  MailCheck,
  Plus,
  Trash2,
  Edit2,
  Mail,
  CheckCircle2,
  RefreshCw,
  Send,
  Building2,
  Smartphone,
  FileText,
  FileSpreadsheet,
  Clock,
  Settings,
  Check,
  AlertCircle,
  History,
  Zap,
  ChevronDown,
  ChevronRight,
  Copy,
  CheckCheck,
  Radio,
  Search,
  Power,
  Activity,
} from "lucide-react";

const ALL_DAYS = [
  { code: "MON", short: "M", label: "Mon", full: "Monday" },
  { code: "TUE", short: "T", label: "Tue", full: "Tuesday" },
  { code: "WED", short: "W", label: "Wed", full: "Wednesday" },
  { code: "THU", short: "T", label: "Thu", full: "Thursday" },
  { code: "FRI", short: "F", label: "Fri", full: "Friday" },
  { code: "SAT", short: "S", label: "Sat", full: "Saturday" },
  { code: "SUN", short: "S", label: "Sun", full: "Sunday" },
];

const PRESET_TIMES = [
  { time: "14:30", tag: "Shift A", label: "14:30 IST", desc: "Post morning shift close" },
  { time: "17:30", tag: "General", label: "17:30 IST", desc: "End of plant admin hours" },
  { time: "18:00", tag: "Standard", label: "18:00 IST", desc: "Daily plant EOD summary" },
  { time: "22:30", tag: "Shift B", label: "22:30 IST", desc: "Post second shift close" },
];

const FREQUENCY_FILTERS = [
  { key: "ALL", label: "All" },
  { key: "BOTH", label: "Daily & Monthly" },
  { key: "DAILY", label: "Daily" },
  { key: "MONTHLY", label: "Monthly" },
];

function getInitials(name = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "RC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function formatFrequencyLabel(freq) {
  if (freq === "DAILY") return "Daily";
  if (freq === "MONTHLY") return "Monthly";
  return "Daily + Monthly";
}

function getCronStatusBadge(status) {
  if (status === "SUCCESS") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (status === "PARTIAL") return "bg-amber-50 text-amber-700 border-amber-200";
  if (status === "FAILED") return "bg-rose-50 text-rose-700 border-rose-200";
  return "bg-slate-100 text-slate-600 border-slate-200";
}

export default function ReportDispatchPage() {
  const [activeTab, setActiveTab] = useState("recipients"); // "recipients" | "schedule"
  const [recipients, setRecipients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [testSending, setTestSending] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [batchSending, setBatchSending] = useState(false);
  const [successToast, setSuccessToast] = useState("");
  const [errorToast, setErrorToast] = useState("");
  const [copiedId, setCopiedId] = useState(null);

  // Interactive client filters for Recipients tab
  const [searchQuery, setSearchQuery] = useState("");
  const [frequencyFilter, setFrequencyFilter] = useState("ALL");

  // Cron schedule state
  const [cronSettings, setCronSettings] = useState(null);
  const [savedCronSnapshot, setSavedCronSnapshot] = useState(null);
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
        setSavedCronSnapshot(JSON.stringify(data.schedule));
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

  const hasUnsavedCronChanges = useMemo(() => {
    if (!cronSettings || !savedCronSnapshot) return false;
    return JSON.stringify(cronSettings) !== savedCronSnapshot;
  }, [cronSettings, savedCronSnapshot]);

  const filteredRecipients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return recipients.filter((r) => {
      const matchesFreq = frequencyFilter === "ALL" || (r.frequency || "BOTH") === frequencyFilter;
      if (!matchesFreq) return false;
      if (!q) return true;
      return (
        r.name?.toLowerCase().includes(q) ||
        r.email?.toLowerCase().includes(q) ||
        r.whatsapp?.toLowerCase().includes(q) ||
        r.departmentName?.toLowerCase().includes(q)
      );
    });
  }, [recipients, searchQuery, frequencyFilter]);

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

  const handleFrequencyChange = (nextFreq) => {
    setFormData((prev) => ({
      ...prev,
      frequency: nextFreq,
      sendDailyReport: nextFreq === "DAILY" || nextFreq === "BOTH",
      sendMonthlyReport: nextFreq === "MONTHLY" || nextFreq === "BOTH",
    }));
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
        showToast(editingItem ? "Recipient updated successfully." : "New report recipient added.");
      } else {
        showErrorToast("Failed to save recipient. Please check all fields.");
      }
    } catch (e) {
      console.error(e);
      showErrorToast("Network error while saving recipient.");
    } finally {
      setFormLoading(false);
    }
  };

  const handleQuickAttachmentToggle = async (recipient, field) => {
    const currentValue = recipient[field] !== false;
    const nextValue = !currentValue;
    const otherField = field === "includePdf" ? "includeExcel" : "includePdf";
    const otherValue = recipient[otherField] !== false;

    if (!nextValue && !otherValue) {
      showErrorToast("At least one format (PDF or Excel) should stay enabled.");
      return;
    }

    setTogglingId(`${recipient._id}-${field}`);
    try {
      const res = await fetch("/api/report-dispatch", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: recipient._id,
          [field]: nextValue,
        }),
      });
      if (res.ok) {
        setRecipients((prev) =>
          prev.map((item) => (item._id === recipient._id ? { ...item, [field]: nextValue } : item))
        );
      } else {
        showErrorToast("Could not update attachment preference.");
      }
    } catch (e) {
      console.error(e);
      showErrorToast("Connection error updating preference.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (id, name) => {
    if (!confirm(`Are you sure you want to remove ${name} from report distribution?`)) return;
    try {
      const res = await fetch(`/api/report-dispatch?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchRecipients();
        showToast(`${name} removed from distribution.`);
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
        const modeNotice = result?.simulated ? " (Simulation)" : " (Live Meta API)";
        showToast(`Dispatched WhatsApp report to ${recipient.name}${modeNotice}.`);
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
    if (
      !confirm(
        "Dispatch today's automated audit report to all active daily WhatsApp recipients?"
      )
    ) {
      return;
    }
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
          const firstError =
            data.results?.find((r) => r.status === "FAILED")?.error ||
            "All dispatches failed via Meta Cloud API.";
          showErrorToast(
            `Batch failed (0/${data.results?.length || 0} delivered): ${firstError}`
          );
        } else if (data.failedCount > 0) {
          showToast(
            `Batch partial: ${data.dispatchedCount} sent, ${data.failedCount} failed.`
          );
        } else {
          showToast(
            `Batch complete: ${data.dispatchedCount} delivered via Meta Cloud API.`
          );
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
        setSavedCronSnapshot(JSON.stringify(data.schedule));
        setTimeRemaining(data.timeRemaining || "");
        showToast("Automated cron schedule saved.");
      } else {
        showErrorToast(`Failed to save schedule: ${data.error}`);
      }
    } catch (e) {
      console.error(e);
      showErrorToast("Error saving cron settings.");
    } finally {
      setCronSaving(false);
    }
  };

  const handleExecuteCronNow = async () => {
    if (
      !confirm(
        "Trigger the automated cron batch right now? Real WhatsApp reports and documents will be sent to all active daily recipients."
      )
    ) {
      return;
    }
    setCronExecuting(true);
    try {
      const res = await fetch("/api/cron/daily-dispatch?force=true", {
        method: "POST",
      });
      const data = await res.json();
      if (data.success) {
        showToast(
          `Cron executed: ${data.dispatchedCount} sent, ${data.failedCount} failed.`
        );
        fetchCronSettings();
        fetchRecipients();
      } else {
        showErrorToast(`Cron run error: ${data.error}`);
      }
    } catch (e) {
      console.error(e);
      showErrorToast("Error executing cron run.");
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
      showErrorToast("At least one active dispatch day must stay selected.");
      return;
    }
    setCronSettings({ ...cronSettings, activeDays: nextDays });
  };

  const handleCopyContact = async (id, text) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard API unavailable in non-secure context
    }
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
    <div className="space-y-4 sm:space-y-5 w-full min-w-0 max-w-7xl mx-auto pb-2 font-sans">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200/80 pb-3.5 sm:pb-4">
        <div className="flex items-start justify-between gap-3 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-[#0A2540] text-white flex items-center justify-center shrink-0 shadow-xs">
              <MailCheck className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-[#0A2540] truncate">
                Report Dispatch
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                WhatsApp recipients, EOD dossiers &amp; cron automation
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              fetchRecipients();
              fetchCronSettings();
            }}
            disabled={loading || cronLoading}
            aria-label="Refresh dispatch data"
            className="md:hidden h-9 w-9 rounded-xl bg-white border border-slate-200/90 text-slate-600 hover:bg-slate-50 flex items-center justify-center shrink-0 active:scale-95 transition cursor-pointer"
          >
            <RefreshCw
              className={`w-4 h-4 ${
                loading || cronLoading ? "animate-spin text-[#0052CC]" : ""
              }`}
            />
          </button>
        </div>

        {/* Clean Action Bar */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          {activeTab === "recipients" ? (
            <>
              <Button
                variant="default"
                size="sm"
                onClick={openCreateModal}
                className="flex-1 md:flex-none h-10 px-4 rounded-xl bg-[#0052CC] hover:bg-[#0041A3] text-white font-semibold shadow-xs"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Add Recipient</span>
              </Button>
              <Button
                variant="default"
                size="sm"
                onClick={handleBatchDispatch}
                disabled={batchSending || recipients.length === 0}
                className="flex-1 md:flex-none h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs"
              >
                <Send
                  className={`w-3.5 h-3.5 shrink-0 ${
                    batchSending ? "animate-pulse" : ""
                  }`}
                />
                <span>{batchSending ? "Sending..." : "Send Daily WA"}</span>
              </Button>
            </>
          ) : (
            <Button
              variant="default"
              size="sm"
              onClick={handleExecuteCronNow}
              disabled={cronExecuting}
              className="flex-1 md:flex-none h-10 px-4 rounded-xl bg-[#0052CC] hover:bg-[#0041A3] text-white font-semibold shadow-xs"
            >
              <Zap
                className={`w-4 h-4 shrink-0 ${
                  cronExecuting ? "animate-spin" : ""
                }`}
              />
              <span>{cronExecuting ? "Running Batch..." : "Run Cron Batch Now"}</span>
            </Button>
          )}

          {/* Desktop Export + Refresh */}
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              window.open("/api/reports/export?format=pdf&inline=true", "_blank")
            }
            className="hidden sm:inline-flex h-10 rounded-xl border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-semibold"
          >
            <FileText className="w-3.5 h-3.5 text-rose-600" />
            <span>PDF</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open("/api/reports/export?format=excel", "_blank")}
            className="hidden sm:inline-flex h-10 rounded-xl border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-semibold"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Excel</span>
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => {
              fetchRecipients();
              fetchCronSettings();
            }}
            disabled={loading || cronLoading}
            title="Refresh"
            className="hidden md:inline-flex h-10 w-10 rounded-xl border-slate-200 bg-white shrink-0"
          >
            <RefreshCw
              className={`w-4 h-4 ${
                loading || cronLoading ? "animate-spin text-[#0052CC]" : ""
              }`}
            />
          </Button>
        </div>
      </div>

      {/* NATIVE SEGMENTED CONTROL */}
      <div className="bg-slate-200/75 p-1 rounded-2xl grid grid-cols-2 gap-1 max-w-md">
        <button
          type="button"
          onClick={() => setActiveTab("recipients")}
          className={`h-9 rounded-xl px-3 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            activeTab === "recipients"
              ? "bg-white text-[#0A2540] shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Building2 className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Recipients ({recipients.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("schedule")}
          className={`h-9 rounded-xl px-3 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            activeTab === "schedule"
              ? "bg-white text-[#0A2540] shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Auto-Schedule</span>
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              cronSettings?.isEnabled
                ? "bg-emerald-500 animate-pulse"
                : "bg-amber-400"
            }`}
            title={cronSettings?.isEnabled ? "Cron Active" : "Cron Paused"}
          />
        </button>
      </div>

      {/* TOAST NOTIFICATIONS */}
      {successToast && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span className="font-semibold truncate">{successToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessToast("")}
            className="text-emerald-700 hover:text-emerald-950 font-bold px-2 py-0.5 cursor-pointer shrink-0"
          >
            &times;
          </button>
        </div>
      )}

      {errorToast && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span className="font-semibold">{errorToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorToast("")}
            className="text-rose-700 hover:text-rose-950 font-bold px-2 py-0.5 cursor-pointer shrink-0"
          >
            &times;
          </button>
        </div>
      )}

      {/* TAB 1: RECIPIENTS & DISTRIBUTION */}
      {activeTab === "recipients" && (
        <div className="space-y-4">
          {/* COMPACT UNIFIED GATEWAY & EXPORT STRIP */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center justify-between sm:justify-start gap-2.5 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-7 h-7 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-600 flex items-center justify-center shrink-0">
                  <Radio className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      Meta Cloud API
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Online
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">
                    Auto EOD at{" "}
                    <span className="font-mono font-semibold text-slate-700">
                      {cronSettings?.dispatchTime || "18:00"} IST
                    </span>
                  </p>
                </div>
              </div>

              <Link
                href="/admin/notifications?channel=WHATSAPP"
                className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#0052CC] hover:underline shrink-0"
              >
                <span>Logs</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Quick Export Pills on Mobile (also usable on desktop via top bar) */}
            <div className="flex sm:hidden items-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() =>
                  window.open("/api/reports/export?format=pdf&inline=true", "_blank")
                }
                className="flex-1 h-8 rounded-xl bg-rose-50/80 border border-rose-200/80 text-rose-700 text-[11px] font-bold flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Preview PDF</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  window.open("/api/reports/export?format=excel", "_blank")
                }
                className="flex-1 h-8 rounded-xl bg-emerald-50/80 border border-emerald-200/80 text-emerald-700 text-[11px] font-bold flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export Excel</span>
              </button>
            </div>
          </div>

          {/* SEARCH & FREQUENCY FILTER STRIP */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3 space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, department, or number..."
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0052CC] transition"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              {FREQUENCY_FILTERS.map((f) => {
                const active = frequencyFilter === f.key;
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setFrequencyFilter(f.key)}
                    className={`h-7 px-3 rounded-full text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                      active
                        ? "bg-[#0A2540] text-white shadow-xs"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* RECIPIENTS CARDS GRID */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {loading ? (
              <div className="col-span-full">
                <LoaderBlock text="Loading recipient configuration..." />
              </div>
            ) : filteredRecipients.length === 0 ? (
              <Card className="col-span-full py-10 px-4 text-center rounded-2xl border-slate-200/80 space-y-2">
                <p className="text-slate-500 text-xs font-medium">
                  {recipients.length === 0
                    ? "No recipients configured yet."
                    : "No recipients match the selected filter."}
                </p>
                {recipients.length === 0 ? (
                  <Button
                    size="sm"
                    onClick={openCreateModal}
                    className="rounded-xl bg-[#0052CC] text-white"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add First Recipient</span>
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSearchQuery("");
                      setFrequencyFilter("ALL");
                    }}
                    className="rounded-xl text-xs"
                  >
                    Clear Filters
                  </Button>
                )}
              </Card>
            ) : (
              filteredRecipients.map((r) => {
                const pdfEnabled = r.includePdf !== false;
                const excelEnabled = r.includeExcel !== false;
                return (
                  <Card
                    key={r._id}
                    className="p-4 rounded-2xl border-slate-200/90 shadow-xs hover:border-slate-300 transition flex flex-col justify-between gap-3.5 bg-white"
                  >
                    <div className="space-y-3">
                      {/* Identity Row */}
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-[#0A2540] text-white font-bold text-xs flex items-center justify-center shrink-0">
                            {getInitials(r.name)}
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-bold text-slate-900 text-sm truncate">
                              {r.name}
                            </h3>
                            <span className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                              <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="truncate">
                                {r.departmentName || "All Departments"}
                              </span>
                            </span>
                          </div>
                        </div>
                        <Badge
                          variant="outline"
                          className="font-mono text-[10px] font-bold bg-blue-50 text-[#0052CC] border-blue-200/80 shrink-0"
                        >
                          {formatFrequencyLabel(r.frequency)}
                        </Badge>
                      </div>

                      {/* Contact Box with One-Tap Copy */}
                      <div className="bg-slate-50/90 rounded-xl p-2.5 border border-slate-200/70 space-y-1.5 text-[11px] font-mono">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-slate-700 min-w-0">
                            <Mail className="w-3.5 h-3.5 text-[#0052CC] shrink-0" />
                            <span className="truncate">{r.email}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyContact(`${r._id}-email`, r.email)
                            }
                            aria-label="Copy email"
                            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
                          >
                            {copiedId === `${r._id}-email` ? (
                              <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-slate-700 min-w-0">
                            <Smartphone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span className="tabular-nums truncate">
                              {r.whatsapp}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyContact(`${r._id}-wa`, r.whatsapp)
                            }
                            aria-label="Copy WhatsApp number"
                            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
                          >
                            {copiedId === `${r._id}-wa` ? (
                              <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Interactive Attachment Toggles + Status */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={togglingId === `${r._id}-includePdf`}
                            onClick={() =>
                              handleQuickAttachmentToggle(r, "includePdf")
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono text-[10px] font-bold border transition cursor-pointer active:scale-95 ${
                              pdfEnabled
                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                : "bg-slate-50 text-slate-400 border-slate-200 line-through"
                            }`}
                            title="Tap to toggle PDF attachment"
                          >
                            <FileText className="w-3 h-3 shrink-0" />
                            <span>PDF</span>
                          </button>

                          <button
                            type="button"
                            disabled={togglingId === `${r._id}-includeExcel`}
                            onClick={() =>
                              handleQuickAttachmentToggle(r, "includeExcel")
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono text-[10px] font-bold border transition cursor-pointer active:scale-95 ${
                              excelEnabled
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-slate-50 text-slate-400 border-slate-200 line-through"
                            }`}
                            title="Tap to toggle Excel attachment"
                          >
                            <FileSpreadsheet className="w-3 h-3 shrink-0" />
                            <span>XLSX</span>
                          </button>
                        </div>

                        <span className="text-[10px] text-slate-500 font-mono tabular-nums">
                          {r.lastSentAt
                            ? `Sent ${new Date(r.lastSentAt).toLocaleString(
                                "en-IN",
                                {
                                  day: "2-digit",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                }
                              )}`
                            : "Not sent yet"}
                        </span>
                      </div>
                    </div>

                    {/* Card Footer Actions */}
                    <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleSendTestReport(r)}
                        disabled={testSending === r._id}
                        className="h-9 px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#0052CC] text-xs font-bold inline-flex items-center gap-1.5 transition active:scale-95 cursor-pointer disabled:opacity-60"
                      >
                        <Send
                          className={`w-3.5 h-3.5 shrink-0 ${
                            testSending === r._id ? "animate-pulse" : ""
                          }`}
                        />
                        <span>
                          {testSending === r._id ? "Sending..." : "Send Test"}
                        </span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(r)}
                          title="Edit recipient"
                          className="h-9 px-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 transition active:scale-95 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(r._id, r.name)}
                          aria-label={`Delete ${r.name}`}
                          className="h-9 w-9 rounded-xl bg-rose-50/70 hover:bg-rose-100 border border-rose-200/60 text-rose-600 flex items-center justify-center transition active:scale-95 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </Card>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: AUTOMATED CRON & SCHEDULE ENGINE */}
      {activeTab === "schedule" && (
        <div className="space-y-4">
          {cronLoading || !cronSettings ? (
            <LoaderBlock text="Loading automated cron scheduling engine..." />
          ) : (
            <>
              {/* 2-COLUMN MOBILE / 3-COLUMN DESKTOP KPI TELEMETRY */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-4">
                {/* 1. Engine Status */}
                <Card className="p-3.5 sm:p-4 rounded-2xl border-slate-200/80 shadow-xs space-y-1.5 bg-white">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
                      Engine
                    </span>
                    <span
                      className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                        cronSettings.isEnabled
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      <Power className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="text-base sm:text-xl font-extrabold text-slate-900">
                    {cronSettings.isEnabled ? "Online" : "Paused"}
                  </div>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
                    {cronSettings.isEnabled
                      ? `${cronSettings.dispatchTime} IST daily`
                      : "Halted manually"}
                  </p>
                </Card>

                {/* 2. Next Scheduled Run */}
                <Card className="p-3.5 sm:p-4 rounded-2xl border-slate-200/80 shadow-xs space-y-1.5 bg-white">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
                      Next Run
                    </span>
                    <span className="w-7 h-7 rounded-xl bg-blue-100 text-[#0052CC] flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="text-base sm:text-xl font-extrabold text-[#0052CC] font-mono tabular-nums truncate">
                    {timeRemaining || "Scheduled"}
                  </div>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
                    {cronSettings.nextRunAt
                      ? new Date(cronSettings.nextRunAt).toLocaleString(
                          "en-IN",
                          {
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          }
                        )
                      : "Pending"}
                  </p>
                </Card>

                {/* 3. Last Run Status */}
                <Card className="col-span-2 md:col-span-1 p-3.5 sm:p-4 rounded-2xl border-slate-200/80 shadow-xs space-y-1.5 bg-white">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Last Execution
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getCronStatusBadge(
                          cronSettings.lastRunStatus
                        )}`}
                      >
                        {cronSettings.lastRunStatus || "IDLE"}
                      </span>
                      <span className="w-7 h-7 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                        <Activity className="w-4 h-4" />
                      </span>
                    </div>
                  </div>
                  <div className="text-base sm:text-xl font-extrabold text-slate-900 font-mono tabular-nums">
                    {cronSettings.lastRunSummary
                      ? `${cronSettings.lastRunSummary.successfulCount || 0} Sent • ${
                          cronSettings.lastRunSummary.failedCount || 0
                        } Failed`
                      : "Ready for Run"}
                  </div>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {cronSettings.lastRunAt
                      ? new Date(cronSettings.lastRunAt).toLocaleString(
                          "en-IN",
                          {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          }
                        ) + " IST"
                      : "No executions logged yet"}
                  </p>
                </Card>
              </div>

              {/* CRON CONFIGURATION FORM */}
              <Card className="p-4 sm:p-6 rounded-2xl border-slate-200/80 shadow-xs space-y-5 bg-white">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-blue-50 text-[#0052CC] flex items-center justify-center shrink-0">
                      <Settings className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                          Schedule &amp; Rules
                        </h2>
                        {hasUnsavedCronChanges && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                            Unsaved
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        Daily EOD timing, days &amp; attachments
                      </p>
                    </div>
                  </div>

                  {/* NATIVE iOS/ANDROID TOGGLE SWITCH */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={cronSettings.isEnabled}
                    onClick={() =>
                      setCronSettings({
                        ...cronSettings,
                        isEnabled: !cronSettings.isEnabled,
                      })
                    }
                    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
                      cronSettings.isEnabled ? "bg-emerald-600" : "bg-slate-300"
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition duration-200 ${
                        cronSettings.isEnabled ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* 1. TIMING & FACTORY PRESETS */}
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                        Daily Execution Time (IST)
                      </label>
                      <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                        <Clock className="w-4 h-4 text-[#0052CC] shrink-0" />
                        <input
                          type="time"
                          value={cronSettings.dispatchTime || "18:00"}
                          onChange={(e) =>
                            setCronSettings({
                              ...cronSettings,
                              dispatchTime: e.target.value,
                            })
                          }
                          className="bg-transparent font-mono font-bold text-sm text-slate-900 focus:outline-none"
                        />
                        <span className="text-[11px] text-slate-500 font-medium ml-auto">
                          24h IST
                        </span>
                      </div>
                    </div>

                    {/* Factory Shift Presets */}
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                        Factory Shift Presets
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {PRESET_TIMES.map((preset) => {
                          const isSelected =
                            cronSettings.dispatchTime === preset.time;
                          return (
                            <button
                              key={preset.time}
                              type="button"
                              onClick={() =>
                                setCronSettings({
                                  ...cronSettings,
                                  dispatchTime: preset.time,
                                })
                              }
                              className={`p-2.5 rounded-xl border text-left transition cursor-pointer active:scale-95 ${
                                isSelected
                                  ? "border-[#0052CC] bg-blue-50/70 text-[#0A2540]"
                                  : "border-slate-200 bg-white hover:border-slate-300 text-slate-700"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-bold uppercase tracking-wide text-[#0052CC]">
                                  {preset.tag}
                                </span>
                                {isSelected && (
                                  <Check className="w-3.5 h-3.5 text-[#0052CC]" />
                                )}
                              </div>
                              <div className="font-mono font-extrabold text-xs mt-0.5 tabular-nums">
                                {preset.label}
                              </div>
                              <div className="text-[10px] text-slate-500 truncate mt-0.5">
                                {preset.desc}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* 2. ACTIVE DAYS & ATTACHMENTS */}
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                        Active Plant Operation Days
                      </label>
                      <div className="grid grid-cols-7 gap-1.5 pt-1">
                        {ALL_DAYS.map((d) => {
                          const isActive = cronSettings.activeDays?.includes(
                            d.code
                          );
                          return (
                            <button
                              key={d.code}
                              type="button"
                              onClick={() => toggleCronDay(d.code)}
                              title={d.full}
                              className={`h-10 rounded-xl text-xs font-bold flex flex-col items-center justify-center transition cursor-pointer active:scale-95 ${
                                isActive
                                  ? "bg-[#0052CC] text-white shadow-xs"
                                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200/80"
                              }`}
                            >
                              <span className="sm:hidden">{d.short}</span>
                              <span className="hidden sm:inline">{d.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Automated File Attachments */}
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                        Automated File Attachments
                      </label>
                      <div className="grid grid-cols-2 gap-2.5">
                        <label
                          className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition ${
                            cronSettings.autoAttachPdf
                              ? "bg-rose-50/60 border-rose-200"
                              : "bg-slate-50 border-slate-200"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={cronSettings.autoAttachPdf}
                            onChange={(e) =>
                              setCronSettings({
                                ...cronSettings,
                                autoAttachPdf: e.target.checked,
                              })
                            }
                            className="w-4 h-4 accent-[#0052CC] rounded cursor-pointer"
                          />
                          <div className="min-w-0">
                            <span className="font-bold text-slate-900 text-xs block truncate">
                              PDF Dossier
                            </span>
                            <span className="text-[10px] text-slate-500 block truncate">
                              Audit summary
                            </span>
                          </div>
                        </label>

                        <label
                          className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition ${
                            cronSettings.autoAttachExcel
                              ? "bg-emerald-50/60 border-emerald-200"
                              : "bg-slate-50 border-slate-200"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={cronSettings.autoAttachExcel}
                            onChange={(e) =>
                              setCronSettings({
                                ...cronSettings,
                                autoAttachExcel: e.target.checked,
                              })
                            }
                            className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                          />
                          <div className="min-w-0">
                            <span className="font-bold text-slate-900 text-xs block truncate">
                              Excel (.xlsx)
                            </span>
                            <span className="text-[10px] text-slate-500 block truncate">
                              Full workbook
                            </span>
                          </div>
                        </label>
                      </div>
                    </div>
                  </div>
                </div>

                {/* SAVE / RESET FOOTER */}
                <div className="pt-3.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-[11px] text-slate-500 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                    <span className="truncate">
                      Endpoint:{" "}
                      <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                        /api/cron/daily-dispatch
                      </code>
                    </span>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={fetchCronSettings}
                      disabled={cronSaving}
                      className="flex-1 sm:flex-none h-10 rounded-xl text-xs font-semibold"
                    >
                      Reset
                    </Button>

                    <Button
                      variant="default"
                      size="sm"
                      onClick={handleSaveCronSettings}
                      disabled={cronSaving}
                      className="flex-1 sm:flex-none h-10 px-4 rounded-xl bg-[#0052CC] hover:bg-[#0041A3] text-white font-semibold shadow-xs text-xs"
                    >
                      <Check className="w-4 h-4 shrink-0" />
                      <span>
                        {cronSaving ? "Saving..." : "Save Schedule"}
                      </span>
                    </Button>
                  </div>
                </div>
              </Card>

              {/* CRON EXECUTION HISTORY LOGS */}
              <Card className="p-4 sm:p-6 rounded-2xl border-slate-200/80 shadow-xs space-y-3.5 bg-white">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                      <History className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 text-sm truncate">
                        Execution History
                      </h3>
                      <p className="text-[11px] text-slate-500 truncate">
                        Scheduled &amp; manual batch audit trail
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={fetchCronSettings}
                    className="h-8 px-2.5 rounded-xl text-xs text-slate-600 shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Refresh</span>
                  </Button>
                </div>

                {cronHistory.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 text-xs">
                    No execution logs recorded yet. Tap &quot;Run Cron Batch Now&quot; above to run a test dispatch.
                  </div>
                ) : (
                  <>
                    {/* Mobile Grouped Inset History Cards */}
                    <div className="md:hidden divide-y divide-slate-100 rounded-xl border border-slate-200/70 overflow-hidden">
                      {cronHistory.map((item) => (
                        <div key={item._id} className="p-3 space-y-2 bg-white">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {item.triggerType === "SCHEDULED_CRON" ? (
                                <Clock className="w-3.5 h-3.5 text-[#0052CC] shrink-0" />
                              ) : (
                                <Zap className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              )}
                              <span className="font-bold text-slate-900 text-xs truncate">
                                {item.triggerType === "SCHEDULED_CRON"
                                  ? "Scheduled Cron"
                                  : "Manual Run"}
                              </span>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getCronStatusBadge(
                                item.status
                              )}`}
                            >
                              {item.status}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-600">
                            <span>
                              {new Date(
                                item.dispatchedAt || item.createdAt
                              ).toLocaleString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                            <span className="font-bold text-slate-900">
                              {item.successfulCount}/{item.totalRecipients} sent
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-[10px]">
                            <div className="flex items-center gap-1">
                              <span className="font-mono text-slate-400">
                                Date: {item.targetDate}
                              </span>
                              {item.attachmentsDispatched?.includes("PDF") && (
                                <span className="px-1.5 py-0.5 rounded font-bold bg-rose-50 text-rose-700">
                                  PDF
                                </span>
                              )}
                              {item.attachmentsDispatched?.includes("EXCEL") && (
                                <span className="px-1.5 py-0.5 rounded font-bold bg-emerald-50 text-emerald-700">
                                  XLSX
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-slate-400 tabular-nums">
                              {item.durationMs || 0}ms
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-50/70">
                            <th className="py-2.5 px-3">Execution Time</th>
                            <th className="py-2.5 px-3">Trigger Type</th>
                            <th className="py-2.5 px-3">Report Date</th>
                            <th className="py-2.5 px-3">Status</th>
                            <th className="py-2.5 px-3">Recipients</th>
                            <th className="py-2.5 px-3">Attachments</th>
                            <th className="py-2.5 px-3 text-right">Duration</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-mono text-[11px] tabular-nums">
                          {cronHistory.map((item) => (
                            <tr
                              key={item._id}
                              className="hover:bg-slate-50/60 transition"
                            >
                              <td className="py-2.5 px-3 text-slate-800">
                                {new Date(
                                  item.dispatchedAt || item.createdAt
                                ).toLocaleString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                  second: "2-digit",
                                })}
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="inline-flex items-center gap-1.5 font-sans font-semibold text-slate-700">
                                  {item.triggerType === "SCHEDULED_CRON" ? (
                                    <Clock className="w-3.5 h-3.5 text-[#0052CC]" />
                                  ) : (
                                    <Zap className="w-3.5 h-3.5 text-amber-600" />
                                  )}
                                  {item.triggerType === "SCHEDULED_CRON"
                                    ? "Scheduled Cron"
                                    : "Manual Force"}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-slate-600">
                                {item.targetDate}
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getCronStatusBadge(
                                    item.status
                                  )}`}
                                >
                                  {item.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-slate-800 font-bold">
                                {item.successfulCount} / {item.totalRecipients}
                                {item.failedCount > 0 && (
                                  <span className="text-rose-600 ml-1">
                                    ({item.failedCount} fail)
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-1">
                                  {item.attachmentsDispatched?.includes(
                                    "PDF"
                                  ) && (
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                      PDF
                                    </span>
                                  )}
                                  {item.attachmentsDispatched?.includes(
                                    "EXCEL"
                                  ) && (
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      XLSX
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right text-slate-500">
                                {item.durationMs || 0}ms
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </Card>
            </>
          )}
        </div>
      )}

      {/* CREATE / EDIT RECIPIENT MODAL */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent onClose={() => setModalOpen(false)}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[#0A2540]">
              <span className="w-7 h-7 rounded-xl bg-blue-50 text-[#0052CC] flex items-center justify-center">
                <MailCheck className="w-4 h-4" />
              </span>
              <span>
                {editingItem ? "Edit Recipient" : "Add Report Recipient"}
              </span>
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 text-xs">
            <div className="space-y-1">
              <label className="text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                Recipient Name / Role
              </label>
              <Input
                type="text"
                required
                placeholder="e.g. Ramesh Kulkarni (Canteen In-charge)"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                className="rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <label className="text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                Email Address
              </label>
              <Input
                type="email"
                required
                placeholder="e.g. admin@bajaj.com"
                value={formData.email}
                onChange={(e) =>
                  setFormData({ ...formData, email: e.target.value })
                }
                className="rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <label className="text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                WhatsApp Mobile Number
              </label>
              <Input
                type="text"
                required
                placeholder="e.g. +91 98000 00001"
                value={formData.whatsapp}
                onChange={(e) =>
                  setFormData({ ...formData, whatsapp: e.target.value })
                }
                className="rounded-xl font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                  Frequency
                </label>
                <div className="relative">
                  <select
                    value={formData.frequency}
                    onChange={(e) => handleFrequencyChange(e.target.value)}
                    className="w-full h-10 appearance-none bg-slate-50 border border-slate-200 rounded-xl pl-3 pr-8 text-slate-900 text-xs font-medium focus:outline-none focus:border-[#0052CC] focus:bg-white"
                  >
                    <option value="BOTH">Daily &amp; Monthly</option>
                    <option value="DAILY">Daily Only</option>
                    <option value="MONTHLY">Monthly Only</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                  Department
                </label>
                <Input
                  type="text"
                  value={formData.departmentName}
                  onChange={(e) =>
                    setFormData({ ...formData, departmentName: e.target.value })
                  }
                  placeholder="e.g. All Departments"
                  className="h-10 rounded-xl"
                />
              </div>
            </div>

            {/* WhatsApp File Attachments */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <label className="text-slate-700 font-semibold uppercase tracking-wider text-[10px] block">
                WhatsApp Attachments
              </label>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label
                  className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition ${
                    formData.includePdf
                      ? "bg-white border-rose-200 text-slate-900"
                      : "bg-slate-100/70 border-slate-200 text-slate-500"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={formData.includePdf}
                    onChange={(e) =>
                      setFormData({ ...formData, includePdf: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#0052CC] rounded cursor-pointer"
                  />
                  <FileText className="w-4 h-4 text-rose-500 shrink-0" />
                  <span className="font-semibold">Audit PDF</span>
                </label>
                <label
                  className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition ${
                    formData.includeExcel
                      ? "bg-white border-emerald-200 text-slate-900"
                      : "bg-slate-100/70 border-slate-200 text-slate-500"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={formData.includeExcel}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        includeExcel: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                  />
                  <FileSpreadsheet className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span className="font-semibold">Excel (.xlsx)</span>
                </label>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setModalOpen(false)}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="default"
                loading={formLoading}
                className="rounded-xl bg-[#0052CC] hover:bg-[#0041A3] text-white"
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
