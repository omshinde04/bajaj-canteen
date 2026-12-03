import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import "@/models";
import User from "@/models/User";
import { hashPassword } from "@/lib/auth";
import { requirePermission } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import cache from "@/lib/cache";
import Role from "@/models/Role";
import { OPERATOR_MODULE_KEYS, sanitizeModuleList, isAdminRole } from "@/lib/roles";

const updateUserSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email("Valid corporate email required").optional(),
  roleId: z.string().optional(),
  departmentId: z.string().optional().nullable(),
  shiftId: z.string().optional().nullable(),
  phoneNumber: z.string().optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(6).optional(),
  assignedModules: z.array(z.string()).optional(),
});

export const PATCH = requirePermission("manage_users")(async (req, { params, user }) => {
  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = updateUserSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 400 }
      );
    }

    await connectDB();

    const targetUser = await User.findById(id).populate("role");
    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Protected Account Defense: Prevent self-deactivation or demoting primary super admin
    if (user._id?.toString() === id.toString() && parsed.data.isActive === false) {
      return NextResponse.json({ error: "Forbidden: You cannot deactivate your own active administrative account." }, { status: 400 });
    }
    if (targetUser.role?.code === "SUPER_ADMIN" && parsed.data.roleId && user.role?.code !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Forbidden: Only a Super Administrator can modify another Super Admin account." }, { status: 403 });
    }

    const updatePayload = { ...parsed.data };
    if (updatePayload.email) {
      const normalizedEmail = updatePayload.email.toLowerCase().trim();
      const duplicate = await User.findOne({ email: normalizedEmail, _id: { $ne: id } });
      if (duplicate) {
        return NextResponse.json({ error: "Another user already uses this email address." }, { status: 409 });
      }
      updatePayload.email = normalizedEmail;
    }
    if (updatePayload.roleId) {
      updatePayload.role = updatePayload.roleId;
      delete updatePayload.roleId;
    }
    if (updatePayload.departmentId !== undefined) {
      updatePayload.department = updatePayload.departmentId ? updatePayload.departmentId : null;
      delete updatePayload.departmentId;
    }
    if (updatePayload.shiftId !== undefined) {
      updatePayload.assignedShift = updatePayload.shiftId ? updatePayload.shiftId : null;
      delete updatePayload.shiftId;
    }
    if (updatePayload.assignedModules !== undefined) {
      let nextRoleCode = targetUser.role?.code;
      if (updatePayload.role) {
        const nextRoleDoc = await Role.findById(updatePayload.role).lean();
        nextRoleCode = nextRoleDoc?.code || nextRoleCode;
      }
      updatePayload.assignedModules = isAdminRole(nextRoleCode)
        ? [...OPERATOR_MODULE_KEYS]
        : sanitizeModuleList(updatePayload.assignedModules);
    }
    if (updatePayload.password) {
      updatePayload.password = await hashPassword(updatePayload.password);
    }

    const updated = await User.findByIdAndUpdate(id, updatePayload, { new: true })
      .populate("role")
      .populate("department")
      .populate("assignedShift");

    if (!updated) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    await cache.del(`user:session:${id}`);

    await recordAuditLog({
      actor: user._id,
      actorEmail: user.email,
      actorName: user.name,
      actorRole: user.role?.code,
      action: "USER_UPDATED",
      module: "Users",
      targetId: id,
      targetType: "User",
      description: `User ${updated.name} updated by ${user.name}`,
      req,
    });

    return NextResponse.json({ success: true, user: updated });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
});

export const DELETE = requirePermission("manage_users")(async (req, { params, user }) => {
  try {
    const { id } = await params;

    // Prevent self-deletion
    if (user._id?.toString() === id.toString()) {
      return NextResponse.json({ error: "Forbidden: You cannot delete or deactivate your own account." }, { status: 400 });
    }

    await connectDB();

    const targetUser = await User.findById(id).populate("role");
    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Protect Super Admin from being deleted
    if (targetUser.role?.code === "SUPER_ADMIN") {
      return NextResponse.json({ error: "Forbidden: The root Super Administrator account cannot be deleted or deactivated." }, { status: 403 });
    }

    // Toggle active status or soft delete
    const updated = await User.findByIdAndUpdate(id, { isActive: false }, { new: true });
    if (!updated) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    await cache.del(`user:session:${id}`);

    await recordAuditLog({
      actor: user._id,
      actorEmail: user.email,
      actorName: user.name,
      actorRole: user.role?.code,
      action: "USER_DEACTIVATED",
      module: "Users",
      targetId: id,
      targetType: "User",
      description: `User ${updated.name} deactivated by ${user.name}`,
      req,
    });

    return NextResponse.json({ success: true, message: "User account deactivated" });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
});
