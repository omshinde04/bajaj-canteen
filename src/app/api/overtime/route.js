import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import OvertimeLog from "@/models/OvertimeLog";
import Department from "@/models/Department";
import User from "@/models/User";
import { authenticateRequest, checkModuleAuthorization } from "@/lib/rbac";
import { isAdminRole } from "@/lib/roles";
import { createAndDispatchNotification } from "@/lib/web-push";
import { getISTDateStr } from "@/lib/ist-date";
import { dispatchOvertimeSubmissionEmails } from "@/lib/overtime-dispatch";
import { getCachedMasterDepartments } from "@/lib/master-cache";
import { createApiContext, apiSuccess, handleApiException } from "@/lib/api-handler";

export async function GET(req) {
  const ctx = createApiContext("/api/overtime", "GET");
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const denied = checkModuleAuthorization(auth.user, "overtime");
    if (denied) return denied;
    ctx.user = auth.user;

    await connectDB();
    const currentUser = auth.user;

    const { searchParams } = new URL(req.url);
    const date = searchParams.get("date") || getISTDateStr();
    const shift = searchParams.get("shift"); // optional: "GENERAL", "SHIFT_1", "SHIFT_2", "SHIFT_3"
    let departmentId = searchParams.get("departmentId");

    // If department-assigned OT user/supervisor (non-Admin), strictly force their department
    const isOTSupervisor =
      !isAdminRole(currentUser) &&
      (currentUser?.role?.code === "OT_SUPERVISOR" || Boolean(currentUser?.department));
    if (isOTSupervisor && currentUser?.department) {
      departmentId = currentUser.department._id ? currentUser.department._id.toString() : currentUser.department.toString();
    }

    // Query filter for OvertimeLog
    const query = { date };
    if (shift && shift !== "ALL") {
      query.shift = shift;
    }
    if (departmentId) {
      query.department = departmentId;
    }

    const [departments, logs] = await Promise.all([
      getCachedMasterDepartments(),
      OvertimeLog.find(query)
        .populate("department")
        .sort({ updatedAt: -1 })
        .lean(),
    ]);

    // Calculate aggregated BAL & Contract Labour metrics (3-Hr first, 2-Hr second)
    const totalThreeHour = logs.reduce((sum, l) => sum + (Number(l.threeHourCount) || 0), 0);
    const totalTwoHour = logs.reduce((sum, l) => sum + (Number(l.twoHourCount) || 0), 0);
    const totalBalCount = totalThreeHour + totalTwoHour;

    const totalContractThreeHour = logs.reduce(
      (sum, l) => sum + (Number(l.contractThreeHourCount) || 0),
      0
    );
    const totalContractTwoHour = logs.reduce(
      (sum, l) => sum + (Number(l.contractTwoHourCount) || 0),
      0
    );
    const totalContractCount = totalContractThreeHour + totalContractTwoHour;
    const grandTotal = totalBalCount + totalContractCount;

    const distinctDeptsLogged = new Set(logs.map((l) => l.department?._id?.toString() || l.department?.toString())).size;

    return apiSuccess(
      {
        success: true,
        date,
        shift: shift || "ALL",
        logs,
        summary: {
          totalThreeHour,
          totalTwoHour,
          totalThreeHourCount: totalThreeHour,
          totalTwoHourCount: totalTwoHour,
          totalBalCount,
          totalContractThreeHour,
          totalContractTwoHour,
          totalContractThreeHourCount: totalContractThreeHour,
          totalContractTwoHourCount: totalContractTwoHour,
          totalContractCount,
          grandTotal,
          departmentsLogged: distinctDeptsLogged,
          totalDepartments: departments.length || 6,
        },
        departments,
        currentUserDepartment: currentUser?.department || null,
        isOTSupervisor,
      },
      ctx
    );
  } catch (error) {
    return handleApiException(error, ctx, "Unable to load overtime logs.");
  }
}

