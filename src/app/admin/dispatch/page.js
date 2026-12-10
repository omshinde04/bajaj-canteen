"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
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
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { LoaderBlock } from "@/components/ui/loader";
import { buildDispatchConfirmationPlan } from "@/lib/dispatch-confirmation";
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
  AlertTriangle,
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
  Calendar,
  Paperclip,
  Users,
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
  { time: "15:45", tag: "1st Shift", label: "15:45 IST", desc: "Post First Shift close (15:30)" },
  { time: "17:15", tag: "General", label: "17:15 IST", desc: "Post General Shift close (17:00)" },
  { time: "18:00", tag: "Standard", label: "18:00 IST", desc: "Daily plant EOD summary" },
  { time: "00:45", tag: "2nd Shift", label: "00:45 IST", desc: "Post 2nd Shift close (00:30)" },
];

const FREQUENCY_FILTERS = [
  { key: "ALL", label: "All" },
  { key: "BOTH", label: "Daily & Monthly" },
  { key: "DAILY", label: "Daily" },
  { key: "MONTHLY", label: "Monthly" },
];

const CHANNEL_MODES = [
  { key: "BOTH", label: "Both (WA + Outlook)", channels: ["WHATSAPP", "EMAIL"] },
  { key: "EMAIL", label: "Outlook Only", channels: ["EMAIL"] },
  { key: "WHATSAPP", label: "WhatsApp Only", channels: ["WHATSAPP"] },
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

function getSelectedChannels(modeKey) {
  return CHANNEL_MODES.find((m) => m.key === modeKey)?.channels || ["WHATSAPP", "EMAIL"];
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

  // Manual dispatch selectors (Channel & Period without ambiguity)
  const [channelMode, setChannelMode] = useState("BOTH"); // "BOTH" | "EMAIL" | "WHATSAPP"
  const [dispatchPeriodType, setDispatchPeriodType] = useState("DAILY"); // "DAILY" | "MONTHLY"
  const [selectedMonth, setSelectedMonth] = useState("");

  // Interactive client filters for Recipients tab
  const [searchQuery, setSearchQuery] = useState("");
  const [frequencyFilter, setFrequencyFilter] = useState("ALL");

  // Cron schedule state
  const [departments, setDepartments] = useState([]);
  const [cronSettings, setCronSettings] = useState(null);
  const [savedCronSnapshot, setSavedCronSnapshot] = useState(null);
  const [cronHistory, setCronHistory] = useState([]);
  const [cronLoading, setCronLoading] = useState(false);
  const [cronSaving, setCronSaving] = useState(false);
  const [cronExecuting, setCronExecuting] = useState(false);
  const [monthlyCronExecuting, setMonthlyCronExecuting] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState("");

  // Production confirmation flow before triggering Email / WhatsApp dispatch or deletion
  const [pendingConfirmAction, setPendingConfirmAction] = useState(null);
  const [confirmSubmitting, setConfirmSubmitting] = useState(false);
  const confirmLockRef = useRef(false);

  const confirmationPlan = useMemo(
    () => buildDispatchConfirmationPlan(pendingConfirmAction),
    [pendingConfirmAction]
  );

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    whatsapp: "",
    sendEmail: true,
    sendWhatsapp: true,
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
    setSelectedMonth(new Date().toISOString().slice(0, 7));
    fetchRecipients();
    fetchCronSettings();
    fetch("/api/departments")
      .then((r) => r.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.departments)) {
          setDepartments(data.departments);
        }
      })
      .catch(() => {});
  }, []);

  const departmentSelectOptions = useMemo(() => {
    const coreOptions = [
      { value: "Canteen", label: "Canteen (BAL + Contract Labour OT Mails)" },
      { value: "Transport", label: "Transport (BAL OT Mails)" },
      { value: "Canteen & Transport", label: "Canteen & Transport (All OT Mails)" },
      { value: "All Departments", label: "All Departments (Daily & Monthly Audits)" },
    ];
    const seen = new Set(coreOptions.map((o) => o.value.toLowerCase()));
    const merged = [...coreOptions];

    departments.forEach((d) => {
      const name = String(d?.name || "").trim();
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        merged.push({ value: name, label: name });
      }
    });

    const currentVal = String(formData.departmentName || "").trim();
    if (currentVal && !seen.has(currentVal.toLowerCase())) {
      merged.push({ value: currentVal, label: `${currentVal} (Custom)` });
    }

    return merged;
  }, [departments, formData.departmentName]);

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
      sendEmail: true,
      sendWhatsapp: true,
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
      email: item.email || "",
      whatsapp: item.whatsapp || "",
      sendEmail: item.sendEmail !== false,
      sendWhatsapp: item.sendWhatsapp !== false,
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
    if (!formData.email.trim() && !formData.whatsapp.trim()) {
      showErrorToast("Enter at least an Outlook email or WhatsApp phone number.");
      return;
    }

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
      const json = await res.json();

      if (res.ok && json.success) {
        setModalOpen(false);
        fetchRecipients();
        showToast(editingItem ? "Recipient updated successfully." : "New report recipient added.");
      } else {
        showErrorToast(json.error || "Failed to save recipient. Check all fields.");
      }
    } catch (e) {
      console.error(e);
      showErrorToast("Network error while saving recipient.");
    } finally {
      setFormLoading(false);
    }
  };

  const handleQuickPreferenceToggle = async (recipient, field) => {
    const currentValue = recipient[field] !== false;
    const nextValue = !currentValue;

    if (field === "includePdf" || field === "includeExcel") {
      const otherField = field === "includePdf" ? "includeExcel" : "includePdf";
      if (!nextValue && recipient[otherField] === false) {
        showErrorToast("Keep at least one file format (PDF or Excel) active.");
        return;
      }
    }
    if (field === "sendEmail" || field === "sendWhatsapp") {
      const otherField = field === "sendEmail" ? "sendWhatsapp" : "sendEmail";
      if (!nextValue && recipient[otherField] === false) {
        showErrorToast("Keep at least one channel (Outlook or WhatsApp) active.");
        return;
      }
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
        showErrorToast("Could not update preference.");
      }
    } catch (e) {
      console.error(e);
      showErrorToast("Connection error updating preference.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = (recipient) => {
    setPendingConfirmAction({
      type: "DELETE_RECIPIENT",
      recipient,
    });
  };

  const executeDeleteRecipient = async (recipient) => {
    try {
      const res = await fetch(`/api/report-dispatch?id=${recipient._id}`, { method: "DELETE" });
      if (res.ok) {
        fetchRecipients();
        showToast(`${recipient.name} removed from distribution.`);
      } else {
        showErrorToast("Failed to remove recipient.");
      }
    } catch (e) {
      console.error(e);
      showErrorToast("Error removing recipient.");
    }
  };

  const handleSendTestReport = (recipient) => {
    setPendingConfirmAction({
      type: "SINGLE_SEND",
      recipient,
      channelMode,
      periodType: dispatchPeriodType,
      selectedMonth,
    });
  };

  const executeSendSingleReport = async (recipient, mode, periodType, monthVal) => {
    setTestSending(recipient._id);
    setSuccessToast("");
    setErrorToast("");
    const channels = getSelectedChannels(mode);
    try {
      const res = await fetch("/api/report-dispatch/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientId: recipient._id,
          periodType,
          month: periodType === "MONTHLY" ? monthVal : undefined,
          channels,
        }),
      });
      const data = await res.json();
      if (data.success) {
        fetchRecipients();
        const failures = (data.results || []).filter((r) => r.status === "FAILED");
        if (data.dispatchedCount === 0 && failures.length > 0) {
          showErrorToast(failures[0].error || "Dispatch failed.");
          return;
        }
        const summaryParts = [];
        if (data.emailSent > 0) summaryParts.push(`${data.emailSent} Outlook`);
        if (data.whatsappSent > 0) summaryParts.push(`${data.whatsappSent} WA`);
        const failedNote = failures.length > 0 ? ` (${failures.length} failed)` : "";
        showToast(`Sent to ${recipient.name}: ${summaryParts.join(" + ") || "Done"}${failedNote}.`);
      } else {
        showErrorToast(data.error || "Failed to dispatch report.");
      }
    } catch (e) {
      console.error(e);
      showErrorToast("Error triggering dispatch.");
    } finally {
      setTestSending(null);
    }
  };

  const handleBatchDispatch = () => {
    setPendingConfirmAction({
      type: "BATCH_SEND",
      recipients,
      channelMode,
      periodType: dispatchPeriodType,
      selectedMonth,
    });
  };

  const executeBatchDispatch = async (mode, periodType, monthVal) => {
    const periodLabel = periodType === "MONTHLY" ? `Monthly (${monthVal})` : "Daily";
    setBatchSending(true);
    setSuccessToast("");
    setErrorToast("");
    const channels = getSelectedChannels(mode);
    try {
      const res = await fetch("/api/report-dispatch/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          all: true,
          frequency: periodType,
          periodType,
          month: periodType === "MONTHLY" ? monthVal : undefined,
          channels,
        }),
      });
      const data = await res.json();
      if (data.success) {
        fetchRecipients();
        if (data.failedCount > 0 && data.dispatchedCount === 0) {
          const firstError =
            data.results?.find((r) => r.status === "FAILED")?.error ||
            "All dispatches failed.";
          showErrorToast(`Batch failed: ${firstError}`);
        } else {
          showToast(
            `${periodLabel} batch complete: ${data.emailSent || 0} Outlook email(s), ${data.whatsappSent || 0} WhatsApp sent${data.failedCount > 0 ? `, ${data.failedCount} failed` : ""}.`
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
        showToast("Automated daily & monthly schedules saved.");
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

  const handleExecuteCronNow = () => {
    setPendingConfirmAction({
      type: "CRON_DAILY",
      recipients,
      cronSettings,
      hasUnsavedChanges: hasUnsavedCronChanges,
    });
  };

  const executeDailyCronNow = async () => {
    setCronExecuting(true);
    try {
      const res = await fetch("/api/cron/daily-dispatch?force=true", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        showToast(
          `Daily cron executed: ${data.emailSent || 0} Outlook, ${data.whatsappSent || 0} WhatsApp sent${data.failedCount > 0 ? `, ${data.failedCount} failed` : ""}.`
        );
        fetchCronSettings();
        fetchRecipients();
      } else {
        showErrorToast(`Cron run error: ${data.error}`);
      }
    } catch (e) {
      console.error(e);
      showErrorToast("Error executing daily cron.");
    } finally {
      setCronExecuting(false);
    }
  };

  const handleExecuteMonthlyCronNow = () => {
    setPendingConfirmAction({
      type: "CRON_MONTHLY",
      recipients,
      cronSettings,
      selectedMonth,
      hasUnsavedChanges: hasUnsavedCronChanges,
    });
  };

  const executeMonthlyCronNow = async (monthVal) => {
    setMonthlyCronExecuting(true);
    try {
      const res = await fetch(`/api/cron/monthly-dispatch?force=true&month=${monthVal}`, {
        method: "POST",
      });
      const data = await res.json();
      if (data.success) {
        showToast(
          `Monthly batch (${monthVal}): ${data.emailSent || 0} Outlook, ${data.whatsappSent || 0} WhatsApp sent.`
        );
        fetchCronSettings();
        fetchRecipients();
      } else {
        showErrorToast(`Monthly run error: ${data.error}`);
      }
    } catch (e) {
      console.error(e);
      showErrorToast("Error executing monthly cron.");
    } finally {
      setMonthlyCronExecuting(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!pendingConfirmAction || confirmLockRef.current || confirmSubmitting || confirmationPlan?.canConfirm === false) {
      return;
    }

    confirmLockRef.current = true;
    const action = pendingConfirmAction;
    setConfirmSubmitting(true);
    try {
      if (action.type === "SINGLE_SEND") {
        await executeSendSingleReport(
          action.recipient,
          action.channelMode,
          action.periodType,
          action.selectedMonth
        );
      } else if (action.type === "BATCH_SEND") {
        await executeBatchDispatch(action.channelMode, action.periodType, action.selectedMonth);
      } else if (action.type === "CRON_DAILY") {
        await executeDailyCronNow();
      } else if (action.type === "CRON_MONTHLY") {
        await executeMonthlyCronNow(action.selectedMonth);
      } else if (action.type === "DELETE_RECIPIENT") {
        await executeDeleteRecipient(action.recipient);
      }
    } finally {
      confirmLockRef.current = false;
      setConfirmSubmitting(false);
      setPendingConfirmAction(null);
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
      // Clipboard API unavailable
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
            <span className="w-10 h-10 rounded-2xl bg-navy text-white flex items-center justify-center shrink-0 shadow-xs">
              <MailCheck className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-navy truncate">
                Report Dispatch
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                Outlook email, WhatsApp &amp; daily/monthly crons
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
                loading || cronLoading ? "animate-spin text-brand" : ""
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
                className="flex-1 md:flex-none h-10 px-4 rounded-xl bg-brand hover:bg-primary-hover text-white font-semibold shadow-xs"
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
                <span>
                  {batchSending
                    ? "Sending..."
                    : dispatchPeriodType === "MONTHLY"
                    ? "Send Monthly"
                    : "Send Daily"}
                </span>
              </Button>
            </>
          ) : (
            <Button
              variant="default"
              size="sm"
              onClick={handleExecuteCronNow}
              disabled={cronExecuting}
              className="flex-1 md:flex-none h-10 px-4 rounded-xl bg-brand hover:bg-primary-hover text-white font-semibold shadow-xs"
            >
              <Zap
                className={`w-4 h-4 shrink-0 ${
                  cronExecuting ? "animate-spin" : ""
                }`}
              />
              <span>{cronExecuting ? "Running Daily..." : "Run Daily Cron"}</span>
            </Button>
          )}

          {/* Desktop Export + Refresh */}
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              window.open(
                dispatchPeriodType === "MONTHLY"
                  ? `/api/reports/export?format=pdf&type=monthly&month=${selectedMonth}&inline=true`
                  : "/api/reports/export?format=pdf&inline=true",
                "_blank"
              )
            }
            className="hidden sm:inline-flex h-10 rounded-xl border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-semibold"
          >
            <FileText className="w-3.5 h-3.5 text-rose-600" />
            <span>PDF</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              window.open(
                dispatchPeriodType === "MONTHLY"
                  ? `/api/reports/export?format=excel&type=monthly&month=${selectedMonth}`
                  : "/api/reports/export?format=excel",
                "_blank"
              )
            }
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
                loading || cronLoading ? "animate-spin text-brand" : ""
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
              ? "bg-white text-navy shadow-xs"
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
              ? "bg-white text-navy shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Auto-Schedule</span>
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              cronSettings?.isEnabled ? "bg-emerald-500 animate-pulse" : "bg-amber-400"
            }`}
          />
        </button>
      </div>

      {/* TOASTS */}
      {successToast && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span className="font-semibold">{successToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessToast("")}
            className="text-emerald-700 font-bold px-2 py-0.5 cursor-pointer shrink-0"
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
            className="text-rose-700 font-bold px-2 py-0.5 cursor-pointer shrink-0"
          >
            &times;
          </button>
        </div>
      )}

      {/* TAB 1: RECIPIENTS & DUAL-CHANNEL MANUAL DISPATCH */}
      {activeTab === "recipients" && (
        <div className="space-y-4">
          {/* COMPACT UNIFIED GATEWAY & EXPORT STRIP */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3 sm:px-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center justify-between sm:justify-start gap-2.5 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-600 flex items-center justify-center shrink-0">
                    <Radio className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-slate-900">Dual Gateway</span>
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                        WhatsApp
                      </span>
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-blue-50 text-brand text-[10px] font-bold">
                        Outlook SMTP
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      Daily: {cronSettings?.dispatchTime || "18:00"} IST &bull; Monthly: 1st at{" "}
                      {cronSettings?.monthlyDispatchTime || "09:00"} IST
                    </p>
                  </div>
                </div>

                <Link
                  href="/admin/notifications"
                  className="inline-flex items-center gap-0.5 text-[11px] font-bold text-brand hover:underline shrink-0"
                >
                  <span>Logs</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* Channel + Period Selector for Manual Dispatch */}
              <div className="flex flex-wrap items-center gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                <div className="flex items-center bg-slate-100 p-0.5 rounded-xl">
                  {[
                    { key: "DAILY", label: "Daily" },
                    { key: "MONTHLY", label: "Monthly" },
                  ].map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setDispatchPeriodType(p.key)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        dispatchPeriodType === p.key
                          ? "bg-white text-navy shadow-2xs"
                          : "text-slate-600"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {dispatchPeriodType === "MONTHLY" && (
                  <input
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="h-7 px-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-mono font-bold text-navy"
                  />
                )}

                <div className="flex items-center bg-slate-100 p-0.5 rounded-xl overflow-x-auto no-scrollbar">
                  {CHANNEL_MODES.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setChannelMode(m.key)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                        channelMode === m.key
                          ? "bg-brand text-white shadow-2xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Mobile Export Pills */}
            <div className="flex sm:hidden items-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() =>
                  window.open(
                    dispatchPeriodType === "MONTHLY"
                      ? `/api/reports/export?format=pdf&type=monthly&month=${selectedMonth}&inline=true`
                      : "/api/reports/export?format=pdf&inline=true",
                    "_blank"
                  )
                }
                className="flex-1 h-8 rounded-xl bg-rose-50/80 border border-rose-200/80 text-rose-700 text-[11px] font-bold flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Preview PDF</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  window.open(
                    dispatchPeriodType === "MONTHLY"
                      ? `/api/reports/export?format=excel&type=monthly&month=${selectedMonth}`
                      : "/api/reports/export?format=excel",
                    "_blank"
                  )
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
                placeholder="Search by name, department, Outlook email, or number..."
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-brand transition"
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
                        ? "bg-navy text-white shadow-xs"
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
                    className="rounded-xl bg-brand text-white"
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
                const emailEnabled = r.sendEmail !== false;
                const waEnabled = r.sendWhatsapp !== false;
                return (
                  <Card
                    key={r._id}
                    className="p-4 rounded-2xl border-slate-200/90 shadow-xs hover:border-slate-300 transition flex flex-col justify-between gap-3.5 bg-white"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-navy text-white font-bold text-xs flex items-center justify-center shrink-0">
                            {getInitials(r.name)}
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-bold text-slate-900 text-sm truncate">{r.name}</h3>
                            <span className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                              <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="truncate">{r.departmentName || "All Departments"}</span>
                            </span>
                            {(String(r.departmentName || "").toLowerCase().includes("canteen") ||
                              String(r.departmentName || "").toLowerCase().includes("transport")) && (
                              <div className="flex items-center gap-1 mt-1 flex-wrap">
                                {String(r.departmentName || "").toLowerCase().includes("canteen") && (
                                  <span className="px-1.5 py-0.5 rounded bg-blue-50 text-brand border border-blue-200/70 text-[9px] font-bold">
                                    BAL + Contract OT Mail
                                  </span>
                                )}
                                {String(r.departmentName || "").toLowerCase().includes("transport") && (
                                  <span className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200/70 text-[9px] font-bold">
                                    BAL OT Mail
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                        <Badge
                          variant="outline"
                          className="font-mono text-[10px] font-bold bg-blue-50 text-brand border-blue-200/80 shrink-0"
                        >
                          {formatFrequencyLabel(r.frequency)}
                        </Badge>
                      </div>

                      {/* Contact Box */}
                      <div className="bg-slate-50/90 rounded-xl p-2.5 border border-slate-200/70 space-y-1.5 text-[11px] font-mono">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-slate-700 min-w-0">
                            <Mail className="w-3.5 h-3.5 text-brand shrink-0" />
                            <span className="truncate">{r.email || "No Outlook email"}</span>
                          </div>
                          {r.email && (
                            <button
                              type="button"
                              onClick={() => handleCopyContact(`${r._id}-email`, r.email)}
                              aria-label="Copy email"
                              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
                            >
                              {copiedId === `${r._id}-email` ? (
                                <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-slate-700 min-w-0">
                            <Smartphone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span className="tabular-nums truncate">{r.whatsapp || "No WhatsApp"}</span>
                          </div>
                          {r.whatsapp && (
                            <button
                              type="button"
                              onClick={() => handleCopyContact(`${r._id}-wa`, r.whatsapp)}
                              aria-label="Copy WhatsApp number"
                              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
                            >
                              {copiedId === `${r._id}-wa` ? (
                                <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Interactive Channel & Format Toggles */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            disabled={togglingId === `${r._id}-sendEmail`}
                            onClick={() => handleQuickPreferenceToggle(r, "sendEmail")}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-mono text-[10px] font-bold border transition cursor-pointer ${
                              emailEnabled
                                ? "bg-blue-50 text-brand border-blue-200"
                                : "bg-slate-50 text-slate-400 border-slate-200 line-through"
                            }`}
                            title="Tap to toggle Outlook Email"
                          >
                            <Mail className="w-3 h-3 shrink-0" />
                            <span>Mail</span>
                          </button>

                          <button
                            type="button"
                            disabled={togglingId === `${r._id}-sendWhatsapp`}
                            onClick={() => handleQuickPreferenceToggle(r, "sendWhatsapp")}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-mono text-[10px] font-bold border transition cursor-pointer ${
                              waEnabled
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-slate-50 text-slate-400 border-slate-200 line-through"
                            }`}
                            title="Tap to toggle WhatsApp"
                          >
                            <Smartphone className="w-3 h-3 shrink-0" />
                            <span>WA</span>
                          </button>

                          <button
                            type="button"
                            disabled={togglingId === `${r._id}-includePdf`}
                            onClick={() => handleQuickPreferenceToggle(r, "includePdf")}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-mono text-[10px] font-bold border transition cursor-pointer ${
                              pdfEnabled
                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                : "bg-slate-50 text-slate-400 border-slate-200 line-through"
                            }`}
                          >
                            <FileText className="w-3 h-3 shrink-0" />
                            <span>PDF</span>
                          </button>

                          <button
                            type="button"
                            disabled={togglingId === `${r._id}-includeExcel`}
                            onClick={() => handleQuickPreferenceToggle(r, "includeExcel")}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-mono text-[10px] font-bold border transition cursor-pointer ${
                              excelEnabled
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-slate-50 text-slate-400 border-slate-200 line-through"
                            }`}
                          >
                            <FileSpreadsheet className="w-3 h-3 shrink-0" />
                            <span>XLSX</span>
                          </button>
                        </div>

                        <span className="text-[10px] text-slate-500 font-mono tabular-nums">
                          {r.lastSentAt
                            ? `Sent ${new Date(r.lastSentAt).toLocaleString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}`
                            : "Not sent"}
                        </span>
                      </div>
                    </div>

                    {/* Card Footer Actions */}
                    <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleSendTestReport(r)}
                        disabled={testSending === r._id}
                        className="h-9 px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-brand text-xs font-bold inline-flex items-center gap-1.5 transition active:scale-95 cursor-pointer disabled:opacity-60"
                      >
                        <Send
                          className={`w-3.5 h-3.5 shrink-0 ${
                            testSending === r._id ? "animate-pulse" : ""
                          }`}
                        />
                        <span>
                          {testSending === r._id
                            ? "Sending..."
                            : `Send ${dispatchPeriodType === "MONTHLY" ? "Monthly" : "Now"}`}
                        </span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(r)}
                          className="h-9 px-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 transition active:scale-95 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(r)}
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

      {/* TAB 2: AUTOMATED DAILY & MONTHLY CRON ENGINE */}
      {activeTab === "schedule" && (
        <div className="space-y-4">
          {cronLoading || !cronSettings ? (
            <LoaderBlock text="Loading automated cron scheduling engine..." />
          ) : (
            <>
              {/* 2-COLUMN MOBILE / 3-COLUMN DESKTOP KPI TELEMETRY */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-4">
                <Card className="p-3.5 sm:p-4 rounded-2xl border-slate-200/80 shadow-xs space-y-1.5 bg-white">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
                      Daily Engine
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

                <Card className="p-3.5 sm:p-4 rounded-2xl border-slate-200/80 shadow-xs space-y-1.5 bg-white">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
                      Next Daily Run
                    </span>
                    <span className="w-7 h-7 rounded-xl bg-blue-100 text-brand flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="text-base sm:text-xl font-extrabold text-brand font-mono tabular-nums truncate">
                    {timeRemaining || "Scheduled"}
                  </div>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
                    {cronSettings.nextRunAt
                      ? new Date(cronSettings.nextRunAt).toLocaleString("en-IN", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "Pending"}
                  </p>
                </Card>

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
                      ? new Date(cronSettings.lastRunAt).toLocaleString("en-IN", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        }) + " IST"
                      : "No executions logged yet"}
                  </p>
                </Card>
              </div>

              {/* DAILY + MONTHLY CRON CONFIGURATION FORM */}
              <Card className="p-4 sm:p-6 rounded-2xl border-slate-200/80 shadow-xs space-y-5 bg-white">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-blue-50 text-brand flex items-center justify-center shrink-0">
                      <Settings className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                          Daily Schedule &amp; Channels
                        </h2>
                        {hasUnsavedCronChanges && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                            Unsaved
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        Daily EOD timing, Outlook &amp; WhatsApp automation
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={cronSettings.isEnabled}
                    onClick={() =>
                      setCronSettings({ ...cronSettings, isEnabled: !cronSettings.isEnabled })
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
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                        Daily Execution Time (IST)
                      </label>
                      <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                        <Clock className="w-4 h-4 text-brand shrink-0" />
                        <input
                          type="time"
                          value={cronSettings.dispatchTime || "18:00"}
                          onChange={(e) =>
                            setCronSettings({ ...cronSettings, dispatchTime: e.target.value })
                          }
                          className="bg-transparent font-mono font-bold text-sm text-slate-900 focus:outline-none"
                        />
                        <span className="text-[11px] text-slate-500 font-medium ml-auto">24h IST</span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                        Factory Shift Presets
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {PRESET_TIMES.map((preset) => {
                          const isSelected = cronSettings.dispatchTime === preset.time;
                          return (
                            <button
                              key={preset.time}
                              type="button"
                              onClick={() =>
                                setCronSettings({ ...cronSettings, dispatchTime: preset.time })
                              }
                              className={`p-2.5 rounded-xl border text-left transition cursor-pointer active:scale-95 ${
                                isSelected
                                  ? "border-brand bg-blue-50/70 text-navy"
                                  : "border-slate-200 bg-white hover:border-slate-300 text-slate-700"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-bold uppercase tracking-wide text-brand">
                                  {preset.tag}
                                </span>
                                {isSelected && <Check className="w-3.5 h-3.5 text-brand" />}
                              </div>
                              <div className="font-mono font-extrabold text-xs mt-0.5 tabular-nums">
                                {preset.label}
                              </div>
                              <div className="text-[10px] text-slate-500 truncate mt-0.5">{preset.desc}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                        Active Plant Operation Days
                      </label>
                      <div className="grid grid-cols-7 gap-1.5 pt-1">
                        {ALL_DAYS.map((d) => {
                          const isActive = cronSettings.activeDays?.includes(d.code);
                          return (
                            <button
                              key={d.code}
                              type="button"
                              onClick={() => toggleCronDay(d.code)}
                              title={d.full}
                              className={`h-10 rounded-xl text-xs font-bold flex flex-col items-center justify-center transition cursor-pointer active:scale-95 ${
                                isActive
                                  ? "bg-brand text-white shadow-xs"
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

                    {/* Automated Channels & Attachments */}
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                        Cron Channels &amp; Attachments
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <label
                          className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition ${
                            cronSettings.enableEmailCron !== false
                              ? "bg-blue-50/60 border-blue-200"
                              : "bg-slate-50 border-slate-200"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={cronSettings.enableEmailCron !== false}
                            onChange={(e) =>
                              setCronSettings({ ...cronSettings, enableEmailCron: e.target.checked })
                            }
                            className="w-4 h-4 accent-brand rounded cursor-pointer"
                          />
                          <span className="font-bold text-slate-900 text-xs truncate">Outlook Email</span>
                        </label>

                        <label
                          className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition ${
                            cronSettings.enableWhatsappCron !== false
                              ? "bg-emerald-50/60 border-emerald-200"
                              : "bg-slate-50 border-slate-200"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={cronSettings.enableWhatsappCron !== false}
                            onChange={(e) =>
                              setCronSettings({
                                ...cronSettings,
                                enableWhatsappCron: e.target.checked,
                              })
                            }
                            className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                          />
                          <span className="font-bold text-slate-900 text-xs truncate">WhatsApp</span>
                        </label>

                        <label
                          className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition ${
                            cronSettings.autoAttachPdf
                              ? "bg-rose-50/60 border-rose-200"
                              : "bg-slate-50 border-slate-200"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={cronSettings.autoAttachPdf}
                            onChange={(e) =>
                              setCronSettings({ ...cronSettings, autoAttachPdf: e.target.checked })
                            }
                            className="w-4 h-4 accent-brand rounded cursor-pointer"
                          />
                          <span className="font-bold text-slate-900 text-xs truncate">Attach PDF</span>
                        </label>

                        <label
                          className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition ${
                            cronSettings.autoAttachExcel
                              ? "bg-emerald-50/60 border-emerald-200"
                              : "bg-slate-50 border-slate-200"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={cronSettings.autoAttachExcel}
                            onChange={(e) =>
                              setCronSettings({ ...cronSettings, autoAttachExcel: e.target.checked })
                            }
                            className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                          />
                          <span className="font-bold text-slate-900 text-xs truncate">Attach Excel</span>
                        </label>
                      </div>
                    </div>
                  </div>
                </div>

                {/* MONTHLY SCHEDULE SUB-PANEL */}
                <div className="rounded-2xl border border-blue-200/80 bg-blue-50/30 p-3.5 sm:p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-7 h-7 rounded-xl bg-blue-100 text-brand flex items-center justify-center shrink-0">
                        <Calendar className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-bold text-navy truncate">
                          Monthly Consolidated Cron
                        </h3>
                        <p className="text-[11px] text-slate-500 truncate">
                          Sends previous month&apos;s full Outlook &amp; WA audit automatically
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={cronSettings.monthlyEnabled !== false}
                      onClick={() =>
                        setCronSettings({
                          ...cronSettings,
                          monthlyEnabled: cronSettings.monthlyEnabled === false,
                        })
                      }
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                        cronSettings.monthlyEnabled !== false ? "bg-brand" : "bg-slate-300"
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition ${
                          cronSettings.monthlyEnabled !== false ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                    <div>
                      <label className="text-[10px] font-bold uppercase text-slate-600 block mb-1">
                        Day of Month (1–28)
                      </label>
                      <Input
                        type="number"
                        min={1}
                        max={28}
                        value={cronSettings.monthlyDayOfMonth || 1}
                        onChange={(e) =>
                          setCronSettings({
                            ...cronSettings,
                            monthlyDayOfMonth: Number(e.target.value) || 1,
                          })
                        }
                        className="h-9 rounded-xl bg-white font-mono text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold uppercase text-slate-600 block mb-1">
                        Time (IST)
                      </label>
                      <Input
                        type="time"
                        value={cronSettings.monthlyDispatchTime || "09:00"}
                        onChange={(e) =>
                          setCronSettings({ ...cronSettings, monthlyDispatchTime: e.target.value })
                        }
                        className="h-9 rounded-xl bg-white font-mono text-xs font-bold"
                      />
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={monthlyCronExecuting}
                      onClick={handleExecuteMonthlyCronNow}
                      className="h-9 rounded-xl border-blue-200 bg-white text-brand hover:bg-blue-50 font-bold text-xs"
                    >
                      <Zap className={`w-3.5 h-3.5 ${monthlyCronExecuting ? "animate-spin" : ""}`} />
                      <span>{monthlyCronExecuting ? "Sending..." : `Run Monthly (${selectedMonth})`}</span>
                    </Button>
                  </div>
                </div>

                {/* SAVE / RESET FOOTER */}
                <div className="pt-3.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-[11px] text-slate-500 flex items-center gap-2 flex-wrap">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                    <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                      /api/cron/daily-dispatch
                    </code>
                    <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                      /api/cron/monthly-dispatch
                    </code>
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
                      className="flex-1 sm:flex-none h-10 px-4 rounded-xl bg-brand hover:bg-primary-hover text-white font-semibold shadow-xs text-xs"
                    >
                      <Check className="w-4 h-4 shrink-0" />
                      <span>{cronSaving ? "Saving..." : "Save Schedule"}</span>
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
                      <h3 className="font-bold text-slate-900 text-sm truncate">Execution History</h3>
                      <p className="text-[11px] text-slate-500 truncate">
                        Daily &amp; monthly Outlook/WhatsApp audit trail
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
                    No execution logs recorded yet. Tap &quot;Run Daily Cron&quot; above to run a test batch.
                  </div>
                ) : (
                  <>
                    <div className="md:hidden divide-y divide-slate-100 rounded-xl border border-slate-200/70 overflow-hidden">
                      {cronHistory.map((item) => (
                        <div key={item._id} className="p-3 space-y-2 bg-white">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {item.triggerType === "SCHEDULED_CRON" ? (
                                <Clock className="w-3.5 h-3.5 text-brand shrink-0" />
                              ) : (
                                <Zap className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              )}
                              <span className="font-bold text-slate-900 text-xs truncate">
                                {item.reportType === "MONTHLY" ? "Monthly" : "Daily"} •{" "}
                                {item.triggerType === "SCHEDULED_CRON" ? "Auto Cron" : "Manual"}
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
                              {new Date(item.dispatchedAt || item.createdAt).toLocaleString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                            <span className="font-bold text-slate-900">
                              {item.successfulCount} sent
                              {item.failedCount > 0 ? ` (${item.failedCount} fail)` : ""}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-[10px]">
                            <div className="flex items-center gap-1 flex-wrap">
                              <span className="font-mono text-slate-400">{item.targetDate}</span>
                              {item.channels?.includes("EMAIL") && (
                                <span className="px-1.5 py-0.5 rounded font-bold bg-blue-50 text-brand">
                                  OUTLOOK
                                </span>
                              )}
                              {item.channels?.includes("WHATSAPP") && (
                                <span className="px-1.5 py-0.5 rounded font-bold bg-emerald-50 text-emerald-700">
                                  WA
                                </span>
                              )}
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

                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-50/70">
                            <th className="py-2.5 px-3">Execution Time</th>
                            <th className="py-2.5 px-3">Type / Trigger</th>
                            <th className="py-2.5 px-3">Period</th>
                            <th className="py-2.5 px-3">Channels</th>
                            <th className="py-2.5 px-3">Status</th>
                            <th className="py-2.5 px-3">Delivered</th>
                            <th className="py-2.5 px-3 text-right">Duration</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-mono text-[11px] tabular-nums">
                          {cronHistory.map((item) => (
                            <tr key={item._id} className="hover:bg-slate-50/60 transition">
                              <td className="py-2.5 px-3 text-slate-800">
                                {new Date(item.dispatchedAt || item.createdAt).toLocaleString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="inline-flex items-center gap-1.5 font-sans font-semibold text-slate-700">
                                  {item.triggerType === "SCHEDULED_CRON" ? (
                                    <Clock className="w-3.5 h-3.5 text-brand" />
                                  ) : (
                                    <Zap className="w-3.5 h-3.5 text-amber-600" />
                                  )}
                                  {item.reportType === "MONTHLY" ? "Monthly" : "Daily"} (
                                  {item.triggerType === "SCHEDULED_CRON" ? "Auto" : "Manual"})
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-slate-600">{item.targetDate}</td>
                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-1">
                                  {item.channels?.includes("EMAIL") && (
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-50 text-brand">
                                      OUTLOOK
                                    </span>
                                  )}
                                  {item.channels?.includes("WHATSAPP") && (
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-50 text-emerald-700">
                                      WA
                                    </span>
                                  )}
                                </div>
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
                                {item.successfulCount} sent
                                {item.failedCount > 0 && (
                                  <span className="text-rose-600 ml-1">({item.failedCount} fail)</span>
                                )}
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
            <DialogTitle className="flex items-center gap-2 text-navy">
              <span className="w-7 h-7 rounded-xl bg-blue-50 text-brand flex items-center justify-center">
                <MailCheck className="w-4 h-4" />
              </span>
              <span>{editingItem ? "Edit Recipient" : "Add Report Recipient"}</span>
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
                placeholder="e.g. Ramesh Kulkarni (Plant Admin)"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <label className="text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                Outlook / Corporate Email Address
              </label>
              <Input
                type="email"
                placeholder="e.g. admin@bajajauto.co.in or @outlook.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <label className="text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                WhatsApp Mobile Number (Optional if Outlook-only)
              </label>
              <Input
                type="text"
                placeholder="e.g. +91 98000 00001"
                value={formData.whatsapp}
                onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })}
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
                    className="w-full h-10 appearance-none bg-slate-50 border border-slate-200 rounded-xl pl-3 pr-8 text-slate-900 text-xs font-medium focus:outline-none focus:border-brand focus:bg-white"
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
                <div className="relative">
                  <select
                    value={formData.departmentName}
                    onChange={(e) => setFormData({ ...formData, departmentName: e.target.value })}
                    className="w-full h-10 appearance-none bg-slate-50 border border-slate-200 rounded-xl pl-3 pr-8 text-slate-900 text-xs font-medium focus:outline-none focus:border-brand focus:bg-white cursor-pointer"
                  >
                    {departmentSelectOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            </div>

            {(String(formData.departmentName || "").toLowerCase().includes("canteen") ||
              String(formData.departmentName || "").toLowerCase().includes("transport")) && (
              <div className="rounded-xl bg-blue-50/70 border border-blue-200/70 px-3 py-2 text-[11px] text-slate-700 flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-brand shrink-0" />
                <span>
                  {String(formData.departmentName || "").toLowerCase().includes("canteen")
                    ? "Auto-receives both BAL OT and Contract Labour OT emails on every OT submission."
                    : "Auto-receives BAL OT emails on every OT submission."}
                </span>
              </div>
            )}

            {/* Channels & File Attachments */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
              <label className="text-slate-700 font-semibold uppercase tracking-wider text-[10px] block">
                Active Delivery Channels &amp; Attachments
              </label>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label
                  className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition ${
                    formData.sendEmail
                      ? "bg-white border-blue-200 text-slate-900"
                      : "bg-slate-100/70 border-slate-200 text-slate-500"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={formData.sendEmail}
                    onChange={(e) => setFormData({ ...formData, sendEmail: e.target.checked })}
                    className="w-4 h-4 accent-brand rounded cursor-pointer"
                  />
                  <Mail className="w-4 h-4 text-brand shrink-0" />
                  <span className="font-semibold">Outlook Email</span>
                </label>

                <label
                  className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition ${
                    formData.sendWhatsapp
                      ? "bg-white border-emerald-200 text-slate-900"
                      : "bg-slate-100/70 border-slate-200 text-slate-500"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={formData.sendWhatsapp}
                    onChange={(e) => setFormData({ ...formData, sendWhatsapp: e.target.checked })}
                    className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                  />
                  <Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-semibold">WhatsApp</span>
                </label>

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
                    onChange={(e) => setFormData({ ...formData, includePdf: e.target.checked })}
                    className="w-4 h-4 accent-brand rounded cursor-pointer"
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
                    onChange={(e) => setFormData({ ...formData, includeExcel: e.target.checked })}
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
                className="rounded-xl bg-brand hover:bg-primary-hover text-white"
              >
                {formLoading ? "Saving..." : "Save Recipient"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DISPATCH & ACTION CONFIRMATION MODAL */}
      <Dialog
        open={Boolean(confirmationPlan)}
        onOpenChange={(open) => {
          if (!open && !confirmSubmitting) {
            setPendingConfirmAction(null);
          }
        }}
      >
        {confirmationPlan && (
          <DialogContent
            onClose={
              confirmSubmitting
                ? undefined
                : () => setPendingConfirmAction(null)
            }
          >
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2.5 text-navy">
                <span
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    confirmationPlan.variant === "destructive"
                      ? "bg-rose-50 text-rose-600"
                      : confirmationPlan.variant === "success"
                      ? "bg-emerald-50 text-emerald-600"
                      : "bg-blue-50 text-brand"
                  }`}
                >
                  {confirmationPlan.variant === "destructive" ? (
                    <AlertTriangle className="w-4 h-4" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </span>
                <span>{confirmationPlan.title}</span>
              </DialogTitle>
              <DialogDescription className="text-slate-700 font-medium text-xs sm:text-[13px] pt-1 leading-relaxed">
                {confirmationPlan.question}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 text-xs">
              <p className="text-slate-500 leading-relaxed">{confirmationPlan.subtitle}</p>

              {/* Delivery Summary Card */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5 space-y-2.5">
                {confirmationPlan.recipientSummary && (
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1.5 shrink-0">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      Target
                    </span>
                    <span className="font-bold text-slate-900 text-right break-words">
                      {confirmationPlan.recipientSummary}
                    </span>
                  </div>
                )}

                {confirmationPlan.periodLabel && (
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1.5 shrink-0">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      Report
                    </span>
                    <span className="font-semibold text-navy text-right">
                      {confirmationPlan.periodLabel}
                    </span>
                  </div>
                )}

                {confirmationPlan.deliveries.length > 0 && (
                  <div className="pt-2 border-t border-slate-200/70 space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                      Active Delivery Channels
                    </span>
                    <div className="space-y-1.5">
                      {confirmationPlan.deliveries.map((d) => (
                        <div
                          key={d.channel}
                          className="flex items-center justify-between gap-2 bg-white border border-slate-200/80 rounded-xl px-2.5 py-1.5"
                        >
                          <span
                            className={`inline-flex items-center gap-1.5 font-bold text-[11px] ${
                              d.channel === "WHATSAPP" ? "text-emerald-700" : "text-brand"
                            }`}
                          >
                            {d.channel === "WHATSAPP" ? (
                              <Smartphone className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <Mail className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>{d.label}</span>
                          </span>
                          <span className="font-mono text-[11px] text-slate-700 truncate">
                            {d.target}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {confirmationPlan.attachments.length > 0 && (
                  <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5 text-slate-400" />
                      Attachments
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {confirmationPlan.attachments.map((att) => (
                        <span
                          key={att}
                          className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-700"
                        >
                          {att}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Actionable Warnings */}
              {confirmationPlan.warnings.length > 0 && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-3 space-y-1">
                  {confirmationPlan.warnings.map((warn, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-amber-900 text-[11px]">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <span className="font-medium leading-snug">{warn}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={confirmSubmitting}
                onClick={() => setPendingConfirmAction(null)}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant={
                  confirmationPlan.variant === "destructive"
                    ? "destructive"
                    : confirmationPlan.variant === "success"
                    ? "success"
                    : "default"
                }
                loading={confirmSubmitting}
                disabled={!confirmationPlan.canConfirm || confirmSubmitting}
                onClick={handleConfirmAction}
                className="rounded-xl"
              >
                {confirmSubmitting
                  ? confirmationPlan.loadingLabel
                  : confirmationPlan.confirmLabel}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
