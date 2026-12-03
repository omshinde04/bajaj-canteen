import cache from "@/lib/cache";
import { connectDB } from "@/lib/db";
import Department from "@/models/Department";
import CheckSheet from "@/models/CheckSheet";
import Role from "@/models/Role";

export async function getCachedMasterDepartments() {
  return cache.remember("master:departments", 1800, async () => {
    await connectDB();
    return Department.find({ isActive: true })
      .select("name code plantLocation description")
      .sort({ name: 1 })
      .lean();
  });
}

export async function getCachedMasterRoles() {
  return cache.remember("master:roles", 1800, async () => {
    await connectDB();
    return Role.find({ isActive: true }).sort({ createdAt: 1 }).lean();
  });
}

export async function getCachedActiveChecksheets() {
  return cache.remember("master:checksheets", 900, async () => {
    await connectDB();
    return CheckSheet.find({ isActive: true, isDeleted: false })
      .select("title code category frequency slaHours department")
      .lean();
  });
}
