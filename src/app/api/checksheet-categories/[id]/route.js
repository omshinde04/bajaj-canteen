import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import CheckSheetCategory from "@/models/CheckSheetCategory";
import CheckSheet from "@/models/CheckSheet";
import { requirePermission } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import cache from "@/lib/cache";
import { createApiContext, apiSuccess, handleApiException } from "@/lib/api-handler";

const updateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Category name must be at least 2 characters")
    .max(80, "Category name must be 80 characters or fewer"),
});

export const PATCH = requirePermission("manage_checksheets")(async (req, { params, user }) => {
  const ctx = createApiContext("/api/checksheet-categories/[id]", "PATCH", user);
  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues?.[0]?.message || "Invalid category name" },
        { status: 400 }
      );
    }

    await connectDB();
    const current = await CheckSheetCategory.findById(id);
    if (!current || !current.isActive) {
      return NextResponse.json({ success: false, error: "Category not found" }, { status: 404 });
    }

    const oldName = current.name;
    const newName = parsed.data.name;
    const escaped = newName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const duplicate = await CheckSheetCategory.findOne({
      _id: { $ne: id },
      name: { $regex: `^${escaped}$`, $options: "i" },
      isActive: true,
    });
    if (duplicate) {
      return NextResponse.json(
        { success: false, error: `Category "${duplicate.name}" already exists.` },
        { status: 409 }
      );
    }

    current.name = newName;
    await current.save();

    if (oldName !== newName) {
      await CheckSheet.updateMany({ category: oldName }, { $set: { category: newName } });
      await cache.delPattern("master:checksheets*");
    }
    await cache.del("master:checksheet-categories");

    await recordAuditLog({
      actorId: user._id,
      actorName: user.name,
      action: "CHECKSHEET_CATEGORY_UPDATED",
      module: "CheckSheet",
      targetId: id,
      details: { oldName, newName },
      req,
    });

    return apiSuccess(
      {
        success: true,
        category: { _id: String(current._id), name: current.name, isManaged: true },
      },
      ctx
    );
  } catch (error) {
    return handleApiException(error, ctx, "Unable to update category.");
  }
});

export const DELETE = requirePermission("manage_checksheets")(async (req, { params, user }) => {
  const ctx = createApiContext("/api/checksheet-categories/[id]", "DELETE", user);
  try {
    const { id } = await params;
    await connectDB();

    const updated = await CheckSheetCategory.findByIdAndUpdate(
      id,
      { isActive: false },
      { returnDocument: "after" }
    );
    if (!updated) {
      return NextResponse.json({ success: false, error: "Category not found" }, { status: 404 });
    }

    await cache.del("master:checksheet-categories");

    await recordAuditLog({
      actorId: user._id,
      actorName: user.name,
      action: "CHECKSHEET_CATEGORY_DELETED",
      module: "CheckSheet",
      targetId: id,
      details: { name: updated.name },
      req,
    });

    return apiSuccess({ success: true, message: "Category removed" }, ctx);
  } catch (error) {
    return handleApiException(error, ctx, "Unable to remove category.");
  }
});
