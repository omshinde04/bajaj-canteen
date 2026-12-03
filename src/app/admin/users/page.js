"use client";

import React, { useState, useEffect } from "react";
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
  Users,
  Shield,
  Plus,
  Search,
  UserCheck,
  UserX,
  Edit2,
  Trash2,
  RefreshCw,
  Building2,
  CalendarDays,
  Mail,
  Lock,
  Phone,
  KeyRound,
  CheckCircle2,
  XCircle,
  AlertCircle,
  X,
  Check,
  ShieldCheck,
} from "lucide-react";
import {
  OPERATOR_MODULES,
  OPERATOR_MODULE_KEYS,
  DEFAULT_ROLE_MODULES,
  resolveUserModules,
  isAdminRole,
} from "@/lib/roles";

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeRoleFilter, setActiveRoleFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    employeeId: "",
    name: "",
    email: "",
    password: "",
    roleId: "",
    departmentId: "",
    shiftId: "",
    phoneNumber: "",
    assignedModules: [],
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [usersRes, rolesRes, deptsRes, shiftsRes] = await Promise.all([
        fetch("/api/users").then((r) => r.json()),
        fetch("/api/roles").then((r) => r.json()),
        fetch("/api/departments").then((r) => r.json()),
        fetch("/api/shifts").then((r) => r.json()),
      ]);

      if (usersRes.success) setUsers(usersRes.users || []);
      if (rolesRes.success) setRoles(rolesRes.roles || []);
      if (deptsRes.success) setDepartments(deptsRes.departments || []);
      if (shiftsRes.success) setShifts(shiftsRes.shifts || []);
    } catch (err) {
      console.error("Failed to load users data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openCreateModal = () => {
    setEditingUser(null);
    const defaultRole = roles.find((r) => r.code === "OPERATOR") || roles[0];
    const defaultModules = defaultRole
      ? DEFAULT_ROLE_MODULES[defaultRole.code] || []
      : [];
    setFormData({
      employeeId: "",
      name: "",
      email: "",
      password: "",
      roleId: defaultRole?._id || "",
      departmentId: departments[0]?._id || "",
      shiftId: shifts[0]?._id || "",
      phoneNumber: "",
      assignedModules: [...defaultModules],
    });
    setError("");
    setModalOpen(true);
  };

  const openEditModal = (u) => {
    setEditingUser(u);
    setFormData({
      employeeId: u.employeeId,
      name: u.name,
      email: u.email,
      password: "",
      roleId: u.role?._id || "",
      departmentId: u.department?._id || "",
      shiftId: u.assignedShift?._id || "",
      phoneNumber: u.phoneNumber || "",
      assignedModules: resolveUserModules(u),
    });
    setError("");
    setModalOpen(true);
  };

  const handleRoleChange = (newRoleId) => {
    const matchedRole = roles.find((r) => r._id === newRoleId);
    const nextModules = matchedRole
      ? DEFAULT_ROLE_MODULES[matchedRole.code] || []
      : [];
    setFormData((prev) => ({
      ...prev,
      roleId: newRoleId,
      assignedModules: [...nextModules],
    }));
  };

  const toggleModulePermission = (moduleKey) => {
    setFormData((prev) => {
      const current = Array.isArray(prev.assignedModules) ? prev.assignedModules : [];
      const next = current.includes(moduleKey)
        ? current.filter((k) => k !== moduleKey)
        : [...current, moduleKey];
      return { ...prev, assignedModules: next };
    });
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setFormLoading(true);

    try {
      const url = editingUser ? `/api/users/${editingUser._id}` : "/api/users";
      const method = editingUser ? "PATCH" : "POST";

      const payload = {
        ...formData,
        departmentId: formData.departmentId || null,
        shiftId: formData.shiftId || null,
      };
      if (editingUser && !payload.password) {
        delete payload.password; // Don't overwrite password if left blank in edit
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save user");
      }

      setModalOpen(false);
      fetchData();
    } catch (err) {
      setError(err.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeactivate = async (id, name, isActive) => {
    const action = isActive ? "deactivate" : "reactivate";
    if (!confirm(`Are you sure you want to ${action} user "${name}"?`)) return;

    try {
      const res = await fetch(`/api/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Failed to ${action} user`);
      fetchData();
    } catch (err) {
      alert(err.message);
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.name?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase()) ||
      u.employeeId?.toLowerCase().includes(search.toLowerCase());

    const matchesRole =
      activeRoleFilter === "ALL"
        ? true
        : activeRoleFilter === "SUPER_ADMIN"
        ? isAdminRole(u)
        : !isAdminRole(u);

    return matchesSearch && matchesRole;
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [activeRoleFilter, search]);

  const totalPages = Math.ceil(filteredUsers.length / pageSize) || 1;
  const paginatedUsers = filteredUsers.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const getRoleBadge = (role) => {
    const code = typeof role === "string" ? role : role?.code;
    switch (code) {
      case "SUPER_ADMIN":
      case "ADMIN":
        return (
          <Badge variant="indigo" className="gap-1">
            <Shield className="w-2.5 h-2.5" /> Admin
          </Badge>
        );
      case "OPERATOR_1":
        return <Badge variant="secondary">Operator 1</Badge>;
      case "OPERATOR_2":
        return <Badge variant="secondary">Operator 2</Badge>;
      case "OPERATOR_3":
        return <Badge variant="secondary">Operator 3</Badge>;
      case "OT_SUPERVISOR":
        return <Badge variant="secondary">OT Supervisor</Badge>;
      case "OPERATOR":
      default:
        return (
          <Badge variant="secondary">
            {role?.name || "Operator"}
          </Badge>
        );
    }
  };

  const renderModuleChips = (u) => {
    if (isAdminRole(u)) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full">
          All Admin &amp; Floor Modules
        </span>
      );
    }
    const allowed = resolveUserModules(u);
    if (allowed.length === 0) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
          No Modules Assigned
        </span>
      );
    }
    return (
      <div className="flex flex-wrap gap-1 mt-1">
        {allowed.map((key) => {
          const mod = OPERATOR_MODULES.find((m) => m.key === key);
          return (
            <span
              key={key}
              className="text-[10px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded-md"
            >
              {mod?.shortLabel || key}
            </span>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-2 font-sans">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 border-b border-slate-200 pb-4 sm:pb-5">
        <div>
          <h1 className="text-xl md:text-2xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-navy text-white flex items-center justify-center shrink-0 shadow-xs">
              <Users className="w-5 h-5" />
            </span>
            <span>User Access Management</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage Admin, Operator, and OT Supervisor accounts and department access.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="default"
            onClick={fetchData}
            disabled={loading}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-indigo-600" : ""}`} />
            <span>Refresh</span>
          </Button>

          <Button
            variant="default"
            size="default"
            onClick={openCreateModal}
          >
            <Plus className="w-3.5 h-3.5 text-white" />
            <span>Add Staff Member</span>
          </Button>
        </div>
      </div>

      {/* Role Filter Tabs (Only Admin & Operator as per Handwritten Specification) */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200 pb-3 [scrollbar-width:none]">
        {[
          { key: "ALL", label: "All Users", count: users.length },
          { key: "SUPER_ADMIN", label: "Admin Accounts", count: users.filter((u) => isAdminRole(u)).length },
          { key: "OPERATOR", label: "Operator Accounts", count: users.filter((u) => !isAdminRole(u)).length },
        ].map((tab) => {
          const isActive = activeRoleFilter === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveRoleFilter(tab.key)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium shrink-0 flex items-center gap-2 transition-all cursor-pointer ${
                isActive
                  ? "bg-indigo-600 text-white font-semibold shadow-xs"
                  : "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-slate-200"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                  isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search Bar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center justify-between gap-3 shadow-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or employee ID..."
            className="pl-9 pr-8"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full hover:bg-slate-100"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <span className="text-xs text-slate-500 hidden sm:inline">
          Showing {filteredUsers.length} staff profiles
        </span>
      </div>

      {/* Mobile Native Card List (< lg) */}
      <div className="lg:hidden space-y-2.5">
        {loading ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-6 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Spinner size="sm" />
            <span>Loading staff directory...</span>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-xs text-slate-400">
            No users found matching your search.
          </div>
        ) : (
          paginatedUsers.map((u) => (
            <div
              key={u._id}
              className="rounded-2xl bg-white border border-slate-200 p-3.5 space-y-2.5 shadow-2xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">{u.name}</div>
                  <div className="text-[11px] font-mono text-brand">{u.employeeId}</div>
                  <div className="text-xs text-slate-500 truncate mt-0.5">{u.email}</div>
                </div>
                {u.isActive ? (
                  <Badge variant="success">Active</Badge>
                ) : (
                  <Badge variant="secondary">Inactive</Badge>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 gap-2">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    {getRoleBadge(u.role)}
                    <span className="text-[11px] text-slate-500 truncate">
                      {u.department?.name || "All Departments"}
                    </span>
                  </div>
                  {renderModuleChips(u)}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEditModal(u)}
                    className="h-8 px-2.5"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDeactivate(u._id, u.name, u.isActive)}
                    className={`h-8 w-8 ${
                      u.isActive ? "text-rose-600 hover:bg-rose-50" : "text-emerald-600 hover:bg-emerald-50"
                    }`}
                  >
                    {u.isActive ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                  </Button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Staff Table (Desktop >= lg) */}
      <div className="hidden lg:block rounded-2xl bg-white border border-slate-200 overflow-x-auto shadow-xs">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Staff Name & ID</TableHead>
              <TableHead>Corporate Email</TableHead>
              <TableHead>Assigned Role</TableHead>
              <TableHead>Department & Shift</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-slate-400">
                  <div className="flex items-center justify-center gap-2">
                    <Spinner size="sm" />
                    <span>Loading staff directory...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : filteredUsers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-slate-400">
                  No users found matching your search.
                </TableCell>
              </TableRow>
            ) : (
              paginatedUsers.map((u) => (
                <TableRow key={u._id}>
                  <TableCell>
                    <div className="font-semibold text-slate-900">{u.name}</div>
                    <div className="text-[10px] font-mono text-indigo-600 mt-0.5">{u.employeeId}</div>
                  </TableCell>

                  <TableCell className="font-mono text-[11px] text-slate-600">
                    {u.email}
                  </TableCell>

                  <TableCell>
                    <div>{getRoleBadge(u.role)}</div>
                    {renderModuleChips(u)}
                  </TableCell>

                  <TableCell>
                    <div className="text-slate-800 font-medium">{u.department?.name || "All Departments"}</div>
                    <div className="text-[10px] text-slate-500">{u.assignedShift?.name || "Flexible"}</div>
                  </TableCell>

                  <TableCell>
                    {u.isActive ? (
                      <Badge variant="success">
                        <CheckCircle2 className="w-3 h-3" /> Active
                      </Badge>
                    ) : (
                      <Badge variant="secondary">
                        <XCircle className="w-3 h-3" /> Deactivated
                      </Badge>
                    )}
                  </TableCell>

                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditModal(u)}
                        title="Edit Profile"
                        className="h-8 w-8 text-slate-400 hover:text-slate-700"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeactivate(u._id, u.name, u.isActive)}
                        title={u.isActive ? "Deactivate User" : "Reactivate User"}
                        className={`h-8 w-8 ${
                          u.isActive
                            ? "text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            : "text-slate-400 hover:text-emerald-600 hover:bg-emerald-50"
                        }`}
                      >
                        {u.isActive ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {/* Dynamic Shadcn Pagination Controls */}
        <div className="p-4 border-t border-slate-100">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filteredUsers.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize);
              setCurrentPage(1);
            }}
            pageSizeOptions={[10, 20, 50]}
          />
        </div>
      </div>

      {/* Shadcn Dialog: Create / Edit Staff Member */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent onClose={() => setModalOpen(false)}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600" />
              <span>{editingUser ? "Edit Staff Member" : "Add New Staff Member"}</span>
            </DialogTitle>
          </DialogHeader>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block">
                  Employee ID *
                </label>
                <Input
                  type="text"
                  required
                  value={formData.employeeId}
                  onChange={(e) => setFormData({ ...formData, employeeId: e.target.value.toUpperCase() })}
                  placeholder="e.g. BAJAJ-140"
                  disabled={!!editingUser}
                  className="font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block">
                  Full Name *
                </label>
                <Input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Rajesh Sharma"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block">
                  Corporate / Outlook Email Address *
                </label>
                <span className="text-[10px] text-brand font-medium">Used for login &amp; OTP</span>
              </div>
              <Input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="name@bajajauto.co.in or @outlook.com"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block">
                {editingUser ? "Change Password (leave empty to keep current)" : "Password *"}
              </label>
              <Input
                type="password"
                autoComplete="new-password"
                required={!editingUser}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="••••••••••••"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block">
                  Role *
                </label>
                <select
                  value={formData.roleId}
                  onChange={(e) => handleRoleChange(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-2.5 text-xs text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
                >
                  {roles.map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.code === "SUPER_ADMIN" ? "Admin (Super Admin)" : r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block">
                  Department
                </label>
                <select
                  value={formData.departmentId}
                  onChange={(e) => setFormData({ ...formData, departmentId: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-2.5 text-xs text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
                >
                  <option value="">None / All</option>
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block">
                  Shift
                </label>
                <select
                  value={formData.shiftId}
                  onChange={(e) => setFormData({ ...formData, shiftId: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-2.5 text-xs text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
                >
                  <option value="">None / Flexible</option>
                  {shifts.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Workspace Module Permissions (RBAC) */}
            {(() => {
              const selectedRole = roles.find((r) => r._id === formData.roleId);
              const selectedIsAdmin = isAdminRole(selectedRole?.code);
              const activeSet = new Set(formData.assignedModules || []);

              return (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-800">
                        Workspace Module Permissions
                      </span>
                    </div>
                    {!selectedIsAdmin && (
                      <div className="flex items-center gap-2 text-[10px] font-semibold">
                        <button
                          type="button"
                          onClick={() =>
                            setFormData((prev) => ({ ...prev, assignedModules: [...OPERATOR_MODULE_KEYS] }))
                          }
                          className="text-indigo-600 hover:underline cursor-pointer"
                        >
                          Grant All
                        </button>
                        <span className="text-slate-300">|</span>
                        <button
                          type="button"
                          onClick={() => setFormData((prev) => ({ ...prev, assignedModules: [] }))}
                          className="text-slate-500 hover:text-rose-600 hover:underline cursor-pointer"
                        >
                          Clear All
                        </button>
                      </div>
                    )}
                  </div>

                  {selectedIsAdmin ? (
                    <p className="text-[11px] text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg px-2.5 py-2">
                      Administrators automatically control all Admin console &amp; Floor Operations modules.
                    </p>
                  ) : (
                    <>
                      <p className="text-[11px] text-slate-500 leading-snug">
                        Select the exact module(s) this staff member can see and operate. Unchecked modules stay hidden &amp; blocked.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {OPERATOR_MODULES.map((mod) => {
                          const checked = activeSet.has(mod.key);
                          return (
                            <button
                              key={mod.key}
                              type="button"
                              onClick={() => toggleModulePermission(mod.key)}
                              className={`flex items-start gap-2.5 p-2 rounded-lg border text-left transition cursor-pointer ${
                                checked
                                  ? "bg-white border-indigo-500 ring-1 ring-indigo-500/20"
                                  : "bg-white/70 border-slate-200 hover:border-slate-300"
                              }`}
                            >
                              <span
                                className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                                  checked
                                    ? "bg-indigo-600 border-indigo-600 text-white"
                                    : "bg-white border-slate-300"
                                }`}
                              >
                                {checked && <Check className="w-3 h-3" />}
                              </span>
                              <span className="min-w-0">
                                <span className="block text-xs font-bold text-slate-900 leading-tight">
                                  {mod.label}
                                </span>
                                <span className="block text-[10px] text-slate-500 leading-tight mt-0.5">
                                  {mod.description}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              );
            })()}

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
                {formLoading ? "Saving..." : editingUser ? "Update Profile" : "Create User"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
