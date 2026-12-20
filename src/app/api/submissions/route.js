import { NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { connectDB } from "@/lib/db";
import "@/models";
import Submission from "@/models/Submission";
import CheckSheet from "@/models/CheckSheet";
import {
  authenticateRequest,
  requirePermission,
  checkModuleAuthorization,
  checkDepartmentChecksheetAuthorization,
} from "@/lib/rbac";
import { getScopedDepartmentId, isAdminRole } from "@/lib/roles";
import { recordAuditLog } from "@/lib/audit";
import { createAndDispatchNotification } from "@/lib/web-push";
import { getISTDateStr, getISTDayRange, getISTCustomRange, isValidDateStr } from "@/lib/ist-date";
import { createApiContext, apiSuccess, handleApiException } from "@/lib/api-handler";


const createSubmissionSchema = z.object({
  checkSheetId: z.string().min(1, "Check sheet ID is required"),
  departmentId: z.string().min(1, "Department ID is required"),
  shiftId: z.string().min(1, "Shift ID is required"),
  responses: z.array(
    z.object({
      fieldId: z.string(),
      label: z.string(),
      fieldType: z.string(),
      value: z.any(),
      unit: z.string().optional().default(""),
      isConforming: z.boolean().optional().default(true),
      remarks: z.string().optional().default(""),
      photoUrl: z.string().optional().default(""),
    })
  ),
  photos: z
    .array(
      z.object({
        url: z.string(),
        caption: z.string().optional().default(""),
        fieldId: z.string().optional().default(""),
        fileSizeKb: z.number().optional().default(0),
        mimeType: z.string().optional().default("image/jpeg"),
      })
    )
    .optional()
    .default([]),
  startedAt: z.string().optional(),
  submissionDate: z.string().optional(),
  notes: z.string().optional().default(""),
});

// GET: Filterable submissions list
export async function GET(req) {
  const ctx = createApiContext("/api/submissions", "GET");
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const denied = checkModuleAuthorization(auth.user, "checksheets");
    if (denied) return denied;
    ctx.user = auth.user;

    const isAdmin = isAdminRole(auth.user);
    const scopedDeptId = getScopedDepartmentId(auth.user);

    await connectDB();
    const { searchParams } = new URL(req.url);

    const status = searchParams.get("status");
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = Math.min(parseInt(searchParams.get("limit") || "20", 10), 200);

    if (!isAdmin && !scopedDeptId) {
      return apiSuccess(
        {
          success: true,
          pagination: { total: 0, page: 1, limit, totalPages: 0 },
          counts: { ALL: 0, PENDING_APPROVAL: 0, APPROVED: 0, REJECTED: 0, FLAGGED: 0 },
          submissions: [],
        },
        ctx
      );
    }

    const department = scopedDeptId || searchParams.get("department");
    const shift = searchParams.get("shift");
    const checkSheetId = searchParams.get("checkSheetId");
    const search = searchParams.get("search");
    const dateParam = searchParams.get("date"); // e.g. "2026-12-02" or "ALL"
    const startDateParam = searchParams.get("startDate");
    const endDateParam = searchParams.get("endDate");

    const filter = {};
    if (status && status !== "ALL") filter.status = status;
    if (department && department !== "ALL") filter.department = department;
    if (shift && shift !== "ALL") filter.shift = shift;
    if (checkSheetId) filter.checkSheet = checkSheetId;

    if (startDateParam && endDateParam && isValidDateStr(startDateParam) && isValidDateStr(endDateParam)) {
      const { start, end } = getISTCustomRange(startDateParam, endDateParam);
      filter.submissionDate = { $gte: start, $lte: end };
    } else if (dateParam && dateParam !== "ALL" && isValidDateStr(dateParam)) {
      const { start, end } = getISTDayRange(dateParam);
      filter.submissionDate = { $gte: start, $lte: end };
    }

    // Status counts match (scoped to active date/department/shift filters without status lock)
    const countMatch = { ...filter };
    delete countMatch.status;

    const [total, submissions, statusCounts] = await Promise.all([
      Submission.countDocuments(filter),
      Submission.find(filter)
        .populate("checkSheet", "title code category frequency mandatoryPhotoCount slaHours")
        .populate("department", "name code plantLocation")
        .populate("shift", "name code startTime endTime")
        .populate("submittedBy", "name email employeeId")
        .populate("reviewedBy", "name email employeeId")
        .sort({ submissionDate: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Submission.aggregate([
        ...(Object.keys(countMatch).length > 0 ? [{ $match: countMatch }] : []),
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
    ]);

    // Optional text filter on populated checkSheet title or operator name
    let filtered = submissions;
    if (search) {
      const q = search.toLowerCase();
      filtered = submissions.filter(
        (s) =>
          s.checkSheet?.title?.toLowerCase().includes(q) ||
          s.checkSheet?.code?.toLowerCase().includes(q) ||
          s.submittedBy?.name?.toLowerCase().includes(q) ||
          s.submittedBy?.employeeId?.toLowerCase().includes(q)
      );
    }

    const countsMap = {
      ALL: total,
      PENDING_APPROVAL: 0,
      APPROVED: 0,
      REJECTED: 0,
      FLAGGED: 0,
    };
    statusCounts.forEach((sc) => {
      if (countsMap[sc._id] !== undefined) {
        countsMap[sc._id] = sc.count;
      }
    });

    return apiSuccess(
      {
        success: true,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
        counts: countsMap,
        submissions: filtered,
      },
      ctx
    );
  } catch (error) {
    return handleApiException(error, ctx, "Unable to load checksheet submissions right now.");
  }
}

// POST: Create a new operational check sheet submission
export const POST = requirePermission("add")(async (req, { user }) => {
  const ctx = createApiContext("/api/submissions", "POST", user);
  try {
    const denied = checkModuleAuthorization(user, "checksheets");
    if (denied) return denied;

    await connectDB();
    const body = await req.json();
    const parsed = createSubmissionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { checkSheetId, departmentId, shiftId, responses, photos, notes, startedAt, submissionDate } =
      parsed.data;

    const checkSheet = await CheckSheet.findById(checkSheetId);
    if (!checkSheet) {
      return NextResponse.json(
        { error: "Target CheckSheet not found" },
        { status: 404 }
      );
    }

    const deptDenied = checkDepartmentChecksheetAuthorization(user, checkSheet);
    if (deptDenied) return deptDenied;

    const normalizedResponses = responses.map((r) => {
      if (r.fieldType === "boolean") {
        const strVal = String(r.value ?? "").trim().toUpperCase();
        const isNa = strVal === "NA" || strVal === "N/A";
        const isYes = r.value === true || strVal === "YES" || strVal === "PASS";
        return {
          ...r,
          value: isNa ? "NA" : isYes ? "Yes" : String(r.value ?? "Yes"),
          isConforming: isNa || isYes ? true : r.isConforming !== false,
        };
      }
      return r;
    });

    // Mandatory Photo Validation (NA selections waive photo requirement; photo remains optional)
    const responseByFieldId = new Map(normalizedResponses.map((r) => [r.fieldId, r]));
    const isRespNA = (resp) => {
      const str = String(resp?.value ?? "").trim().toUpperCase();
      return str === "NA" || str === "N/A";
    };
    const templateFields = checkSheet.fields || [];
    const hasPerPointRequired = templateFields.some((f) => f.requiresPhoto);
    const applicableRequiredPointsCount = templateFields.filter(
      (f) => f.requiresPhoto && !isRespNA(responseByFieldId.get(f.fieldId))
    ).length;
    const applicableFieldsCount = templateFields.filter(
      (f) => !isRespNA(responseByFieldId.get(f.fieldId))
    ).length;
    const effectiveMandatoryPhotoCount = hasPerPointRequired
      ? Math.min(checkSheet.mandatoryPhotoCount || 0, applicableRequiredPointsCount)
      : Math.min(checkSheet.mandatoryPhotoCount || 0, applicableFieldsCount);

    if (effectiveMandatoryPhotoCount > 0 && photos.length < effectiveMandatoryPhotoCount) {
      return NextResponse.json(
        {
          error: `This check sheet requires at least ${effectiveMandatoryPhotoCount} photograph(s) as digital evidence.`,
        },
        { status: 400 }
      );
    }

    // Calculate SLA target
    const slaHours = checkSheet.slaHours || 4;
    const slaTargetTime = new Date(Date.now() + slaHours * 60 * 60 * 1000);

    // Calculate Compliance Score
    const nonConformingCount = normalizedResponses.filter((r) => r.isConforming === false).length;
    const totalFields = normalizedResponses.length || 1;
    const complianceScore = Math.max(
      0,
      Math.round(((totalFields - nonConformingCount) / totalFields) * 100)
    );
    const hasDefects = nonConformingCount > 0;

    const userId = user._id || user.id;
    const scopedDeptId = getScopedDepartmentId(user);
    const parsedStartedAt = startedAt && !Number.isNaN(Date.parse(startedAt)) ? new Date(startedAt) : new Date();

    // Resolve submissionDate (supports backdated YYYY-MM-DD entries up to today in IST)
    const todayIST = getISTDateStr();
    let resolvedSubmissionDate = new Date();
    if (submissionDate && isValidDateStr(submissionDate)) {
      if (submissionDate > todayIST) {
        return NextResponse.json(
          { error: "Cannot submit checksheet for a future date." },
          { status: 400 }
        );
      }
      if (submissionDate !== todayIST) {
        const nowISTTime = new Date().toLocaleTimeString("en-GB", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        });
        const backdated = new Date(`${submissionDate}T${nowISTTime}.000+05:30`);
        if (!Number.isNaN(backdated.getTime())) {
          resolvedSubmissionDate = backdated;
        }
      }
    }

    const submission = await Submission.create({
      checkSheet: checkSheetId,
      department: scopedDeptId || departmentId,
      shift: shiftId,
      submittedBy: userId,
      responses: normalizedResponses,
      photos,
      notes,
      complianceScore,
      hasDefects,
      status: "PENDING_APPROVAL",
      slaTargetTime,
      isSlaBreached: false,
      startedAt: parsedStartedAt,
      submissionDate: resolvedSubmissionDate,
    });

    await recordAuditLog({
      actor: userId,
      actorEmail: user.email,
      actorName: user.name,
      actorRole: user.role?.code,
      action: "SUBMISSION_CREATED",
      module: "CheckSheets",
      targetId: submission._id.toString(),
      targetType: "Submission",
      description: `Submission recorded for ${checkSheet.title} (${checkSheet.code}) by ${user.name}`,
      metadata: {
        complianceScore,
        photosCount: photos.length,
        hasDefects,
      },
      req,
    });

    // Auto-dispatch in-app + Web Push notification to Admin
    try {
      await createAndDispatchNotification({
        title: `Checksheet Submitted: ${checkSheet.title}`,
        message: `${user.name || "Operator"} submitted ${checkSheet.code} with ${complianceScore}% compliance (${photos.length} photo proof attached).`,
        channel: "NORMAL",
        direction: "INCOMING",
        sender: user.name || "Floor Operator",
        recipient: "Admin Console",
        priority: hasDefects ? "HIGH" : "NORMAL",
        status: "RECEIVED",
        isRead: false,
        link: "/admin/checksheets",
        targetRoles: ["ADMIN", "SUPER_ADMIN"],
        excludeUserId: user._id || user.id,
        tag: `submission-${submission._id}`,
      });
    } catch (notifErr) {
      console.warn("Failed to create in-app notification for submission:", notifErr.message);
    }

    return apiSuccess(
      { success: true, submission },
      ctx,
      { status: 201 }
    );
  } catch (error) {
    return handleApiException(error, ctx, "Unable to submit checksheet right now.");
  }
});