export async function POST(req) {
  const ctx = createApiContext("/api/overtime", "POST");
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const denied = checkModuleAuthorization(auth.user, "overtime");
    if (denied) return denied;
    ctx.user = auth.user;

    await connectDB();
    const currentUser = auth.user;
    const isOTSupervisor =
      !isAdminRole(currentUser) &&
      (currentUser?.role?.code === "OT_SUPERVISOR" || Boolean(currentUser?.department));
    const body = await req.json();

    const {
      date,
      shift = "GENERAL",
      departmentId,
      threeHourCount = 0,
      twoHourCount = 0,
      contractThreeHourCount = 0,
      contractTwoHourCount = 0,
      notes = "",
    } = body;

    if (!date) {
      return NextResponse.json({ error: "Date is required" }, { status: 400 });
    }

    // Disallow future date logging
    const todayStr = getISTDateStr();
    if (date > todayStr) {
      return NextResponse.json(
        { error: `Cannot log overtime for future date (${date}). Maximum allowable date is today (${todayStr}).` },
        { status: 400 }
      );
    }

    // Determine target department
    let finalDeptId = departmentId;
    if (isOTSupervisor) {
      if (!currentUser?.department) {
        return NextResponse.json(
          { error: "User does not have an assigned department" },
          { status: 403 }
        );
      }
      finalDeptId = currentUser.department._id.toString();
    }

    if (!finalDeptId) {
      return NextResponse.json({ error: "Department is required" }, { status: 400 });
    }

    const deptDoc = await Department.findById(finalDeptId).lean();
    if (!deptDoc) {
      return NextResponse.json({ error: "Invalid Department ID" }, { status: 404 });
    }

    const parsed3hr = Math.max(0, Number(threeHourCount) || 0);
    const parsed2hr = Math.max(0, Number(twoHourCount) || 0);
    const parsedBalTotal = parsed3hr + parsed2hr;

    const parsedCon3hr = Math.max(0, Number(contractThreeHourCount) || 0);
    const parsedCon2hr = Math.max(0, Number(contractTwoHourCount) || 0);
    const parsedContractTotal = parsedCon3hr + parsedCon2hr;

    const parsedTotal = parsedBalTotal + parsedContractTotal;

    const loggedByName = currentUser?.name || "OT Supervisor";
    const loggedByUserId = currentUser?._id || null;

    const previousLog = await OvertimeLog.findOne({
      date,
      shift,
      department: finalDeptId,
    }).lean();

    const updatedLog = await OvertimeLog.findOneAndUpdate(
      { date, shift, department: finalDeptId },
      {
        date,
        shift,
        department: finalDeptId,
        departmentName: deptDoc.name,
        departmentCode: deptDoc.code || "",
        threeHourCount: parsed3hr,
        twoHourCount: parsed2hr,
        balTotalCount: parsedBalTotal,
        contractThreeHourCount: parsedCon3hr,
        contractTwoHourCount: parsedCon2hr,
        contractTotalCount: parsedContractTotal,
        totalCount: parsedTotal,
        loggedBy: loggedByName,
        loggedByUserId,
        notes: notes || "",
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    );

    const allDayLogs = await OvertimeLog.find({ date })
      .sort({ departmentName: 1, shift: 1 })
      .lean();

    // Auto-dispatch emails on every submit:
    //  - All BAL OT records -> Canteen email recipients
    //  - All Contract Labour OT records -> Transport email recipients
    let emailDispatch = {
      balEmailSent: 0,
      balEmailFailed: 0,
      contractEmailSent: 0,
      contractEmailFailed: 0,
      missingCanteenRecipients: false,
      missingTransportRecipients: false,
    };

    try {
      emailDispatch = await dispatchOvertimeSubmissionEmails({
        latestLog: updatedLog.toObject ? updatedLog.toObject() : updatedLog,
        previousLog,
        allDayLogs,
      });
    } catch (emailErr) {
      console.warn("Overtime auto-email dispatch warning:", emailErr.message);
    }

    // Unified Admin Panel Notification + Web Push (matching common system pattern)
    try {
      await createAndDispatchNotification({
        title: `Overtime Logged: ${deptDoc.name}`,
        message: `${loggedByName} submitted ${parsedTotal} OT workers for ${date} (${shift}) — BAL: ${parsedBalTotal} (3h: ${parsed3hr}, 2h: ${parsed2hr}) | Contract Labour: ${parsedContractTotal} (3h: ${parsedCon3hr}, 2h: ${parsedCon2hr}).`,
        channel: "NORMAL",
        direction: "INCOMING",
        sender: loggedByName,
        recipient: "Admin Console",
        priority: "NORMAL",
        status: "RECEIVED",
        isRead: false,
        link: "/admin/dashboard",
        targetRoles: ["ADMIN", "SUPER_ADMIN"],
        excludeUserId: loggedByUserId,
        tag: `ot-${deptDoc._id}-${date}-${shift}`,
        metadata: {
          date,
          shift,
          departmentId: String(deptDoc._id),
          balTotal: parsedBalTotal,
          contractTotal: parsedContractTotal,
          emailDispatch,
        },
      });
    } catch (notifErr) {
      console.warn("Overtime notification error:", notifErr.message);
    }

    return apiSuccess(
      {
        success: true,
        message: `Overtime record for ${deptDoc.name} saved successfully`,
        log: updatedLog,
        emailDispatch,
      },
      ctx
    );
  } catch (error) {
    return handleApiException(error, ctx, "Unable to commit overtime entry. Please try again.");
  }
}
