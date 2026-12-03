import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import TeaDeliveryLog from "@/models/TeaDeliveryLog";
import Department from "@/models/Department";
import { authenticateRequest, checkModuleAuthorization } from "@/lib/rbac";
import { createAndDispatchNotification } from "@/lib/web-push";
import { getISTDateStr } from "@/lib/ist-date";
import { getCachedMasterDepartments } from "@/lib/master-cache";
import { createApiContext, apiSuccess, handleApiException } from "@/lib/api-handler";

export async function GET(req) {
  const ctx = createApiContext("/api/tea-delivery", "GET");
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const denied = checkModuleAuthorization(auth.user, "tea-delivery");
    if (denied) return denied;
    ctx.user = auth.user;

    await connectDB();
    const { searchParams } = new URL(req.url);
    const month = searchParams.get("month"); // e.g. "2026-11"
    const date = searchParams.get("date");   // e.g. "2026-11-29"
    const shift = searchParams.get("shift");
    const page = searchParams.get("page");
    const limit = searchParams.get("limit");

    let filter = {};
    const isMonthly = Boolean(month && !date);

    if (isMonthly) {
      filter.date = { $regex: `^${month}` };
    } else {
      filter.date = date || getISTDateStr();
    }

    if (shift) filter.shift = shift;

    const [logs, departments] = await Promise.all([
      TeaDeliveryLog.find(filter)
        .populate("department", "name code plantLocation")
        .sort({ date: -1, createdAt: -1 })
        .lean(),
      getCachedMasterDepartments(),
    ]);

    // Calculate totals & department-wise breakdown
    let totalDeliveredLiters = 0;
    let totalReturnedLiters = 0;
    let totalConsumedLiters = 0;
    let totalWasteLiters = 0;

    const deptBreakdown = {};
    const dayMap = {};

    logs.forEach((log) => {
      const delivered = log.deliveredLiters || 0;
      const returned = log.returnedLiters || 0;
      const consumed = log.consumedLiters || 0;
      const waste = log.wasteLiters || 0;

      totalDeliveredLiters += delivered;
      totalReturnedLiters += returned;
      totalConsumedLiters += consumed;
      totalWasteLiters += waste;

      const dName = log.departmentName || log.department?.name || "Other";
      if (!deptBreakdown[dName]) {
        deptBreakdown[dName] = {
          departmentName: dName,
          delivered: 0,
          deliveredLiters: 0,
          returned: 0,
          returnedLiters: 0,
          consumed: 0,
          consumedLiters: 0,
          waste: 0,
          wasteLiters: 0,
          records: 0,
        };
      }
      deptBreakdown[dName].delivered += delivered;
      deptBreakdown[dName].deliveredLiters += delivered;
      deptBreakdown[dName].returned += returned;
      deptBreakdown[dName].returnedLiters += returned;
      deptBreakdown[dName].consumed += consumed;
      deptBreakdown[dName].consumedLiters += consumed;
      deptBreakdown[dName].waste += waste;
      deptBreakdown[dName].wasteLiters += waste;
      deptBreakdown[dName].records += 1;

      // Group day-wise for monthly ledger
      const logDay = log.date;
      if (!dayMap[logDay]) {
        dayMap[logDay] = {
          date: logDay,
          deliveredLiters: 0,
          returnedLiters: 0,
          consumedLiters: 0,
          wasteLiters: 0,
          dispatches: 0,
        };
      }
      dayMap[logDay].deliveredLiters += delivered;
      dayMap[logDay].returnedLiters += returned;
      dayMap[logDay].consumedLiters += consumed;
      dayMap[logDay].wasteLiters += waste;
      dayMap[logDay].dispatches += 1;
    });

    const wastePercentage =
      totalDeliveredLiters > 0
        ? Math.round((totalWasteLiters / totalDeliveredLiters) * 100)
        : 0;

    // Convert deptBreakdown to sorted array
    const deptSummary = Object.values(deptBreakdown).map((dept) => ({
      ...dept,
      wastePct:
        dept.deliveredLiters > 0
          ? Math.round((dept.wasteLiters / dept.deliveredLiters) * 100)
          : 0,
    })).sort((a, b) => b.deliveredLiters - a.deliveredLiters);

    // Convert dayMap to sorted day-wise array (sorted by date descending)
    const dailyBreakdown = Object.values(dayMap).map((d) => ({
      ...d,
      wastePct:
        d.deliveredLiters > 0
          ? Math.round((d.wasteLiters / d.deliveredLiters) * 100)
          : 0,
    })).sort((a, b) => b.date.localeCompare(a.date));

    const totalRecords = logs.length;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 10);
    const totalPages = Math.max(1, Math.ceil(totalRecords / limitNum));
    const paginatedLogs = logs.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    return apiSuccess({
      success: true,
      period: isMonthly ? month : (date || getISTDateStr()),
      isMonthly,
      date: isMonthly ? null : (date || getISTDateStr()),
      month: isMonthly ? month : null,
      summary: {
        totalDeliveredLiters,
        totalReturnedLiters,
        totalConsumedLiters,
        totalWasteLiters,
        wastePercentage,
        totalDispatches: totalRecords,
        totalDepartmentsServed: Object.keys(deptBreakdown).length,
      },
      deptBreakdown,
      deptSummary,
      dailyBreakdown,
      logs: page ? paginatedLogs : logs,
      records: page ? paginatedLogs : logs, // Backward compatibility alias
      allLogs: logs, // Always accessible for unpaginated exports
      pagination: {
        total: totalRecords,
        page: pageNum,
        limit: limitNum,
        totalPages,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1,
      },
      departments,
    }, ctx);
  } catch (error) {
    return handleApiException(error, ctx, "Unable to load tea delivery records.");
  }
}

