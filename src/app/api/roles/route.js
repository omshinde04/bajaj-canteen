import { NextResponse } from "next/server";
import { getCachedMasterRoles } from "@/lib/master-cache";
import { createApiContext, apiSuccess, handleApiException } from "@/lib/api-handler";

export async function GET() {
  const ctx = createApiContext("/api/roles", "GET");
  try {
    const roles = await getCachedMasterRoles();
    return apiSuccess({ success: true, count: roles.length, roles }, ctx);
  } catch (error) {
    return handleApiException(error, ctx, "Unable to load access roles.");
  }
}
