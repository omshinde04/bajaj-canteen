import cache from "@/lib/cache";
import { connectDB } from "@/lib/db";
import Department from "@/models/Department";
import CheckSheet from "@/models/CheckSheet";
import Role from "@/models/Role";

export async function getCachedMasterDepartments() {
  const loader = async () => {
    await connectDB();
    return Department.find({ isActive: true })
      .select("name code plantLocation description")
      .sort({ name: 1 })
      .lean();
  };
  // Only cache across requests when backed by shared Redis; in serverless without Redis,
  // per-instance in-memory caching causes stale lists across Lambdas after create/update/delete.
  if (cache.driver !== "redis") {
    return loader();
  }
  return cache.remember("master:departments", 1800, loader);
}

export async function getCachedMasterRoles() {
  const loader = async () => {
    await connectDB();
    return Role.find({ isActive: true }).sort({ createdAt: 1 }).lean();
  };
  if (cache.driver !== "redis") {
    return loader();
  }
  return cache.remember("master:roles", 1800, loader);
}

export async function getCachedActiveChecksheets() {
  const loader = async () => {
    await connectDB();
    return CheckSheet.find({ isActive: true, isDeleted: false })
      .select("title code category frequency slaHours department")
      .lean();
  };
  if (cache.driver !== "redis") {
    return loader();
  }
  return cache.remember("master:checksheets", 900, loader);
}
