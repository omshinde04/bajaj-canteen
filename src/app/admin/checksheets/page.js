"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Pagination from "@/components/Pagination";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
import { Spinner, LoaderBlock } from "@/components/ui/loader";
import {
  FileSpreadsheet,
  Plus,
  Search,
  Camera,
  Clock,
  Trash2,
  CheckCircle2,
  RefreshCw,
  X,
  Pencil,
  ArrowUp,
  ArrowDown,
  ListChecks,
  Sliders,
  ShieldCheck,
  PlusCircle,
  AlertCircle,
  Sparkles,
  Layers,
  Check,
} from "lucide-react";

const DEFAULT_STARTER_POINTS = [
  {
    fieldId: "f_cleanliness",
    label: "Visual Cleanliness & Surface Hygiene Check",
    fieldType: "boolean",
    options: [],
    isRequired: true,
    requiresPhoto: false,
    minValue: null,
    maxValue: null,
    unit: "",
    order: 1,
  },
  {
    fieldId: "f_temp_pressure",
    label: "Operating Temperature / Pressure Reading",
    fieldType: "number",
    options: [],
    isRequired: true,
    requiresPhoto: false,
    minValue: 65,
    maxValue: 85,
    unit: "°C",
    order: 2,
  },
  {
    fieldId: "f_safety_valve",
    label: "Safety Guard / Valve / Interlock Functioning",
    fieldType: "boolean",
    options: [],
    isRequired: true,
    requiresPhoto: true,
    minValue: null,
    maxValue: null,
    unit: "",
    order: 3,
  },
  {
    fieldId: "f_remarks",
    label: "Operator Remarks & Operational Status",
    fieldType: "remarks",
    options: [],
    isRequired: false,
    requiresPhoto: false,
    minValue: null,
    maxValue: null,
    unit: "",
    order: 4,
  },
];

export default function CheckSheetsPage() {
  return (
    <Suspense fallback={<LoaderBlock text="Loading check sheets..." />}>
      <CheckSheetsContent />
    </Suspense>
  );
}