// 1. Deliver Tea (Stage 1)
export async function POST(req) {
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const denied = checkModuleAuthorization(auth.user, "tea-delivery");
    if (denied) return denied;

    await connectDB();
    const body = await req.json();

    const {
      date,
      shift,
      session,
      departmentId,
      deliveredLiters,
      deliveryPhoto,
      loggedBy,
      notes,
    } = body;

    if (!departmentId || deliveredLiters === undefined) {
      return NextResponse.json(
        { error: "Department and delivered liters are required" },
        { status: 400 }
      );
    }

    const dept = await Department.findById(departmentId);
    if (!dept) {
      return NextResponse.json({ error: "Department not found" }, { status: 404 });
    }

    const logDate = date || getISTDateStr();
    const delivered = Number(deliveredLiters) || 0;

    const newLog = await TeaDeliveryLog.create({
      date: logDate,
      shift: shift || "SHIFT_1",
      session: session || "MORNING",
      department: dept._id,
      departmentName: dept.name,
      deliveredLiters: delivered,
      deliveryPhoto: deliveryPhoto || "",
      deliveredAt: new Date(),
      returnedLiters: 0,
      consumedLiters: delivered,
      wasteLiters: 0,
      status: "DELIVERED",
      loggedBy: loggedBy || "Tea Operator",
      notes: notes || "",
    });

    // Auto-dispatch in-app + Web Push notification to Admin
    try {
      await createAndDispatchNotification({
        title: `Tea Delivered: ${dept.name}`,
        message: `${delivered}L dispatched to ${dept.name} (${shift || "SHIFT_1"}). Delivery photo logged.`,
        channel: "NORMAL",
        direction: "INCOMING",
        sender: loggedBy || "Tea Operator",
        recipient: "Admin Console",
        priority: "NORMAL",
        status: "RECEIVED",
        isRead: false,
        link: "/admin/tea-count",
        targetRoles: ["ADMIN", "SUPER_ADMIN"],
        tag: `tea-del-${newLog._id}`,
      });
    } catch (notifErr) {
      console.warn("Failed to create notification for tea delivery:", notifErr.message);
    }

    return NextResponse.json({
      success: true,
      message: "Tea delivery logged successfully",
      log: newLog,
    });
  } catch (error) {
    console.error("POST /api/tea-delivery error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// 2. Return Tea (Stage 2)
export async function PATCH(req) {
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const denied = checkModuleAuthorization(auth.user, "tea-delivery");
    if (denied) return denied;

    await connectDB();
    const body = await req.json();

    const { logId, returnedLiters, notes } = body;

    if (!logId || returnedLiters === undefined) {
      return NextResponse.json(
        { error: "Log ID and returned liters are required" },
        { status: 400 }
      );
    }

    const existingLog = await TeaDeliveryLog.findById(logId);
    if (!existingLog) {
      return NextResponse.json({ error: "Delivery log record not found" }, { status: 404 });
    }

    const retLiters = Math.max(0, Number(returnedLiters) || 0);
    existingLog.returnedLiters = retLiters;
    existingLog.returnedAt = new Date();
    existingLog.consumedLiters = Math.max(0, existingLog.deliveredLiters - retLiters);
    existingLog.wasteLiters = retLiters;
    existingLog.status = "COMPLETED";
    if (notes) existingLog.notes = notes;

    await existingLog.save();

    // Auto-dispatch in-app + Web Push notification to Admin on tea kettle return & wastage
    try {
      await createAndDispatchNotification({
        title: `Tea Return & Waste: ${existingLog.departmentName || "Department"}`,
        message: `${retLiters}L returned (waste recorded), ${existingLog.consumedLiters}L net consumed out of ${existingLog.deliveredLiters}L dispatched.`,
        channel: "NORMAL",
        direction: "INCOMING",
        sender: "Tea Operator",
        recipient: "Admin Console",
        priority: retLiters > 5 ? "HIGH" : "NORMAL",
        status: "RECEIVED",
        isRead: false,
        link: "/admin/tea-count",
        targetRoles: ["ADMIN", "SUPER_ADMIN"],
        tag: `tea-ret-${existingLog._id}`,
      });
    } catch (notifErr) {
      console.warn("Failed to create notification for tea return:", notifErr.message);
    }

    return NextResponse.json({
      success: true,
      message: "Tea return & waste calculated successfully",
      log: existingLog,
    });
  } catch (error) {
    console.error("PATCH /api/tea-delivery error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// 3. Delete Tea Log (Admin utility)
export async function DELETE(req) {
  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Log ID is required" }, { status: 400 });
    }

    const deleted = await TeaDeliveryLog.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: "Log record not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: "Tea delivery log removed successfully",
    });
  } catch (error) {
    console.error("DELETE /api/tea-delivery error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
