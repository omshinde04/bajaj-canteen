import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import Department from "@/models/Department";
import { requirePermission } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import cache from "@/lib/cache";
import { getCachedMasterDepartments } from "@/lib/master-cache";
import { createApiContext, apiSuccess, handleApiException } from "@/lib/api-handler";

const departmentSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  code: z.string().min(2, "Code must be at least 2 characters").toUpperCase(),
  plantLocation: z.string().optional().default("Bajaj Plant II"),
  description: z.string().optional().default(""),
});

// GET: Fresh listing of active departments (Redis-cached if available, never stale across Lambdas)
export async function GET() {
  const ctx = createApiContext("/api/departments", "GET");
  try {
    const departments = await getCachedMasterDepartments();
    const res = apiSuccess({ success: true, count: departments.length, departments }, ctx);
    res.headers.set("Cache-Control", "no-store, max-age=0");
    return res;
  } catch (error) {
    return handleApiException(error, ctx, "Unable to load departments.");
  }
}

// POST: Create department with RBAC protection & cache invalidation
export const POST = requirePermission("manage_departments")(async (req, { user }) => {
  try {
    const body = await req.json();
    const parsed = departmentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.error.format() }, { status: 400 });
    }

    await connectDB();
    const department = await Department.create(parsed.data);

    // Invalidate cached departments
    await cache.del("master:departments");

    // Record immutable audit log
    await recordAuditLog({
      actorId: user.id || user._id,
      actorName: user.name,
      action: "CREATE",
      module: "Department",
      recordId: department._id,
      updatedValue: parsed.data,
      req,
    });

    return NextResponse.json({ success: true, department }, { status: 201 });
  } catch (error) {
    if (error.code === 11000) {
      return NextResponse.json({ error: "Department code or name already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
});
