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
  ChevronDown,
  ClipboardCheck,
  Tag,
} from "lucide-react";
import { getISTDateStr } from "@/lib/ist-date";
import { useISTDateState } from "@/hooks/useIstDate";
import { DateFilterControl, HistoricalDateBanner } from "@/components/DateFilterControl";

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

  const {
    selectedDate,
    setSelectedDate,
    todayStr,
    yesterdayStr,
    goToToday,
  } = useISTDateState();

  const [activeTab, setActiveTab] = useState("master"); // "master" (CRUD) or "status" (Fill-up vs Pending)
  const [checkSheets, setCheckSheets] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [submissions, setSubmissions] = useState([]);

  // Category Management & Inline Creation State
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [showInlineCategoryAdd, setShowInlineCategoryAdd] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [categorySubmitting, setCategorySubmitting] = useState(false);
  const [categoryError, setCategoryError] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [editingCategoryName, setEditingCategoryName] = useState("");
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
    area: "",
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

      const targetDate = selectedDate || getISTDateStr();
      const [csRes, deptRes, shiftRes, catRes, subRes] = await Promise.all([
        fetch(`/api/checksheets?${query.toString()}`, { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/departments", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/shifts", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/checksheet-categories", { cache: "no-store" }).then((r) => r.json()),
        fetch(`/api/submissions?date=${encodeURIComponent(targetDate)}&limit=200`, { cache: "no-store" }).then((r) => r.json()),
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
      if (catRes.success) {
        setCategories(catRes.categories || []);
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
    if (selectedDate) {
      fetchData(currentPage, pageSize, debouncedSearch);
    }
  }, [currentPage, pageSize, selectedDept, selectedFrequency, debouncedSearch, selectedDate]);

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
    setShowInlineCategoryAdd(false);
    setNewCategoryName("");
    setCategoryError("");
    setFormData({
      title: "",
      code: "",
      category: categories[0]?.name || "",
      department: departments[0]?._id || "",
      area: "",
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
    setShowInlineCategoryAdd(false);
    setNewCategoryName("");
    setCategoryError("");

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
      category: cs.category || categories[0]?.name || "",
      department: deptId,
      area: cs.area || "",
      allowedShifts: shiftIds,
      frequency: cs.frequency || "daily",
      mandatoryPhotoCount: cs.mandatoryPhotoCount !== undefined ? cs.mandatoryPhotoCount : 1,
      slaHours: cs.slaHours || 2,
      fields: initialFields,
    });
    setIsModalOpen(true);
  };

  // --- Dynamic Category Handlers ---
  const handleCreateCategory = async (nameInput, { selectInForm = false } = {}) => {
    const trimmed = (nameInput || "").trim();
    if (trimmed.length < 2) {
      setCategoryError("Category name must be at least 2 characters.");
      return;
    }
    setCategorySubmitting(true);
    setCategoryError("");
    try {
      const res = await fetch("/api/checksheet-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to add category");

      const refreshRes = await fetch("/api/checksheet-categories", { cache: "no-store" }).then((r) =>
        r.json()
      );
      if (refreshRes.success) {
        setCategories(refreshRes.categories || []);
      }

      if (selectInForm && json.category?.name) {
        setFormData((prev) => ({ ...prev, category: json.category.name }));
        setShowInlineCategoryAdd(false);
      }
      setNewCategoryName("");
    } catch (err) {
      setCategoryError(err.message);
    } finally {
      setCategorySubmitting(false);
    }
  };

  const handleRenameCategory = async (catId) => {
    const trimmed = editingCategoryName.trim();
    if (trimmed.length < 2) {
      setCategoryError("Category name must be at least 2 characters.");
      return;
    }
    setCategorySubmitting(true);
    setCategoryError("");
    try {
      const res = await fetch(`/api/checksheet-categories/${catId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update category");

      setEditingCategoryId(null);
      setEditingCategoryName("");
      fetchData(currentPage, pageSize, debouncedSearch);
    } catch (err) {
      setCategoryError(err.message);
    } finally {
      setCategorySubmitting(false);
    }
  };

  const handleDeleteCategory = async (cat) => {
    if (!confirm(`Remove category "${cat.name}" from selection list?`)) return;
    setCategorySubmitting(true);
    setCategoryError("");
    try {
      const res = await fetch(`/api/checksheet-categories/${cat._id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete category");
      const refreshRes = await fetch("/api/checksheet-categories", { cache: "no-store" }).then((r) =>
        r.json()
      );
      if (refreshRes.success) {
        setCategories(refreshRes.categories || []);
      }
    } catch (err) {
      setCategoryError(err.message);
    } finally {
      setCategorySubmitting(false);
    }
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
        area: (formData.area || "").trim(),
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

  const filledChecksheetCount = checkSheets.filter((cs) =>
    submissions.some(
      (s) =>
        s.checkSheet?._id === cs._id ||
        s.checkSheet === cs._id ||
        s.checkSheet?.code === cs.code
    )
  ).length;
  const pendingChecksheetCount = Math.max(0, checkSheets.length - filledChecksheetCount);

  return (
    <div className="space-y-4 sm:space-y-5 w-full min-w-0 max-w-7xl mx-auto pb-2 font-sans">
      {/* HEADER */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 pb-3.5 sm:pb-5">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-navy text-white flex items-center justify-center shrink-0 shadow-xs">
            <ClipboardCheck className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 truncate">
                Checksheets
              </h1>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200/70 text-slate-700 tabular-nums shrink-0">
                {pagination.total || checkSheets.length}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 hidden sm:block">
              Manage {pagination.total || checkSheets.length} inspection templates, points, tolerances &amp; live fill-up status.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setCategoryError("");
              setNewCategoryName("");
              setEditingCategoryId(null);
              setIsCategoryModalOpen(true);
            }}
            className="cursor-pointer h-9 px-3 rounded-xl border-slate-200 bg-white text-slate-700"
            title="Manage Checksheet Categories"
          >
            <Tag className="w-3.5 h-3.5 text-brand shrink-0" />
            <span className="hidden sm:inline">Categories ({categories.length})</span>
          </Button>

          <Button
            variant="default"
            size="sm"
            onClick={handleOpenCreateModal}
            className="cursor-pointer bg-brand hover:bg-primary-hover text-white shadow-xs h-9 px-3 sm:px-4 rounded-xl"
          >
            <Plus className="w-4 h-4 text-white shrink-0" />
            <span className="sm:hidden">New</span>
            <span className="hidden sm:inline">Add Checksheet</span>
          </Button>

          <Button
            variant="outline"
            size="icon"
            onClick={() => fetchData(currentPage, pageSize, debouncedSearch)}
            disabled={loading}
            title="Refresh"
            className="cursor-pointer h-9 w-9 rounded-xl border-slate-200 bg-white shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-brand" : "text-slate-600"}`} />
          </Button>
        </div>
      </div>

      {/* NATIVE IOS / ANDROID SEGMENTED CONTROL + DAILY STATUS DATE FILTER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="bg-slate-200/75 p-1 rounded-xl grid grid-cols-2 sm:inline-grid sm:w-auto gap-1">
          <button
            onClick={() => setActiveTab("master")}
            className={`flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg text-xs transition cursor-pointer whitespace-nowrap ${
              activeTab === "master"
                ? "bg-white text-slate-900 font-bold shadow-xs"
                : "text-slate-600 hover:text-slate-900 font-medium"
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-brand shrink-0" />
            <span>Templates ({pagination.total || checkSheets.length})</span>
          </button>

          <button
            onClick={() => setActiveTab("status")}
            className={`flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg text-xs transition cursor-pointer whitespace-nowrap ${
              activeTab === "status"
                ? "bg-white text-slate-900 font-bold shadow-xs"
                : "text-slate-600 hover:text-slate-900 font-medium"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Daily Status</span>
          </button>
        </div>

        {activeTab === "status" && (
          <DateFilterControl
            selectedDate={selectedDate}
            todayStr={todayStr}
            yesterdayStr={yesterdayStr}
            onDateChange={setSelectedDate}
          />
        )}
      </div>

      {activeTab === "status" && (
        <HistoricalDateBanner
          selectedDate={selectedDate}
          todayStr={todayStr}
          onBackToToday={goToToday}
        />
      )}

      {/* COMPACT MOBILE-NATIVE SEARCH & 2-COL FILTER STRIP */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-3 sm:p-4 shadow-2xs space-y-2.5 sm:space-y-0 sm:grid sm:grid-cols-12 sm:gap-3">
        <form onSubmit={handleSearchSubmit} className="relative sm:col-span-6">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search equipment or code..."
            className="w-full h-10 bg-slate-100/80 border border-slate-200/80 rounded-xl pl-9 pr-8 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-brand focus:ring-2 focus:ring-brand/15 transition"
          />
          {search && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 rounded-full hover:bg-slate-200/70 cursor-pointer"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>

        <div className="grid grid-cols-2 gap-2 sm:col-span-6">
          <div className="relative min-w-0">
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="w-full h-10 appearance-none bg-slate-100/80 border border-slate-200/80 rounded-xl pl-3 pr-8 text-xs font-medium text-slate-800 focus:outline-none focus:bg-white focus:border-brand focus:ring-2 focus:ring-brand/15 transition truncate cursor-pointer"
            >
              <option value="">All Depts</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="relative min-w-0">
            <select
              value={selectedFrequency}
              onChange={(e) => setSelectedFrequency(e.target.value)}
              className="w-full h-10 appearance-none bg-slate-100/80 border border-slate-200/80 rounded-xl pl-3 pr-8 text-xs font-medium text-slate-800 focus:outline-none focus:bg-white focus:border-brand focus:ring-2 focus:ring-brand/15 transition cursor-pointer"
            >
              <option value="">All Freq.</option>
              <option value="daily">Daily</option>
              <option value="per_shift">Per Shift</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* ACTIVE SEARCH PILL */}
      {debouncedSearch && (
        <div className="flex items-center justify-between bg-blue-50/70 border border-blue-200/70 px-3.5 py-2 rounded-xl text-xs text-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Search className="w-3.5 h-3.5 text-brand shrink-0" />
            <span className="truncate">
              Results for <strong>&quot;{debouncedSearch}&quot;</strong> ({pagination.total})
            </span>
          </div>
          <button
            onClick={handleClearSearch}
            className="text-xs font-semibold text-brand hover:underline cursor-pointer flex items-center gap-1 shrink-0 ml-2"
          >
            <X className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      )}

      {/* VIEW 1: CHECKSHEETS TEMPLATES */}
      {activeTab === "master" ? (
        <div className="space-y-3.5">
          {/* Mobile Grouped Native App List (< lg ONLY) */}
          <div className="lg:hidden">
            {loading ? (
              <div className="rounded-2xl bg-white border border-slate-200/90 p-6">
                <LoaderBlock text="Loading checksheets..." />
              </div>
            ) : checkSheets.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200/90 p-8 text-center space-y-2">
                <FileSpreadsheet className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="text-xs font-semibold text-slate-700">No Checksheets Found</div>
                {debouncedSearch && (
                  <Button variant="outline" size="sm" onClick={handleClearSearch}>
                    Clear Search
                  </Button>
                )}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200/90 divide-y divide-slate-100 overflow-hidden shadow-2xs">
                {checkSheets.map((cs) => {
                  const needsPhoto = cs.mandatoryPhotoCount > 0;
                  return (
                    <div
                      key={cs._id}
                      className="p-3.5 flex items-center gap-3 active:bg-slate-50/80 transition"
                    >
                      {/* Semantic Icon Badge */}
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(cs)}
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 cursor-pointer ${
                          needsPhoto
                            ? "bg-blue-50 text-brand border border-blue-100"
                            : "bg-slate-100 text-slate-600 border border-slate-200/60"
                        }`}
                        aria-label={`Open ${cs.title}`}
                      >
                        {needsPhoto ? (
                          <Camera className="w-4 h-4" />
                        ) : (
                          <ListChecks className="w-4 h-4" />
                        )}
                      </button>

                      {/* Core Info */}
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(cs)}
                        className="min-w-0 flex-1 text-left space-y-1 cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-mono font-bold text-brand truncate">
                            {cs.code}
                          </span>
                          <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 shrink-0">
                            {cs.frequency?.replace("_", " ")}
                          </span>
                        </div>
                        <div className="text-sm font-bold text-slate-900 leading-snug line-clamp-2">
                          {cs.title}
                        </div>
                        <div className="flex items-center gap-2.5 text-[11px] text-slate-500 flex-wrap">
                          <span className="truncate max-w-[140px]">
                            {cs.department?.name || "Canteen Kitchen"}
                          </span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <ListChecks className="w-3 h-3 text-slate-400" />
                            {cs.fields?.length || 0} pts
                          </span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3 h-3 text-slate-400" />
                            {cs.slaHours}h
                          </span>
                        </div>
                      </button>

                      {/* Clean Compact Touch Actions */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(cs)}
                          title="Edit Checksheet"
                          className="w-9 h-9 rounded-xl bg-slate-100/90 hover:bg-blue-50 text-slate-700 hover:text-brand active:scale-95 flex items-center justify-center transition cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCheckSheet(cs._id, cs.title)}
                          title="Delete Checksheet"
                          className="w-9 h-9 rounded-xl bg-rose-50/80 hover:bg-rose-100 text-rose-600 active:scale-95 flex items-center justify-center transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Desktop Table (>= lg ONLY) */}
          <div className="hidden lg:block rounded-2xl bg-white border border-slate-200 overflow-x-auto shadow-xs">
            {loading ? (
              <LoaderBlock text="Loading check sheet records..." />
            ) : checkSheets.length === 0 ? (
              <div className="p-12 text-center text-xs text-slate-500 space-y-3">
                <FileSpreadsheet className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="font-semibold text-slate-700">No Check Sheets Found</div>
                <p className="max-w-xs mx-auto text-[11px] text-slate-500">
                  {debouncedSearch
                    ? `No checksheets matched "${debouncedSearch}". Try another search or clear the filter.`
                    : 'Click "Add Checksheet" above to configure a new operational sheet.'}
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
                      <TableCell className="font-mono text-xs text-brand font-bold">
                        {cs.code}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">{cs.title}</span>
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                            <ListChecks className="w-3 h-3 text-brand" />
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
                          <span className="inline-flex items-center gap-1 text-[11px] text-brand font-semibold">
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
                            className="h-8 w-8 text-slate-500 hover:text-brand hover:bg-blue-50 cursor-pointer"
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
          </div>

          {/* Unified Clean Pagination */}
          {!loading && checkSheets.length > 0 && (
            <Pagination
              currentPage={currentPage}
              totalPages={pagination.totalPages || 1}
              totalItems={pagination.total || checkSheets.length}
              pageSize={pageSize}
              onPageChange={handlePageChange}
              onPageSizeChange={handlePageSizeChange}
            />
          )}
        </div>
      ) : (
        /* VIEW 2: DAILY FILL-UP STATUS */
        <div className="space-y-4">
          {/* 2-Column Status KPI Strip */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
            <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 sm:p-4 shadow-2xs space-y-1">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Filled Today
                </span>
                <span className="w-7 h-7 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </span>
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-emerald-700 font-mono tabular-nums">
                {filledChecksheetCount}
                <span className="text-xs font-normal text-slate-500 ml-1">
                  / {checkSheets.length}
                </span>
              </div>
              <div className="text-[11px] text-slate-500">On current page</div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 sm:p-4 shadow-2xs space-y-1">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                  Pending
                </span>
                <span className="w-7 h-7 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </span>
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-amber-700 font-mono tabular-nums">
                {pendingChecksheetCount}
              </div>
              <div className="text-[11px] text-slate-500">Awaiting operator sign-off</div>
            </div>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <h3 className="font-bold text-slate-900 text-sm">Today&apos;s Real-Time Status</h3>
              </div>
              <span className="text-[11px] text-slate-500 font-mono">
                {checkSheets.length} shown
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
              <div className="divide-y divide-slate-100 md:divide-y-0 md:grid md:grid-cols-2 md:gap-3">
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
                      className="py-3 md:p-3.5 md:rounded-xl md:bg-slate-50/70 md:border md:border-slate-200 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            isFilled
                              ? "bg-emerald-50 text-emerald-600 border border-emerald-100"
                              : "bg-amber-50 text-amber-600 border border-amber-100"
                          }`}
                        >
                          {isFilled ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : (
                            <Clock className="w-4 h-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                            {cs.title}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            <span className="font-mono font-semibold text-brand">{cs.code}</span> •{" "}
                            {cs.department?.name || "Canteen Kitchen"} • {cs.fields?.length || 0} pts
                          </div>
                        </div>
                      </div>
                      {isFilled ? (
                        <Badge variant="success" className="px-2.5 py-1 text-[11px] shrink-0 gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Filled</span>
                        </Badge>
                      ) : (
                        <Badge variant="warning" className="px-2.5 py-1 text-[11px] shrink-0 gap-1">
                          <Clock className="w-3 h-3" />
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
          className="max-w-4xl w-full sm:w-[95vw] max-h-[92dvh] flex flex-col p-0 overflow-hidden bg-white shadow-2xl border border-slate-200"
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
                              <option value="boolean">Yes / NA Toggle</option>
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
                                In Range = Yes • Out of Range = Alert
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

                <div className="space-y-1">
                  <label className="text-slate-700 font-semibold uppercase tracking-wider text-[10px]">
                    Area / Zone (Optional — Shown in Checklist Execution Report)
                  </label>
                  <Input
                    type="text"
                    placeholder="e.g. Oil coolant room / Tea Room / All Washrooms"
                    value={formData.area || ""}
                    onChange={(e) => setFormData({ ...formData, area: e.target.value })}
                  />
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

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-slate-700 font-semibold uppercase tracking-wider text-[10px]">
                        Category *
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setCategoryError("");
                          setShowInlineCategoryAdd((prev) => !prev);
                        }}
                        className="text-[11px] font-bold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{showInlineCategoryAdd ? "Close" : "Add New Category"}</span>
                      </button>
                    </div>

                    {showInlineCategoryAdd && (
                      <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2">
                        <div className="flex items-center gap-1.5">
                          <Input
                            type="text"
                            placeholder="e.g. Housekeeping & Deep Clean"
                            value={newCategoryName}
                            onChange={(e) => setNewCategoryName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleCreateCategory(newCategoryName, { selectInForm: true });
                              }
                            }}
                            className="h-8 text-xs bg-white"
                          />
                          <Button
                            type="button"
                            size="sm"
                            disabled={categorySubmitting}
                            onClick={() =>
                              handleCreateCategory(newCategoryName, { selectInForm: true })
                            }
                            className="h-8 px-3 text-xs bg-indigo-600 hover:bg-indigo-700 text-white shrink-0 cursor-pointer"
                          >
                            {categorySubmitting ? "Adding..." : "Add"}
                          </Button>
                        </div>
                        {categoryError && (
                          <p className="text-[10px] text-rose-600 font-medium">{categoryError}</p>
                        )}
                      </div>
                    )}

                    <select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      required
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-900 text-xs focus:outline-none focus:border-indigo-600 focus:bg-white"
                    >
                      {categories.length === 0 && !formData.category && (
                        <option value="">Add a category first...</option>
                      )}
                      {formData.category &&
                        !categories.some(
                          (c) => c.name.toLowerCase() === formData.category.toLowerCase()
                        ) && <option value={formData.category}>{formData.category}</option>}
                      {categories.map((cat) => (
                        <option key={cat._id} value={cat.name}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-slate-700 font-semibold uppercase tracking-wider text-[10px]">
                    Area / Zone (Optional — Shown in Checklist Execution Report)
                  </label>
                  <Input
                    type="text"
                    placeholder="e.g. Oil coolant room / Tea Room / All Washrooms"
                    value={formData.area || ""}
                    onChange={(e) => setFormData({ ...formData, area: e.target.value })}
                  />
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

      {/* DIALOG: MANAGE DYNAMIC CHECKSHEET CATEGORIES */}
      <Dialog open={isCategoryModalOpen} onOpenChange={setIsCategoryModalOpen}>
        <DialogContent onClose={() => setIsCategoryModalOpen(false)} className="max-w-lg w-full sm:w-[95vw]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-brand" />
              <span>Manage Checksheet Categories</span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Input
                type="text"
                placeholder="New category name (e.g. Housekeeping & Hygiene)..."
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleCreateCategory(newCategoryName);
                  }
                }}
                className="text-xs"
              />
              <Button
                type="button"
                size="sm"
                disabled={categorySubmitting}
                onClick={() => handleCreateCategory(newCategoryName)}
                className="bg-brand hover:bg-primary-hover text-white shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </Button>
            </div>

            {categoryError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-700">
                {categoryError}
              </div>
            )}

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white">
              {categories.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No categories added yet. Create your first category above.
                </div>
              ) : (
                categories.map((cat) => {
                  const isEditing = editingCategoryId === cat._id;
                  return (
                    <div
                      key={cat._id}
                      className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      {isEditing ? (
                        <div className="flex items-center gap-1.5 flex-1">
                          <Input
                            type="text"
                            value={editingCategoryName}
                            onChange={(e) => setEditingCategoryName(e.target.value)}
                            className="h-8 text-xs"
                          />
                          <Button
                            type="button"
                            size="sm"
                            disabled={categorySubmitting}
                            onClick={() => handleRenameCategory(cat._id)}
                            className="h-8 px-2.5 text-xs bg-indigo-600 text-white"
                          >
                            Save
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingCategoryId(null);
                              setEditingCategoryName("");
                            }}
                            className="h-8 px-2 text-xs"
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <>
                          <span className="font-semibold text-slate-800 truncate">{cat.name}</span>
                          {cat.isManaged && (
                            <div className="flex items-center gap-1 shrink-0">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  setEditingCategoryId(cat._id);
                                  setEditingCategoryName(cat.name);
                                }}
                                title="Rename Category"
                                className="h-7 w-7 text-slate-400 hover:text-indigo-600"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                disabled={categorySubmitting}
                                onClick={() => handleDeleteCategory(cat)}
                                title="Remove Category"
                                className="h-7 w-7 text-slate-400 hover:text-rose-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsCategoryModalOpen(false)}
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