function CheckSheetsContent() {
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get("search") || "";

  const [activeTab, setActiveTab] = useState("master"); // "master" (CRUD) or "status" (Fill-up vs Pending)
  const [checkSheets, setCheckSheets] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [selectedDept, setSelectedDept] = useState("");
  const [selectedFrequency, setSelectedFrequency] = useState("");

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  // Modal State (Create & Edit)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState("CREATE"); // "CREATE" | "EDIT"
  const [editingId, setEditingId] = useState(null);
  const [modalTab, setModalTab] = useState("points"); // "points" | "details"
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [formData, setFormData] = useState({
    title: "",
    code: "",
    category: "PNG Kitchen Equipment",
    department: "",
    allowedShifts: [],
    frequency: "daily",
    mandatoryPhotoCount: 1,
    slaHours: 2,
    fields: JSON.parse(JSON.stringify(DEFAULT_STARTER_POINTS)),
  });

  // Sync when search parameter in URL changes
  useEffect(() => {
    const urlQuery = searchParams.get("search") || "";
    if (urlQuery !== search) {
      setSearch(urlQuery);
      setDebouncedSearch(urlQuery);
      setCurrentPage(1);
    }
  }, [searchParams]);

  // Debounce search input changes by 250ms
  useEffect(() => {
    const timer = setTimeout(() => {
      if (search !== debouncedSearch) {
        setDebouncedSearch(search);
        setCurrentPage(1);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  const fetchData = async (page = currentPage, limit = pageSize, q = debouncedSearch) => {
    setLoading(true);
    try {
      const query = new URLSearchParams();
      if (q && q.trim()) query.set("search", q.trim());
      if (selectedDept) query.set("department", selectedDept);
      if (selectedFrequency) query.set("frequency", selectedFrequency);
      query.set("page", page);
      query.set("limit", limit);

      const [csRes, deptRes, shiftRes, subRes] = await Promise.all([
        fetch(`/api/checksheets?${query.toString()}`, { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/departments", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/shifts", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/submissions?limit=100", { cache: "no-store" }).then((r) => r.json()),
      ]);

      if (csRes.success) {
        setCheckSheets(csRes.checkSheets || []);
        setPagination(csRes.pagination || { total: csRes.checkSheets?.length || 0, totalPages: 1 });
      }
      if (deptRes.success) {
        setDepartments(deptRes.departments || []);
      }
      if (shiftRes.success) {
        setShifts(shiftRes.shifts || []);
      }
      if (subRes.success) {
        setSubmissions(subRes.submissions || []);
      }
    } catch (err) {
      console.error("Failed to load check sheets data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(currentPage, pageSize, debouncedSearch);
  }, [currentPage, pageSize, selectedDept, selectedFrequency, debouncedSearch]);

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
  };

  const handlePageSizeChange = (newSize) => {
    setPageSize(newSize);
    setCurrentPage(1);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setDebouncedSearch(search);
    setCurrentPage(1);
    fetchData(1, pageSize, search);
  };

  const handleClearSearch = () => {
    setSearch("");
    setDebouncedSearch("");
    setCurrentPage(1);
  };

  // --- Modal Openers ---
  const handleOpenCreateModal = () => {
    setModalMode("CREATE");
    setEditingId(null);
    setModalTab("details");
    setFormError("");
    setFormData({
      title: "",
      code: "",
      category: "PNG Kitchen Equipment",
      department: departments[0]?._id || "",
      allowedShifts: shifts.map((s) => s._id),
      frequency: "daily",
      mandatoryPhotoCount: 1,
      slaHours: 2,
      fields: JSON.parse(JSON.stringify(DEFAULT_STARTER_POINTS)),
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (cs) => {
    setModalMode("EDIT");
    setEditingId(cs._id);
    setModalTab("points"); // Open directly on points editor for quick inspection editing
    setFormError("");

    const initialFields =
      cs.fields && cs.fields.length > 0
        ? JSON.parse(JSON.stringify(cs.fields))
        : JSON.parse(JSON.stringify(DEFAULT_STARTER_POINTS));

    const deptId =
      typeof cs.department === "object" ? cs.department?._id || "" : cs.department || "";

    const shiftIds =
      Array.isArray(cs.allowedShifts) && cs.allowedShifts.length > 0
        ? cs.allowedShifts.map((s) => (typeof s === "object" ? s._id : s))
        : shifts.map((s) => s._id);

    setFormData({
      title: cs.title || "",
      code: cs.code || "",
      category: cs.category || "PNG Kitchen Equipment",
      department: deptId,
      allowedShifts: shiftIds,
      frequency: cs.frequency || "daily",
      mandatoryPhotoCount: cs.mandatoryPhotoCount !== undefined ? cs.mandatoryPhotoCount : 1,
      slaHours: cs.slaHours || 2,
      fields: initialFields,
    });
    setIsModalOpen(true);
  };

  // --- Points Builder Handlers ---
  const handleAddField = () => {
    const newIdx = formData.fields.length + 1;
    const newField = {
      fieldId: `f_${Date.now()}_${newIdx}`,
      label: "",
      fieldType: "boolean",
      options: [],
      isRequired: true,
      requiresPhoto: false,
      minValue: null,
      maxValue: null,
      unit: "",
      order: newIdx,
    };
    setFormData((prev) => ({
      ...prev,
      fields: [...prev.fields, newField],
    }));
  };

  const handleUpdateField = (index, updates) => {
    setFormData((prev) => {
      const nextFields = [...prev.fields];
      nextFields[index] = { ...nextFields[index], ...updates };
      return { ...prev, fields: nextFields };
    });
  };

  const handleDeleteField = (index) => {
    setFormData((prev) => {
      const nextFields = prev.fields
        .filter((_, i) => i !== index)
        .map((f, i) => ({ ...f, order: i + 1 }));
      return { ...prev, fields: nextFields };
    });
  };

  const handleMoveField = (index, direction) => {
    setFormData((prev) => {
      const nextFields = [...prev.fields];
      const target = index + direction;
      if (target < 0 || target >= nextFields.length) return prev;
      const temp = nextFields[index];
      nextFields[index] = nextFields[target];
      nextFields[target] = temp;
      return {
        ...prev,
        fields: nextFields.map((f, i) => ({ ...f, order: i + 1 })),
      };
    });
  };

  const handleResetToStarterPoints = () => {
    if (
      formData.fields.length > 0 &&
      !confirm("Reset inspection points to standard 4-point template?")
    ) {
      return;
    }
    setFormData((prev) => ({
      ...prev,
      fields: JSON.parse(JSON.stringify(DEFAULT_STARTER_POINTS)),
    }));
  };

  // --- Checksheet Save (Create or Edit) ---
  const handleSaveCheckSheet = async (e) => {
    e.preventDefault();
    setFormError("");

    // Validate metadata
    if (!formData.title || formData.title.trim().length < 3) {
      setFormError("Checksheet title must be at least 3 characters.");
      setModalTab("details");
      return;
    }
    if (!formData.code || formData.code.trim().length < 2) {
      setFormError("Checksheet code is required (e.g. CS-JH-25).");
      setModalTab("details");
      return;
    }
    if (!formData.department) {
      setFormError("Please select a target Department.");
      setModalTab("details");
      return;
    }

    // Validate points
    if (!formData.fields || formData.fields.length === 0) {
      setFormError("At least 1 inspection point is required for the floor operator.");
      setModalTab("points");
      return;
    }

    for (let i = 0; i < formData.fields.length; i++) {
      const f = formData.fields[i];
      if (!f.label || !f.label.trim()) {
        setFormError(`Inspection Point #${i + 1} must have a title/label.`);
        setModalTab("points");
        return;
      }
      if (f.fieldType === "number") {
        if (
          f.minValue !== null &&
          f.minValue !== undefined &&
          f.maxValue !== null &&
          f.maxValue !== undefined &&
          Number(f.minValue) > Number(f.maxValue)
        ) {
          setFormError(`Inspection Point #${i + 1}: Min Tolerance cannot be greater than Max Tolerance.`);
          setModalTab("points");
          return;
        }
      }
    }

    setSubmitting(true);

    try {
      const payload = {
        title: formData.title.trim(),
        code: formData.code.trim().toUpperCase(),
        category: formData.category,
        department: formData.department,
        allowedShifts:
          formData.allowedShifts && formData.allowedShifts.length > 0
            ? formData.allowedShifts
            : shifts.map((s) => s._id),
        frequency: formData.frequency,
        mandatoryPhotoCount: Number(formData.mandatoryPhotoCount) || 0,
        slaHours: Number(formData.slaHours) || 2,
        fields: formData.fields.map((f, idx) => ({
          fieldId: f.fieldId || `f_${Date.now()}_${idx + 1}`,
          label: f.label.trim(),
          fieldType: f.fieldType || "boolean",
          options: Array.isArray(f.options) ? f.options : [],
          isRequired: f.isRequired !== false,
          requiresPhoto: Boolean(f.requiresPhoto),
          minValue:
            f.minValue !== null && f.minValue !== undefined && f.minValue !== ""
              ? Number(f.minValue)
              : null,
          maxValue:
            f.maxValue !== null && f.maxValue !== undefined && f.maxValue !== ""
              ? Number(f.maxValue)
              : null,
          unit: (f.unit || "").trim(),
          order: idx + 1,
        })),
      };

      const url =
        modalMode === "EDIT" ? `/api/checksheets/${editingId}` : "/api/checksheets";
      const method = modalMode === "EDIT" ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Failed to ${modalMode.toLowerCase()} check sheet`);
      }

      setIsModalOpen(false);
      fetchData(currentPage, pageSize, debouncedSearch);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCheckSheet = async (id, title) => {
    if (!confirm(`Are you sure you want to delete check sheet "${title}"?`)) return;

    try {
      const res = await fetch(`/api/checksheets/${id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete check sheet");
      fetchData(currentPage, pageSize, debouncedSearch);
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 font-sans">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse" />
            <span className="text-[11px] font-mono font-bold tracking-wider uppercase text-indigo-600">
              Checksheets Master & Points Builder (Points 2 & 3)
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <FileSpreadsheet className="w-7 h-7 text-indigo-600" />
            <span>Checksheets Management</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Total checksheets: Add, edit inspection points, tolerances & real-time fill-up status.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="default"
            size="default"
            onClick={handleOpenCreateModal}
            className="cursor-pointer bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs"
          >
            <Plus className="w-4 h-4 text-white" />
            <span>+ Add Checksheet</span>
          </Button>

          <Button
            variant="outline"
            size="default"
            onClick={() => fetchData(currentPage, pageSize, debouncedSearch)}
            disabled={loading}
            className="cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-indigo-600" : ""}`} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* TABS SWITCHER: POINT 2 (MASTER CRUD) vs POINT 3 (CHECK STATUS) */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab("master")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === "master"
              ? "bg-indigo-600 text-white shadow-xs"
              : "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-slate-200"
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Point 2: Total Checksheets Master (CRUD & Points Builder)</span>
        </button>

        <button
          onClick={() => setActiveTab("status")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === "status"
              ? "bg-indigo-600 text-white shadow-xs"
              : "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-slate-200"
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>Point 3: Check Status (Filled Up vs Pending)</span>
        </button>
      </div>

      {/* FILTERS BAR (SHARED ACROSS BOTH VIEWS) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
        <form onSubmit={handleSearchSubmit} className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by equipment title or code..."
            className="pl-9 pr-8"
          />
          {search && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full hover:bg-slate-100"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>

        <div>
          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-xs text-slate-900 focus:outline-none focus:border-indigo-600 shadow-xs"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d._id} value={d._id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <select
            value={selectedFrequency}
            onChange={(e) => setSelectedFrequency(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-xs text-slate-900 focus:outline-none focus:border-indigo-600 shadow-xs"
          >
            <option value="">All Frequencies</option>
            <option value="daily">Daily</option>
            <option value="per_shift">Per Shift</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </div>
      </div>

      {/* ACTIVE SEARCH PILL */}
      {debouncedSearch && (
        <div className="flex items-center justify-between bg-indigo-50/60 border border-indigo-100 px-4 py-2 rounded-xl text-xs text-indigo-900">
          <div className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-indigo-600" />
            <span>
              Searching for: <strong className="font-semibold">&quot;{debouncedSearch}&quot;</strong>
            </span>
            <Badge variant="secondary" className="bg-indigo-100 text-indigo-700 font-mono text-[11px]">
              {pagination.total} {pagination.total === 1 ? "result" : "results"}
            </Badge>
          </div>
          <button
            onClick={handleClearSearch}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer flex items-center gap-1"
          >
            <X className="w-3.5 h-3.5" />
            <span>Clear Filter</span>
          </button>
        </div>
      )}

      {/* VIEW 1: POINT 2 - TOTAL CHECKSHEETS CRUD MASTER */}
      {activeTab === "master" ? (
        <div className="space-y-4">
          {/* Mobile Native Cards (< lg) */}
          <div className="lg:hidden space-y-2.5">
            {loading ? (
              <LoaderBlock text="Loading check sheet records..." />
            ) : checkSheets.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-xs text-slate-500">
                No Check Sheets Found
              </div>
            ) : (
              checkSheets.map((cs) => (
                <div
                  key={cs._id}
                  className="rounded-2xl bg-white border border-slate-200 p-3.5 space-y-2 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono font-bold text-[#0052CC]">{cs.code}</div>
                      <div className="text-sm font-bold text-slate-900 leading-snug">{cs.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {cs.department?.name || "General Kitchen"} • {cs.fields?.length || 0} pts • {cs.slaHours}h SLA
                      </div>
                    </div>
                    <Badge variant="secondary" className="font-mono uppercase text-[10px] shrink-0">
                      {cs.frequency}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="text-[11px] text-slate-600 inline-flex items-center gap-1">
                      <Camera className="w-3.5 h-3.5 text-slate-400" />
                      {cs.mandatoryPhotoCount > 0 ? `${cs.mandatoryPhotoCount} photo req.` : "Photo optional"}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => handleOpenEditModal(cs)} className="h-8 px-2.5">
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteCheckSheet(cs._id, cs.title)}
                        className="h-8 w-8 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto shadow-xs">
            {loading ? (
              <div className="hidden lg:block">
                <LoaderBlock text="Loading check sheet records..." />
              </div>
            ) : checkSheets.length === 0 ? (
              <div className="hidden lg:block p-12 text-center text-xs text-slate-500 space-y-3">
                <FileSpreadsheet className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="font-semibold text-slate-700">No Check Sheets Found</div>
                <p className="max-w-xs mx-auto text-[11px] text-slate-500">
                  {debouncedSearch
                    ? `No checksheets matched "${debouncedSearch}". Try another search or clear the filter.`
                    : 'Click "+ Add Checksheet" above to configure a new operational sheet.'}
                </p>
                {debouncedSearch && (
                  <Button variant="outline" size="sm" onClick={handleClearSearch} className="mt-2">
                    Clear Search
                  </Button>
                )}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Equipment / Check Sheet Name</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Frequency</TableHead>
                    <TableHead>Photo Req.</TableHead>
                    <TableHead>SLA Target</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {checkSheets.map((cs) => (
                    <TableRow key={cs._id} className="hover:bg-slate-50/80 transition-colors">
                      <TableCell className="font-mono text-xs text-indigo-700 font-bold">
                        {cs.code}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">{cs.title}</span>
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                            <ListChecks className="w-3 h-3 text-indigo-600" />
                            {cs.fields?.length || 0} pts
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">{cs.category}</div>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {cs.department?.name || "General Kitchen"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="font-mono uppercase text-[10px]">
                          {cs.frequency}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {cs.mandatoryPhotoCount > 0 ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-indigo-600 font-semibold">
                            <Camera className="w-3.5 h-3.5" />
                            <span>{cs.mandatoryPhotoCount} required</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">Optional</span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {cs.slaHours}h
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleOpenEditModal(cs)}
                            title="Edit Check Sheet & Points"
                            className="h-8 w-8 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteCheckSheet(cs._id, cs.title)}
                            title="Delete Check Sheet"
                            className="h-8 w-8 text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}

            {/* Pagination Controls */}
            <div className="p-4 border-t border-slate-100 bg-slate-50">
              <Pagination
                currentPage={currentPage}
                totalPages={pagination.totalPages || 1}
                totalItems={pagination.total || checkSheets.length}
                pageSize={pageSize}
                onPageChange={handlePageChange}
                onPageSizeChange={handlePageSizeChange}
              />
            </div>
          </div>
        </div>
      ) : (
        /* VIEW 2: POINT 3 - CHECK STATUS FOR CHECK SHEETS */
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <h3 className="font-bold text-slate-900 text-sm">Today&apos;s Real-Time Check Status</h3>
              </div>
              <span className="text-xs text-slate-500 font-mono">
                {checkSheets.length} Total Checksheets
              </span>
            </div>

            {checkSheets.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 space-y-2">
                <CheckCircle2 className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="font-semibold text-slate-700">No Checksheets Found</div>
                <p className="text-[11px] text-slate-500">
                  {debouncedSearch
                    ? `No checksheets matched "${debouncedSearch}".`
                    : "No checksheets available to display status."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {checkSheets.map((cs) => {
                  const isFilled = submissions.some(
                    (s) =>
                      s.checkSheet?._id === cs._id ||
                      s.checkSheet === cs._id ||
                      s.checkSheet?.code === cs.code
                  );
                  return (
                    <div
                      key={cs._id}
                      className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="font-bold text-slate-900 text-sm">{cs.title}</div>
                        <div className="text-[11px] text-slate-500">
                          {cs.code} • {cs.department?.name || "Canteen Kitchen"} • {cs.frequency} •{" "}
                          <span className="font-mono text-indigo-600 font-medium">
                            {cs.fields?.length || 0} pts
                          </span>
                        </div>
                      </div>
                      {isFilled ? (
                        <Badge variant="success" className="px-3 py-1 text-xs shrink-0 gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Filled Up</span>
                        </Badge>
                      ) : (
                        <Badge variant="warning" className="px-3 py-1 text-xs shrink-0 gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Pending</span>
                        </Badge>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* DIALOG: CREATE / EDIT CHECKSHEET WITH INSPECTION POINTS BUILDER */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent
          onClose={() => setIsModalOpen(false)}
          className="max-w-4xl w-[95vw] max-h-[92vh] flex flex-col p-0 overflow-hidden bg-white rounded-3xl shadow-2xl border border-slate-200"
        >
          {/* DIALOG HEADER */}
          <DialogHeader className="px-6 pt-5 pb-4 border-b border-slate-100 flex-shrink-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pr-8">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    modalMode === "EDIT"
                      ? "bg-indigo-100 text-indigo-700"
                      : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  {modalMode === "EDIT" ? (
                    <Pencil className="w-5 h-5" />
                  ) : (
                    <FileSpreadsheet className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <span>
                      {modalMode === "EDIT" ? "Edit Checksheet & Points" : "Create New Checksheet"}
                    </span>
                    <Badge
                      variant={modalMode === "EDIT" ? "secondary" : "default"}
                      className="text-[10px] font-mono uppercase font-bold"
                    >
                      {modalMode === "EDIT" ? formData.code || "EDIT" : "NEW TEMPLATE"}
                    </Badge>
                  </DialogTitle>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Configure equipment inspection items, CCP readings, tolerances, and photo mandates.
                  </p>
                </div>
              </div>

              {/* TABS SWITCHER INSIDE MODAL */}
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setModalTab("points")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    modalTab === "points"
                      ? "bg-white text-indigo-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <ListChecks className="w-3.5 h-3.5" />
                  <span>Inspection Points</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-indigo-50 text-indigo-700 font-bold border border-indigo-200">
                    {formData.fields.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setModalTab("details")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    modalTab === "details"
                      ? "bg-white text-indigo-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Metadata & Setup</span>
                </button>
              </div>
            </div>
          </DialogHeader>

          {/* FORM ERROR ALERT */}
          {formError && (
            <div className="mx-6 mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* SCROLLABLE DIALOG BODY */}
          <form
            onSubmit={handleSaveCheckSheet}
            id="checksheet-form"
            className="flex-1 overflow-y-auto px-6 py-4 space-y-4"
          >
            {/* TAB 1: INSPECTION POINTS & CCP BUILDER */}
            {modalTab === "points" && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-indigo-50/50 border border-indigo-100 rounded-2xl p-3.5">
                  <div>
                    <h4 className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-indigo-600" />
                      <span>Floor Inspection Points & CCP Guardrails</span>
                    </h4>
                    <p className="text-[11px] text-indigo-800/80 mt-0.5">
                      Add, re-order, configure min/max tolerance readings, and toggle photo mandates.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleResetToStarterPoints}
                      className="text-xs h-8 text-slate-600 border-slate-300 hover:bg-slate-100"
                      title="Reset to 4 standard starter points"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      <span>Standard 4 Pts</span>
                    </Button>

                    <Button
                      type="button"
                      variant="default"
                      size="sm"
                      onClick={handleAddField}
                      className="text-xs h-8 bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ Add Point</span>
                    </Button>
                  </div>
                </div>

                {formData.fields.length === 0 ? (
                  <div className="p-8 text-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 space-y-3">
                    <ListChecks className="w-8 h-8 text-slate-300 mx-auto" />
                    <div className="font-bold text-slate-700 text-xs">No Inspection Points Configured</div>
                    <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                      Operators will not have checklist parameters to verify. Add inspection points or load the standard template.
                    </p>
                    <div className="flex items-center justify-center gap-2 pt-2">
                      <Button
                        type="button"
                        variant="default"
                        size="sm"
                        onClick={handleResetToStarterPoints}
                        className="bg-indigo-600 text-white text-xs"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Load Standard 4 Points</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleAddField}
                        className="text-xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add First Point</span>
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {formData.fields.map((field, index) => (
                      <div
                        key={field.fieldId || index}
                        className="p-4 rounded-2xl border border-slate-200 bg-white shadow-xs hover:border-indigo-300 transition-colors space-y-3"
                      >
                        {/* Point Card Top Header */}
                        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-700">
                              Point #{index + 1}
                            </span>
                            <span className="text-[11px] font-medium text-slate-500">
                              Order: {field.order || index + 1}
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleMoveField(index, -1)}
                              disabled={index === 0}
                              title="Move Up"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveField(index, 1)}
                              disabled={index === formData.fields.length - 1}
                              title="Move Down"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <div className="w-px h-3.5 bg-slate-200 mx-1" />
                            <button
                              type="button"
                              onClick={() => handleDeleteField(index)}
                              title="Delete Point"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Point Card Form Inputs */}
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                          <div className="md:col-span-8 space-y-1">
                            <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                              Inspection Point / CCP Label *
                            </label>
                            <Input
                              type="text"
                              required
                              placeholder="e.g. Visual Cleanliness & Surface Hygiene Check"
                              value={field.label}
                              onChange={(e) => handleUpdateField(index, { label: e.target.value })}
                              className="text-xs"
                            />
                          </div>

                          <div className="md:col-span-4 space-y-1">
                            <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                              Response Type
                            </label>
                            <select
                              value={field.fieldType}
                              onChange={(e) =>
                                handleUpdateField(index, {
                                  fieldType: e.target.value,
                                  minValue: e.target.value === "number" ? (field.minValue ?? 65) : null,
                                  maxValue: e.target.value === "number" ? (field.maxValue ?? 85) : null,
                                  unit: e.target.value === "number" ? (field.unit || "°C") : "",
                                })
                              }
                              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-slate-900 text-xs focus:outline-none focus:border-indigo-600 focus:bg-white"
                            >
                              <option value="boolean">Pass / Defect (Yes/No Toggle)</option>
                              <option value="number">Numeric Tolerance (Min / Max)</option>
                              <option value="remarks">Remarks / Observation Text</option>
                              <option value="select">Selection Dropdown</option>
                              <option value="photo">Direct Photo Evidence</option>
                              <option value="checkbox">Single Verification Checkbox</option>
                            </select>
                          </div>
                        </div>

                        {/* Numeric Tolerance Settings */}
                        {field.fieldType === "number" && (
                          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                              <span>Numeric Guardrail Tolerances (Auto-evaluated for Quality Index)</span>
                              <span className="font-mono text-indigo-600 text-[10px]">
                                In Range = Pass • Out of Range = Defect
                              </span>
                            </div>
                            <div className="grid grid-cols-3 gap-3">
                              <div className="space-y-1">
                                <label className="text-[10px] text-slate-500 font-medium">Min Value</label>
                                <Input
                                  type="number"
                                  step="any"
                                  placeholder="e.g. 65"
                                  value={
                                    field.minValue !== null && field.minValue !== undefined
                                      ? field.minValue
                                      : ""
                                  }
                                  onChange={(e) =>
                                    handleUpdateField(index, {
                                      minValue: e.target.value === "" ? null : Number(e.target.value),
                                    })
                                  }
                                  className="text-xs font-mono"
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[10px] text-slate-500 font-medium">Max Value</label>
                                <Input
                                  type="number"
                                  step="any"
                                  placeholder="e.g. 85"
                                  value={
                                    field.maxValue !== null && field.maxValue !== undefined
                                      ? field.maxValue
                                      : ""
                                  }
                                  onChange={(e) =>
                                    handleUpdateField(index, {
                                      maxValue: e.target.value === "" ? null : Number(e.target.value),
                                    })
                                  }
                                  className="text-xs font-mono"
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[10px] text-slate-500 font-medium">Unit</label>
                                <Input
                                  type="text"
                                  placeholder="e.g. °C, psi, Bar, kg"
                                  value={field.unit || ""}
                                  onChange={(e) =>
                                    handleUpdateField(index, { unit: e.target.value })
                                  }
                                  className="text-xs font-mono"
                                />
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Dropdown Options Settings */}
                        {field.fieldType === "select" && (
                          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                            <label className="text-[10px] text-slate-600 font-semibold uppercase tracking-wider">
                              Dropdown Options (Comma-separated)
                            </label>
                            <Input
                              type="text"
                              placeholder="e.g. Normal, Moderate Wear, Needs Immediate Replacement"
                              value={Array.isArray(field.options) ? field.options.join(", ") : ""}
                              onChange={(e) =>
                                handleUpdateField(index, {
                                  options: e.target.value
                                    .split(",")
                                    .map((o) => o.trim())
                                    .filter(Boolean),
                                })
                              }
                              className="text-xs"
                            />
                          </div>
                        )}

                        {/* Quality Flags & Photographic Mandates */}
                        <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-slate-700">
                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={field.isRequired !== false}
                              onChange={(e) =>
                                handleUpdateField(index, { isRequired: e.target.checked })
                              }
                              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 h-4 w-4"
                            />
                            <span>Mandatory Parameter (Evaluated for Quality Index)</span>
                          </label>

                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(field.requiresPhoto)}
                              onChange={(e) =>
                                handleUpdateField(index, { requiresPhoto: e.target.checked })
                              }
                              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 h-4 w-4"
                            />
                            <span className="flex items-center gap-1">
                              <Camera className="w-3.5 h-3.5 text-indigo-600" />
                              <span>Requires Photo Evidence Badge</span>
                            </span>
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: METADATA & SETUP */}
            {modalTab === "details" && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-slate-700 font-semibold uppercase tracking-wider text-[10px]">
                    Equipment / Check Sheet Title *
                  </label>
                  <Input
                    type="text"
                    required
                    placeholder="e.g. JH CheckSheet - Conveyor Dish Wash Machine"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-slate-700 font-semibold uppercase tracking-wider text-[10px]">
                      Checksheet Code *
                    </label>
                    <Input
                      type="text"
                      required
                      placeholder="e.g. CS-JH-25"
                      value={formData.code}
                      onChange={(e) =>
                        setFormData({ ...formData, code: e.target.value.toUpperCase() })
                      }
                      className="font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-700 font-semibold uppercase tracking-wider text-[10px]">
                      Frequency
                    </label>
                    <select
                      value={formData.frequency}
                      onChange={(e) => setFormData({ ...formData, frequency: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-900 text-xs focus:outline-none focus:border-indigo-600 focus:bg-white"
                    >
                      <option value="per_shift">Per Shift</option>
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                      <option value="monthly">Monthly</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-slate-700 font-semibold uppercase tracking-wider text-[10px]">
                      Department *
                    </label>
                    <select
                      value={formData.department}
                      onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                      required
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-900 text-xs focus:outline-none focus:border-indigo-600 focus:bg-white"
                    >
                      <option value="">Select Department</option>
                      {departments.map((d) => (
                        <option key={d._id} value={d._id}>
                          {d.name} ({d.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-700 font-semibold uppercase tracking-wider text-[10px]">
                      Category
                    </label>
                    <select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-900 text-xs focus:outline-none focus:border-indigo-600 focus:bg-white"
                    >
                      <option value="PNG Kitchen Equipment">PNG Kitchen Equipment</option>
                      <option value="Electrical Kitchen Equipment">Electrical Kitchen Equipment</option>
                      <option value="Cold Chain Monitoring">Cold Chain Monitoring</option>
                      <option value="Hygiene & Sanitation">Hygiene & Sanitation</option>
                      <option value="Bakery Operations">Bakery Operations</option>
                      <option value="General Operations">General Operations</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-slate-700 font-semibold uppercase tracking-wider text-[10px]">
                      Mandatory Photos Required
                    </label>
                    <Input
                      type="number"
                      min="0"
                      max="5"
                      value={formData.mandatoryPhotoCount}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          mandatoryPhotoCount: parseInt(e.target.value, 10) || 0,
                        })
                      }
                    />
                    <p className="text-[10px] text-slate-500">
                      Operator cannot submit until this many photos are attached.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-700 font-semibold uppercase tracking-wider text-[10px]">
                      SLA Target (Hours)
                    </label>
                    <Input
                      type="number"
                      min="1"
                      max="48"
                      value={formData.slaHours}
                      onChange={(e) =>
                        setFormData({ ...formData, slaHours: parseInt(e.target.value, 10) || 1 })
                      }
                    />
                    <p className="text-[10px] text-slate-500">
                      Allowed turnaround time from shift start.
                    </p>
                  </div>
                </div>

                {/* Allowed Shifts Selection */}
                {shifts.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <label className="text-slate-700 font-semibold uppercase tracking-wider text-[10px]">
                      Allowed Production Shifts
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {shifts.map((s) => {
                        const isChecked = formData.allowedShifts?.includes(s._id);
                        return (
                          <button
                            type="button"
                            key={s._id}
                            onClick={() => {
                              const current = formData.allowedShifts || [];
                              const updated = isChecked
                                ? current.filter((id) => id !== s._id)
                                : [...current, s._id];
                              setFormData({ ...formData, allowedShifts: updated });
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-mono transition flex items-center gap-1.5 cursor-pointer ${
                              isChecked
                                ? "bg-indigo-600 text-white shadow-xs font-bold"
                                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                            }`}
                          >
                            {isChecked && <Check className="w-3 h-3" />}
                            <span>{s.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </form>

          {/* DIALOG FOOTER */}
          <DialogFooter className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between flex-shrink-0">
            <div className="text-xs text-slate-500 flex items-center gap-2">
              <span className="font-semibold text-slate-700">
                {formData.fields.length} Inspection Point{formData.fields.length === 1 ? "" : "s"}
              </span>
              <span>•</span>
              <span className="font-mono text-[11px] text-indigo-700 font-semibold">
                {modalMode === "EDIT" ? `Editing ${formData.code}` : "New Template"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsModalOpen(false)}
                disabled={submitting}
                className="cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="checksheet-form"
                disabled={submitting}
                loading={submitting}
                className="bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer shadow-xs font-semibold"
              >
                {modalMode === "EDIT" ? "Save Changes & Points" : "Create Checksheet"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
