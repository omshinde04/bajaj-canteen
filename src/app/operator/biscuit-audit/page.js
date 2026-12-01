"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/loader";
import {
  CheckCircle2,
  Calendar,
  Package,
  Save,
  RefreshCw,
  Clock,
  FileSpreadsheet,
  Plus,
  Trash2,
  Truck,
  Check,
  ShieldCheck,
  AlertTriangle,
  AlertCircle,
  X,
  ChevronDown,
  Radio,
} from "lucide-react";

const PRODUCTS = [
  { id: "parle-g", name: "Parle-G", code: "P-01" },
  { id: "good-day", name: "Good Day", code: "GD-02" },
  { id: "marie-gold", name: "Marie Gold", code: "MG-03" },
  { id: "monaco", name: "Monaco", code: "MC-04" },
  { id: "krackjack", name: "Krackjack", code: "KJ-05" },
];

const QUICK_DELIVERY_BATCHES = [500, 1000, 2000, 4000, 5000, 9000];

export default function BiscuitAuditPage() {
  const [selectedProduct, setSelectedProduct] = useState("parle-g");
  const [selectedDate, setSelectedDate] = useState("");
  const [todayStr, setTodayStr] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [user, setUser] = useState(null);
  const [currentAuditEntry, setCurrentAuditEntry] = useState(null);
  const [rulesOpen, setRulesOpen] = useState(false);

  // Form states for selected day/product
  const [openingStock, setOpeningStock] = useState(0);
  const [newAddedStock, setNewAddedStock] = useState(0);
  const [deliveries, setDeliveries] = useState([]);
  const [shift1Consumption, setShift1Consumption] = useState(0);
  const [shift2Consumption, setShift2Consumption] = useState(0);
  const [notes, setNotes] = useState("");

  // Delivery Modal state
  const [deliveryModalOpen, setDeliveryModalOpen] = useState(false);
  const [batchQuantity, setBatchQuantity] = useState("");
  const [batchNote, setBatchNote] = useState("");

  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];
    setTodayStr(today);
    setSelectedDate(today);
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.user) setUser(d.user);
      })
      .catch(() => {});
  }, []);

  const fetchAuditData = async (isBackground = false) => {
    if (!selectedDate) return;
    if (!isBackground) setLoading(true);
    try {
      const res = await fetch(
        `/api/stock-audit?date=${selectedDate}&productId=${selectedProduct}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (json.success) {
        setData(json);

        const curEntry = (json.currentDayAudit || []).find(
          (e) => e.productId === selectedProduct
        );
        setCurrentAuditEntry(curEntry || null);

        if (!isBackground) {
          if (curEntry) {
            setOpeningStock(curEntry.openingStock !== undefined ? curEntry.openingStock : 0);
            setNewAddedStock(curEntry.newAddedStock || 0);
            setDeliveries(curEntry.deliveries || []);
            setShift1Consumption(curEntry.shift1Consumption || 0);
            setShift2Consumption(curEntry.shift2Consumption || 0);
            setNotes(curEntry.notes || "");
          } else {
            setOpeningStock(0);
            setNewAddedStock(0);
            setDeliveries([]);
            setShift1Consumption(0);
            setShift2Consumption(0);
            setNotes("");
          }
        }
      }
    } catch (err) {
      console.error("Failed to load biscuit audit:", err);
    } finally {
      if (!isBackground) setLoading(false);
    }
  };

  useEffect(() => {
    fetchAuditData(false);
    const interval = setInterval(() => {
      fetchAuditData(true);
    }, 20000);
    return () => clearInterval(interval);
  }, [selectedDate, selectedProduct]);

  const auditMap = useMemo(() => {
    const map = {};
    (data?.currentDayAudit || []).forEach((item) => {
      map[item.productId] = item;
    });
    return map;
  }, [data]);

  const parsedOpening = Number(openingStock) || 0;
  const parsedAdded = Number(newAddedStock) || 0;
  const parsedShift1 = Number(shift1Consumption) || 0;
  const parsedShift2 = Number(shift2Consumption) || 0;

  const totalAvailable = parsedOpening + parsedAdded;
  const totalConsumption = parsedShift1 + parsedShift2;
  const closingStock = totalAvailable - totalConsumption;

  const currentProductObj = PRODUCTS.find((p) => p.id === selectedProduct);

  const handleAddBatch = (e) => {
    e?.preventDefault();
    const qty = Number(batchQuantity);
    if (!qty || qty <= 0) return;

    const now = new Date();
    const timeStr = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

    const newBatch = {
      quantity: qty,
      time: timeStr,
      note: batchNote.trim() || `Delivery #${deliveries.length + 1}`,
    };

    const updated = [...deliveries, newBatch];
    setDeliveries(updated);
    setNewAddedStock(updated.reduce((acc, d) => acc + (Number(d.quantity) || 0), 0));

    setBatchQuantity("");
    setBatchNote("");
    setDeliveryModalOpen(false);
  };

  const handleRemoveBatch = (index) => {
    const updated = deliveries.filter((_, idx) => idx !== index);
    setDeliveries(updated);
    setNewAddedStock(updated.reduce((acc, d) => acc + (Number(d.quantity) || 0), 0));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    try {
      const operatorName = user?.name
        ? `${user.name} (${user.role?.name || "Operator"})`
        : user?.role?.code === "OPERATOR_1"
        ? "Operator 1"
        : "Operator 2";

      const res = await fetch("/api/stock-audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: selectedDate,
          productId: selectedProduct,
          openingStock: parsedOpening,
          newAddedStock: parsedAdded,
          deliveries,
          shift1Consumption: parsedShift1,
          shift2Consumption: parsedShift2,
          notes,
          loggedBy: operatorName,
        }),
      });

      const json = await res.json();
      if (json.success) {
        const savedClosing =
          json.entry?.closingStock ?? json.audit?.closingStock ?? closingStock;
        setMessage({
          type: "success",
          text: `${currentProductObj?.name || "Product"} saved. Closing balance: ${savedClosing} pkts.`,
        });
        fetchAuditData(false);
      } else {
        setMessage({ type: "error", text: json.error || "Failed to save audit record." });
      }
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  };

  if (user && ["OPERATOR_3", "OT_SUPERVISOR"].includes(user.role?.code)) {
    return (
      <div className="max-w-xl mx-auto my-10 p-6 bg-white border border-slate-200 rounded-2xl shadow-xs text-center space-y-4 font-sans">
        <div className="w-12 h-12 bg-amber-50 text-amber-700 rounded-2xl flex items-center justify-center mx-auto">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-[#0A2540]">Biscuit Audit Restricted</h2>
        <p className="text-xs text-slate-600">
          Biscuit inventory audit is managed jointly by <b>Operator 1 and Operator 2</b>. You are currently signed in
          as{" "}
          <b>
            {user.name} ({user.role?.name})
          </b>
          .
        </p>
        <Link href={user.role?.code === "OPERATOR_3" ? "/operator/tea-delivery" : "/operator/overtime"}>
          <Button className="mt-2 rounded-xl bg-[#0052CC] hover:bg-[#0041A3] text-white text-xs">
            Go to Your Assigned Workspace
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5 max-w-7xl mx-auto pb-2 font-sans">
      {/* HEADER & DATE PICKER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200/80 pb-3.5">
        <div className="flex items-start justify-between gap-3 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-[#0A2540] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Package className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-[#0A2540] truncate">
                Biscuit Pantry Audit
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                Opening roll-over, deliveries &amp; shift issues
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fetchAuditData(false)}
            disabled={loading}
            aria-label="Sync pantry stock"
            className="md:hidden h-9 w-9 rounded-xl bg-white border border-slate-200/90 text-slate-600 hover:bg-slate-50 flex items-center justify-center shrink-0 active:scale-95 transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#0052CC]" : ""}`} />
          </button>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="flex-1 md:flex-none flex items-center gap-2 bg-white border border-slate-200/90 rounded-xl px-3 h-10 shadow-2xs">
            <Calendar className="w-4 h-4 text-[#0052CC] shrink-0" />
            <input
              type="date"
              value={selectedDate}
              max={todayStr || undefined}
              onChange={(e) => {
                const val = e.target.value;
                if (todayStr && val > todayStr) return;
                setSelectedDate(val);
              }}
              className="flex-1 bg-transparent text-xs sm:text-sm font-mono font-semibold text-slate-900 focus:outline-none tabular-nums"
            />
            {todayStr && selectedDate !== todayStr && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                className="text-[10px] font-bold text-[#0052CC] bg-blue-50 px-2 py-0.5 rounded-md cursor-pointer shrink-0"
              >
                Today
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => fetchAuditData(false)}
            disabled={loading}
            title="Sync Audit Data"
            className="hidden md:flex h-10 px-3.5 rounded-xl bg-white border border-slate-200/90 text-slate-700 hover:bg-slate-50 items-center gap-1.5 text-xs font-semibold shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#0052CC]" : ""}`} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* COMPACT LIVE PANTRY SYNC BAR */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center justify-between sm:justify-start gap-2.5 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-600 flex items-center justify-center shrink-0">
              <Radio className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-900 truncate">Shared Pantry Sync</span>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Op 1 &harr; Op 2
                </span>
              </div>
              <p className="text-[11px] text-slate-500 truncate">
                Signed in: <b className="text-slate-700">{user?.name || "Operator"}</b>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setRulesOpen((v) => !v)}
            className="sm:hidden inline-flex items-center gap-1 text-[11px] font-bold text-[#0052CC] bg-blue-50 px-2.5 py-1 rounded-lg shrink-0 cursor-pointer"
          >
            <span>Rules</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${rulesOpen ? "rotate-180" : ""}`} />
          </button>
        </div>

        {data?.recentActivity && data.recentActivity.length > 0 && (
          <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200/70 px-2.5 py-1 rounded-xl truncate max-w-full sm:max-w-sm">
            <span className="font-bold text-[#0A2540]">{data.recentActivity[0].sender}: </span>
            <span>{data.recentActivity[0].message}</span>
          </div>
        )}
      </div>

      {/* MOBILE COLLAPSIBLE RULES DRAWER */}
      {rulesOpen && (
        <div className="sm:hidden bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 space-y-2 text-xs text-slate-600">
          <p className="font-bold text-[#0A2540]">Floor Inventory Roll-Over Rule</p>
          <p className="text-[11px] leading-relaxed">
            Closing Balance = Opening Stock + Fresh Deliveries &minus; (Shift 1 + Shift 2 Issued). Remaining packets
            carry forward automatically as tomorrow&apos;s opening count.
          </p>
        </div>
      )}

      {/* PRODUCT SWITCHER PILLS WITH CLOSING COUNT */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {PRODUCTS.map((prod) => {
          const isSelected = selectedProduct === prod.id;
          const entry = auditMap[prod.id];
          const qty = entry?.closingStock;
          return (
            <button
              key={prod.id}
              type="button"
              onClick={() => {
                setSelectedProduct(prod.id);
                setMessage(null);
              }}
              className={`h-9 px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer active:scale-95 ${
                isSelected
                  ? "bg-[#0A2540] text-white shadow-xs"
                  : "bg-white border border-slate-200/90 text-slate-700 hover:bg-slate-50"
              }`}
            >
              <span>{prod.name}</span>
              <span
                className={`text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded-full ${
                  isSelected
                    ? "bg-white/15 text-white"
                    : qty !== undefined
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {qty !== undefined ? qty : prod.code}
              </span>
            </button>
          );
        })}
      </div>

      {/* FEEDBACK BANNER */}
      {message && (
        <div
          className={`p-3 rounded-2xl border flex items-center justify-between gap-2 text-xs shadow-xs ${
            message.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {message.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span className="font-semibold">{message.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setMessage(null)}
            className="font-bold px-1.5 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* MAIN GRID: ENTRY FORM + DESKTOP SIDEBAR */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
        <Card className="lg:col-span-2 bg-white border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
          <CardHeader className="border-b border-slate-100 pb-3.5 px-4 sm:px-6 pt-4 sm:pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <CardTitle className="text-base sm:text-lg font-extrabold text-[#0A2540] flex items-center gap-2">
                  <span>{currentProductObj?.name}</span>
                  <span className="text-[11px] font-mono font-bold text-[#0052CC] bg-blue-50 px-2 py-0.5 rounded-md">
                    {currentProductObj?.code}
                  </span>
                </CardTitle>
                <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                  {currentAuditEntry?.loggedBy
                    ? `Last updated by ${currentAuditEntry.loggedBy}`
                    : "Enter opening stock, deliveries & shift consumption"}
                </p>
              </div>
              <span className="text-[11px] font-mono font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-xl tabular-nums shrink-0">
                {selectedDate}
              </span>
            </div>
          </CardHeader>

          <CardContent className="p-4 sm:p-6 space-y-4 sm:space-y-5">
            {/* LIVE 3-PILL BALANCE EQUATION STRIP */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3 bg-[#0A2540] text-white rounded-2xl p-3 sm:p-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                  Available
                </p>
                <p className="text-lg sm:text-2xl font-extrabold font-mono tabular-nums text-white mt-0.5">
                  {totalAvailable}
                </p>
                <p className="text-[10px] text-slate-400 font-mono tabular-nums truncate">
                  {parsedOpening} + {parsedAdded}
                </p>
              </div>

              <div className="border-l border-white/15 pl-2.5 sm:pl-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                  Consumed
                </p>
                <p className="text-lg sm:text-2xl font-extrabold font-mono tabular-nums text-amber-300 mt-0.5">
                  {totalConsumption}
                </p>
                <p className="text-[10px] text-slate-400 font-mono tabular-nums truncate">
                  S1:{parsedShift1} S2:{parsedShift2}
                </p>
              </div>

              <div className="border-l border-white/15 pl-2.5 sm:pl-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                  Closing Bal
                </p>
                <p
                  className={`text-lg sm:text-2xl font-extrabold font-mono tabular-nums mt-0.5 ${
                    closingStock < 0 ? "text-rose-400" : "text-emerald-400"
                  }`}
                >
                  {closingStock}
                </p>
                <p className="text-[10px] text-slate-400 truncate">pkts in pantry</p>
              </div>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* 1. OPENING STOCK */}
                <div className="bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200/80 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#0A2540] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#0052CC]" />
                      <span>1. Opening Stock</span>
                    </label>
                    {currentAuditEntry?.hasPrevious ? (
                      <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full font-mono font-bold inline-flex items-center gap-1 shrink-0">
                        <Check className="w-2.5 h-2.5" />
                        Prev: {currentAuditEntry.previousClosingStock}
                      </span>
                    ) : (
                      <span className="text-[10px] bg-white text-slate-500 border border-slate-200 px-2 py-0.5 rounded-full font-semibold">
                        Initial
                      </span>
                    )}
                  </div>

                  <Input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={openingStock}
                    onChange={(e) => setOpeningStock(e.target.value)}
                    className="h-11 rounded-xl bg-white font-mono font-extrabold text-slate-900 text-lg border-slate-200 tabular-nums"
                  />

                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="truncate">
                      {currentAuditEntry?.hasPrevious
                        ? `Carried from ${currentAuditEntry.previousDate}`
                        : "Physical count in pantry"}
                    </span>
                    {currentAuditEntry?.hasPrevious &&
                      Number(openingStock) !== Number(currentAuditEntry.previousClosingStock) && (
                        <button
                          type="button"
                          onClick={() => setOpeningStock(currentAuditEntry.previousClosingStock)}
                          className="text-[10px] text-[#0052CC] hover:underline font-bold cursor-pointer shrink-0 ml-2"
                        >
                          Reset ({currentAuditEntry.previousClosingStock})
                        </button>
                      )}
                  </div>
                </div>

                {/* 2. FRESH DELIVERIES */}
                <div className="bg-blue-50/35 p-3.5 rounded-2xl border border-blue-200/70 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#0A2540] flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-[#0052CC]" />
                      <span>2. Fresh Deliveries</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setDeliveryModalOpen(true)}
                      className="text-[11px] font-bold text-[#0052CC] bg-white hover:bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200 transition cursor-pointer inline-flex items-center gap-1 active:scale-95 shrink-0"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Batch</span>
                    </button>
                  </div>

                  <Input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={newAddedStock}
                    onChange={(e) => setNewAddedStock(e.target.value)}
                    placeholder="e.g. 4000"
                    className="h-11 rounded-xl bg-white font-mono font-extrabold text-[#0052CC] text-lg border-blue-200 focus:border-[#0052CC] tabular-nums"
                  />

                  {deliveries.length > 0 ? (
                    <div className="space-y-1 bg-white p-2 rounded-xl border border-blue-100 text-xs">
                      <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        {deliveries.length} Batch{deliveries.length > 1 ? "es" : ""} Logged
                      </div>
                      {deliveries.map((b, idx) => (
                        <div key={idx} className="flex items-center justify-between py-0.5 text-[11px] text-slate-700">
                          <span className="flex items-center gap-1.5 min-w-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#0052CC] shrink-0" />
                            <span className="font-mono font-bold text-[#0A2540] tabular-nums">+{b.quantity}</span>
                            <span className="text-slate-400 truncate">
                              {b.time || "Logged"}
                              {b.note ? ` • ${b.note}` : ""}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveBatch(idx)}
                            aria-label="Remove delivery batch"
                            className="text-slate-400 hover:text-rose-600 transition p-1 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">Tap Add Batch to log multiple truck arrivals.</p>
                  )}
                </div>

                {/* 3. SHIFT 1 CONSUMED */}
                <div className="bg-amber-50/40 p-3.5 rounded-2xl border border-amber-200/70 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#0A2540]">3. Shift 1 Issued</label>
                    <span className="text-[10px] font-bold text-amber-800 bg-white px-2 py-0.5 rounded-full border border-amber-200">
                      Morning
                    </span>
                  </div>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={shift1Consumption}
                    onChange={(e) => setShift1Consumption(e.target.value)}
                    placeholder="e.g. 200"
                    className="h-11 rounded-xl bg-white font-mono font-extrabold text-amber-950 text-lg border-amber-200 tabular-nums"
                  />
                  <p className="text-[11px] text-slate-500">Packets issued for Shift 1 tea service.</p>
                </div>

                {/* 4. SHIFT 2 CONSUMED */}
                <div className="bg-amber-50/40 p-3.5 rounded-2xl border border-amber-200/70 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#0A2540]">4. Shift 2 Issued</label>
                    <span className="text-[10px] font-bold text-amber-800 bg-white px-2 py-0.5 rounded-full border border-amber-200">
                      Evening
                    </span>
                  </div>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={shift2Consumption}
                    onChange={(e) => setShift2Consumption(e.target.value)}
                    placeholder="e.g. 250"
                    className="h-11 rounded-xl bg-white font-mono font-extrabold text-amber-950 text-lg border-amber-200 tabular-nums"
                  />
                  <p className="text-[11px] text-slate-500">Packets issued for Shift 2 snacks &amp; tea.</p>
                </div>
              </div>

              {/* REMARKS */}
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600">
                  Audit Remarks / Carton Lot (Optional)
                </label>
                <Input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Parle-G carton lot #481"
                  className="h-10 rounded-xl bg-white text-xs sm:text-sm border-slate-200"
                />
              </div>

              {closingStock < 0 && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-900 rounded-2xl text-xs flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Negative Balance ({closingStock} pkts):</span> Issued total (
                    {totalConsumption}) exceeds available stock ({totalAvailable}). Verify opening stock or deliveries.
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fetchAuditData(false)}
                  className="h-11 px-4 rounded-xl border-slate-200 text-xs font-semibold"
                >
                  Reset
                </Button>
                <Button
                  type="submit"
                  disabled={saving}
                  className="flex-1 sm:flex-none h-11 px-5 rounded-xl bg-[#0052CC] hover:bg-[#0041A3] text-white font-bold shadow-xs"
                >
                  {saving ? (
                    <>
                      <Spinner className="mr-2" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 shrink-0" />
                      <span>Save Daily Audit</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* RIGHT COLUMN: RULES (DESKTOP) & ALL 5 PRODUCTS SUMMARY */}
        <div className="space-y-4">
          <Card className="hidden sm:block bg-white border-slate-200/90 rounded-2xl shadow-xs">
            <CardHeader className="pb-2.5 border-b border-slate-100">
              <CardTitle className="text-sm font-bold text-[#0A2540] flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#0052CC]" />
                <span>Floor Inventory Rules</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-3.5 space-y-2.5 text-xs text-slate-600">
              <div className="bg-blue-50/60 p-3 rounded-xl border border-blue-100 space-y-1">
                <span className="font-bold text-[#0A2540] block">Automatic Roll-Over</span>
                <p className="text-slate-600 text-[11px] leading-relaxed">
                  Closing Balance = Opening + Deliveries &minus; Shift Issues. Remaining packets carry forward to next day.
                </p>
              </div>
              <div className="flex items-start gap-2 text-[11px]">
                <span className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-700 shrink-0">
                  1
                </span>
                <p className="text-slate-500">Use <b>Add Batch</b> to stack morning &amp; afternoon deliveries.</p>
              </div>
              <div className="flex items-start gap-2 text-[11px]">
                <span className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-700 shrink-0">
                  2
                </span>
                <p className="text-slate-500">Enter actual packets issued in Shift 1 and Shift 2.</p>
              </div>
            </CardContent>
          </Card>

          {/* ALL 5 PRODUCTS GROUPED LIST */}
          <Card className="bg-white border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
            <CardHeader className="pb-2.5 border-b border-slate-100 px-4 pt-3.5">
              <CardTitle className="text-sm font-bold text-[#0A2540] flex items-center justify-between">
                <span>All 5 Products</span>
                <span className="text-[11px] font-mono font-semibold text-slate-500 tabular-nums">{selectedDate}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 divide-y divide-slate-100">
              {(data?.currentDayAudit || []).map((entry) => {
                const isCurrent = entry.productId === selectedProduct;
                return (
                  <button
                    key={entry.productId}
                    type="button"
                    onClick={() => {
                      setSelectedProduct(entry.productId);
                      setMessage(null);
                    }}
                    className={`w-full text-left px-4 py-3 flex items-center justify-between gap-2 transition cursor-pointer ${
                      isCurrent ? "bg-blue-50/60" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0A2540] flex items-center gap-1.5">
                        {isCurrent && <span className="w-1.5 h-1.5 rounded-full bg-[#0052CC] shrink-0" />}
                        <span className="truncate">{entry.productName}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                        Open: {entry.openingStock} &bull; +{entry.newAddedStock}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-extrabold text-emerald-700 font-mono tabular-nums">
                        {entry.closingStock} pkts
                      </div>
                      <div className="text-[10px] text-amber-700 font-mono tabular-nums">
                        Used: {entry.totalConsumption}
                      </div>
                    </div>
                  </button>
                );
              })}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* HISTORICAL LEDGER */}
      <Card className="bg-white border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
        <CardHeader className="border-b border-slate-100 px-4 sm:px-6 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm sm:text-base font-bold text-[#0A2540] flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#0052CC]" />
                <span>Ledger History: {currentProductObj?.name}</span>
              </CardTitle>
              <p className="text-[11px] text-slate-500 mt-0.5">Daily opening, additions, shift issues &amp; roll-over</p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {/* Mobile Grouped List */}
          <div className="lg:hidden divide-y divide-slate-100">
            {loading ? (
              <div className="py-8 text-center">
                <Spinner className="mx-auto" />
                <div className="text-xs text-slate-500 mt-2">Loading ledger...</div>
              </div>
            ) : !data?.recentLedger || data.recentLedger.length === 0 ? (
              <div className="py-6 px-4 text-center text-xs text-slate-500">
                No ledger history recorded for {currentProductObj?.name}.
              </div>
            ) : (
              data.recentLedger.map((row) => (
                <div
                  key={row._id || row.date}
                  className={`p-3.5 space-y-2 ${row.date === selectedDate ? "bg-blue-50/40" : ""}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0A2540] font-mono tabular-nums flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {row.date}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono text-[11px] font-bold tabular-nums">
                      {row.closingStock} pkts
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-center font-mono tabular-nums">
                    <div className="bg-slate-50 rounded-xl py-1 px-1">
                      <p className="text-[9px] font-sans uppercase text-slate-400 font-semibold">Open</p>
                      <p className="text-xs font-bold text-slate-800">{row.openingStock}</p>
                    </div>
                    <div className="bg-blue-50/70 rounded-xl py-1 px-1">
                      <p className="text-[9px] font-sans uppercase text-[#0052CC] font-semibold">Added</p>
                      <p className="text-xs font-bold text-[#0052CC]">+{row.newAddedStock || 0}</p>
                    </div>
                    <div className="bg-slate-50 rounded-xl py-1 px-1">
                      <p className="text-[9px] font-sans uppercase text-slate-400 font-semibold">S1/S2</p>
                      <p className="text-xs font-bold text-slate-700">
                        {row.shift1Consumption}/{row.shift2Consumption}
                      </p>
                    </div>
                    <div className="bg-amber-50/70 rounded-xl py-1 px-1">
                      <p className="text-[9px] font-sans uppercase text-amber-700 font-semibold">Used</p>
                      <p className="text-xs font-bold text-amber-800">{row.totalConsumption}</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Table */}
          <div className="hidden lg:block overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead className="w-[120px] font-semibold text-slate-700">Date</TableHead>
                  <TableHead className="font-semibold text-slate-700">Opening (Carried)</TableHead>
                  <TableHead className="font-semibold text-slate-700">Fresh Deliveries</TableHead>
                  <TableHead className="font-semibold text-slate-700">Shift 1 Used</TableHead>
                  <TableHead className="font-semibold text-slate-700">Shift 2 Used</TableHead>
                  <TableHead className="font-semibold text-slate-700">Total Used</TableHead>
                  <TableHead className="font-semibold text-slate-700 text-right">Closing Balance (Rolls Over)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center">
                      <Spinner className="mx-auto" />
                      <div className="text-xs text-slate-500 mt-2">Loading audit ledger...</div>
                    </TableCell>
                  </TableRow>
                ) : !data?.recentLedger || data.recentLedger.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center text-xs text-slate-500">
                      No ledger history found for {currentProductObj?.name}. Enter today&apos;s audit above.
                    </TableCell>
                  </TableRow>
                ) : (
                  data.recentLedger.map((row) => {
                    const isCurrentSelected = row.date === selectedDate;
                    return (
                      <TableRow
                        key={row._id || row.date}
                        className={isCurrentSelected ? "bg-blue-50/40 font-medium" : "hover:bg-slate-50/70"}
                      >
                        <TableCell className="font-semibold text-slate-800 font-mono tabular-nums">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            {row.date}
                          </div>
                        </TableCell>
                        <TableCell className="font-semibold text-slate-900 font-mono tabular-nums">
                          {row.openingStock}
                        </TableCell>
                        <TableCell className="text-[#0052CC] font-semibold font-mono tabular-nums">
                          {row.newAddedStock > 0 ? `+${row.newAddedStock}` : "0"}
                        </TableCell>
                        <TableCell className="text-slate-700 font-mono tabular-nums">{row.shift1Consumption}</TableCell>
                        <TableCell className="text-slate-700 font-mono tabular-nums">{row.shift2Consumption}</TableCell>
                        <TableCell className="font-semibold text-amber-700 font-mono tabular-nums">
                          {row.totalConsumption}
                        </TableCell>
                        <TableCell className="font-bold text-slate-900 text-right">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono text-xs font-bold tabular-nums">
                            <span>{row.closingStock} pkts</span>
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* ADD DELIVERY BATCH MODAL */}
      <Dialog open={deliveryModalOpen} onOpenChange={setDeliveryModalOpen}>
        <DialogContent className="max-w-md bg-white rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-[#0A2540] flex items-center gap-2">
              <span className="w-7 h-7 rounded-xl bg-blue-50 text-[#0052CC] flex items-center justify-center">
                <Truck className="w-4 h-4" />
              </span>
              <span>Add Delivery Batch ({currentProductObj?.name})</span>
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleAddBatch} className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Packets Received in Batch</label>
              <Input
                type="number"
                inputMode="numeric"
                min="1"
                placeholder="e.g. 4000"
                value={batchQuantity}
                onChange={(e) => setBatchQuantity(e.target.value)}
                autoFocus
                className="h-11 rounded-xl text-lg font-mono font-extrabold text-[#0A2540] tabular-nums"
              />

              <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                {QUICK_DELIVERY_BATCHES.map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setBatchQuantity(String(num))}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-[#0052CC] text-[11px] font-mono font-bold text-slate-700 border border-slate-200 transition cursor-pointer tabular-nums"
                  >
                    +{num}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Challan / Truck Note (Optional)
              </label>
              <Input
                type="text"
                placeholder="e.g. Challan #104 / Morning Truck"
                value={batchNote}
                onChange={(e) => setBatchNote(e.target.value)}
                className="h-10 rounded-xl text-xs sm:text-sm"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeliveryModalOpen(false)}
                className="rounded-xl border-slate-200 cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!batchQuantity || Number(batchQuantity) <= 0}
                className="rounded-xl bg-[#0052CC] hover:bg-[#0041A3] text-white font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add to Stock</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
