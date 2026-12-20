import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import CheckSheetCategory from "@/models/CheckSheetCategory";
import CheckSheet from "@/models/CheckSheet";
import { requirePermission } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import cache from "@/lib/cache";
import { createApiContext, apiSuccess, handleApiException } from "@/lib/api-handler";

const DEFAULT_CATEGORIES = [
  "PNG Kitchen Equipment",
  "Electrical Kitchen Equipment",
  "Cold Chain Monitoring",
  "Hygiene & Sanitation",
  "Bakery Operations",
  "General Operations",
];

const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Category name must be at least 2 characters")
    .max(80, "Category name must be 80 characters or fewer"),
});

export async function GET() {
  const ctx = createApiContext("/api/checksheet-categories", "GET");
  try {
    const loadCategories = async () => {
      await connectDB();

      // Bootstrap starter categories once only if collection has never been populated
      const totalEver = await CheckSheetCategory.countDocuments();
      if (totalEver === 0) {
        await CheckSheetCategory.insertMany(
          DEFAULT_CATEGORIES.map((name) => ({ name, isActive: true })),
          { ordered: false }
        ).catch(() => {});
      }

      const [savedDocs, usedCategoryNames] = await Promise.all([
        CheckSheetCategory.find({ isActive: true }).sort({ name: 1 }).lean(),
        CheckSheet.distinct("category", { isDeleted: false, isActive: true }),
      ]);

      const byLower = new Map();
      for (const doc of savedDocs) {
        byLower.set(doc.name.toLowerCase(), {
          _id: String(doc._id),
          name: doc.name,
          isManaged: true,
        });
      }
      for (const rawName of usedCategoryNames || []) {
        const clean = typeof rawName === "string" ? rawName.trim() : "";
        if (clean && !byLower.has(clean.toLowerCase())) {
          byLower.set(clean.toLowerCase(), {
            _id: `legacy:${clean}`,
            name: clean,
            isManaged: false,
          });
        }
      }

      return Array.from(byLower.values()).sort((a, b) => a.name.localeCompare(b.name));
    };

    const categories =
      cache.driver === "redis"
        ? await cache.remember("master:checksheet-categories", 1800, loadCategories)
        : await loadCategories();

    const res = apiSuccess({ success: true, count: categories.length, categories }, ctx);
    res.headers.set("Cache-Control", "no-store, max-age=0");
    return res;
  } catch (error) {
    return handleApiException(error, ctx, "Unable to load checksheet categories.");
  }
}

export const POST = requirePermission("manage_checksheets")(async (req, { user }) => {
  const ctx = createApiContext("/api/checksheet-categories", "POST", user);
  try {
    const body = await req.json();
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues?.[0]?.message || "Invalid category name",
        },
        { status: 400 }
      );
    }

    await connectDB();
    const cleanName = parsed.data.name;
    const escaped = cleanName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const existing = await CheckSheetCategory.findOne({
      name: { $regex: `^${escaped}$`, $options: "i" },
    });

    if (existing) {
      if (existing.isActive) {
        return NextResponse.json(
          { success: false, error: `Category "${existing.name}" already exists.` },
          { status: 409 }
        );
      }
      existing.isActive = true;
      existing.name = cleanName;
      await existing.save();

      await cache.del("master:checksheet-categories");
      return apiSuccess(
        {
          success: true,
          category: { _id: String(existing._id), name: existing.name, isManaged: true },
        },
        ctx,
        { status: 201 }
      );
    }

    const created = await CheckSheetCategory.create({
      name: cleanName,
      isActive: true,
      createdBy: user._id || user.id || null,
    });

    await cache.del("master:checksheet-categories");

    await recordAuditLog({
      actorId: user._id,
      actorName: user.name,
      action: "CHECKSHEET_CATEGORY_CREATED",
      module: "CheckSheet",
      targetId: created._id.toString(),
      details: { name: created.name },
      req,
    });

    return apiSuccess(
      {
        success: true,
        category: { _id: String(created._id), name: created.name, isManaged: true },
      },
      ctx,
      { status: 201 }
    );
  } catch (error) {
    return handleApiException(error, ctx, "Unable to create checksheet category.");
  }
});
