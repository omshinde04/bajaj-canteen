import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import GarbageLog from "@/models/GarbageLog";
import { authenticateRequest, checkModuleAuthorization } from "@/lib/rbac";
import { isAdminRole } from "@/lib/roles";
import { createAndDispatchNotification } from "@/lib/web-push";
import { recordAuditLog } from "@/lib/audit";
import { getISTDateStr } from "@/lib/ist-date";
import { createApiContext, apiSuccess, handleApiException } from "@/lib/api-handler";

function roundKg(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100) / 100;
}

function sanitizePhotos(rawPhotos) {
  if (!Array.isArray(rawPhotos)) return [];
  const clean = [];
  const seen = new Set();

  for (const item of rawPhotos) {
    const rawUrl = typeof item === "string" ? item : item?.url;
    const url = typeof rawUrl === "string" ? rawUrl.trim() : "";
    if (!url || /^data:image\//i.test(url) || seen.has(url)) continue;
    seen.add(url);

    clean.push({
      url,
      sizeKb: Number(item?.sizeKb) || 0,
      savedPercent: Number(item?.savedPercent) || 0,
      filename: typeof item?.filename === "string" ? item.filename.trim() : "",
      caption: typeof item?.caption === "string" ? item.caption.trim() : "",
      uploadedAt: item?.uploadedAt ? new Date(item.uploadedAt) : new Date(),
    });
  }

  return clean;
}

function computeGarbageSummary(logs = []) {
  const totalFoodWasteKg = roundKg(logs.reduce((sum, l) => sum + (Number(l.foodWasteKg) || 0), 0));
  const totalDryWasteKg = roundKg(logs.reduce((sum, l) => sum + (Number(l.dryWasteKg) || 0), 0));
  const totalWetWasteKg = roundKg(logs.reduce((sum, l) => sum + (Number(l.wetWasteKg) || 0), 0));
  const grandTotalWasteKg = roundKg(totalFoodWasteKg + totalDryWasteKg + totalWetWasteKg);
  const totalPhotos = logs.reduce((sum, l) => sum + (Array.isArray(l.photos) ? l.photos.length : 0), 0);

  return {
    totalFoodWasteKg,
    totalDryWasteKg,
    totalWetWasteKg,
    grandTotalWasteKg,
    totalPhotos,
    entriesCount: logs.length,
  };
}

export async function GET(req) {
  const ctx = createApiContext("/api/garbage", "GET");
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const denied = checkModuleAuthorization(auth.user, "garbage");
    if (denied) return denied;
    ctx.user = auth.user;

    await connectDB();
    const { searchParams } = new URL(req.url);
    const date = searchParams.get("date") || getISTDateStr();

    const logs = await GarbageLog.find({ date })
      .sort({ createdAt: -1 })
      .lean();

    return apiSuccess(
      {
        success: true,
        date,
        logs,
        summary: computeGarbageSummary(logs),
      },
      ctx
    );
  } catch (error) {
    return handleApiException(error, ctx, "Unable to load garbage logs.");
  }
}

export async function POST(req) {
  const ctx = createApiContext("/api/garbage", "POST");
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const denied = checkModuleAuthorization(auth.user, "garbage");
    if (denied) return denied;
    ctx.user = auth.user;

    await connectDB();
    const currentUser = auth.user;
    const body = await req.json();

    const date = String(body.date || getISTDateStr()).trim();
    const todayStr = getISTDateStr();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: "Valid date (YYYY-MM-DD) is required." }, { status: 400 });
    }
    if (date > todayStr) {
      return NextResponse.json(
        { error: `Cannot log garbage for future date (${date}). Maximum allowed date is ${todayStr}.` },
        { status: 400 }
      );
    }

    const foodWasteKg = roundKg(body.foodWasteKg);
    const dryWasteKg = roundKg(body.dryWasteKg);
    const wetWasteKg = roundKg(body.wetWasteKg);
    const totalWasteKg = roundKg(foodWasteKg + dryWasteKg + wetWasteKg);

    if (totalWasteKg <= 0) {
      return NextResponse.json(
        { error: "Enter at least one waste quantity greater than 0 kg (Food, Dry, or Wet waste)." },
        { status: 400 }
      );
    }

    const photos = sanitizePhotos(body.photos);
    if (photos.length === 0) {
      return NextResponse.json(
        { error: "Capture at least 1 live photo proof before submitting." },
        { status: 400 }
      );
    }

    const loggedByName = currentUser?.name || "Garbage Operator";
    const loggedByUserId = currentUser?._id || null;
    const remarks = typeof body.remarks === "string" ? body.remarks.trim() : "";

    const createdLog = await GarbageLog.create({
      date,
      foodWasteKg,
      dryWasteKg,
      wetWasteKg,
      totalWasteKg,
      photos,
      remarks,
      loggedBy: loggedByName,
      loggedByUserId,
    });

    await recordAuditLog({
      actorId: loggedByUserId,
      actorName: loggedByName,
      action: "CREATE_GARBAGE_LOG",
      module: "GarbageLog",
      recordId: createdLog._id,
      updatedValue: {
        date,
        foodWasteKg,
        dryWasteKg,
        wetWasteKg,
        totalWasteKg,
        photosCount: photos.length,
      },
      req,
    });

    try {
      await createAndDispatchNotification({
        title: `Garbage Logged: ${totalWasteKg} kg (${date})`,
        message: `${loggedByName} stored ${totalWasteKg} kg total waste (Food: ${foodWasteKg} kg, Dry: ${dryWasteKg} kg, Wet: ${wetWasteKg} kg) with ${photos.length} live photo(s).`,
        channel: "NORMAL",
        direction: "INCOMING",
        sender: loggedByName,
        recipient: "Admin Console",
        priority: "NORMAL",
        status: "RECEIVED",
        isRead: false,
        link: "/admin/reports",
        targetRoles: ["ADMIN", "SUPER_ADMIN"],
        excludeUserId: loggedByUserId,
        tag: `garbage-${createdLog._id}`,
        metadata: {
          date,
          foodWasteKg,
          dryWasteKg,
          wetWasteKg,
          totalWasteKg,
          photosCount: photos.length,
        },
      });
    } catch (notifErr) {
      console.warn("Garbage notification warning:", notifErr.message);
    }

    return apiSuccess(
      {
        success: true,
        message: `Garbage entry (${totalWasteKg} kg, ${photos.length} photo${photos.length === 1 ? "" : "s"}) saved successfully.`,
        log: createdLog,
      },
      ctx,
      201
    );
  } catch (error) {
    return handleApiException(error, ctx, "Unable to save garbage entry. Please try again.");
  }
}

export async function PATCH(req) {
  const ctx = createApiContext("/api/garbage", "PATCH");
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const denied = checkModuleAuthorization(auth.user, "garbage");
    if (denied) return denied;
    ctx.user = auth.user;

    await connectDB();
    const currentUser = auth.user;
    const isAdmin = isAdminRole(currentUser);
    const body = await req.json();
    const id = body.id;

    if (!id) {
      return NextResponse.json({ error: "Garbage entry ID is required." }, { status: 400 });
    }

    const existing = await GarbageLog.findById(id);
    if (!existing) {
      return NextResponse.json({ error: "Garbage entry not found." }, { status: 404 });
    }

    const isOwner =
      existing.loggedByUserId &&
      currentUser?._id &&
      String(existing.loggedByUserId) === String(currentUser._id);

    // Adding extra photos is allowed for any garbage-authorized operator or Admin;
    // modifying weights/deleting photos is restricted to the creator or Admin.
    const hasWeightOrFullEdit =
      body.foodWasteKg !== undefined ||
      body.dryWasteKg !== undefined ||
      body.wetWasteKg !== undefined ||
      body.remarks !== undefined ||
      body.photos !== undefined;

    if (hasWeightOrFullEdit && !isAdmin && !isOwner) {
      return NextResponse.json(
        { error: "Only the operator who created this entry or an Admin can edit weights or remove photos." },
        { status: 403 }
      );
    }

    const previousSnapshot = {
      foodWasteKg: existing.foodWasteKg,
      dryWasteKg: existing.dryWasteKg,
      wetWasteKg: existing.wetWasteKg,
      totalWasteKg: existing.totalWasteKg,
      photosCount: existing.photos?.length || 0,
      remarks: existing.remarks || "",
    };

    if (body.foodWasteKg !== undefined) existing.foodWasteKg = roundKg(body.foodWasteKg);
    if (body.dryWasteKg !== undefined) existing.dryWasteKg = roundKg(body.dryWasteKg);
    if (body.wetWasteKg !== undefined) existing.wetWasteKg = roundKg(body.wetWasteKg);
    if (typeof body.remarks === "string") existing.remarks = body.remarks.trim();

    if (Array.isArray(body.photos)) {
      const cleaned = sanitizePhotos(body.photos);
      if (cleaned.length === 0) {
        return NextResponse.json(
          { error: "At least 1 live photo must remain attached to the entry." },
          { status: 400 }
        );
      }
      existing.photos = cleaned;
    }

    if (Array.isArray(body.appendPhotos) && body.appendPhotos.length > 0) {
      const incoming = sanitizePhotos(body.appendPhotos);
      const existingUrls = new Set((existing.photos || []).map((p) => p.url));
      for (const p of incoming) {
        if (!existingUrls.has(p.url)) {
          existing.photos.push(p);
          existingUrls.add(p.url);
        }
      }
    }

    existing.totalWasteKg = roundKg(
      (Number(existing.foodWasteKg) || 0) +
        (Number(existing.dryWasteKg) || 0) +
        (Number(existing.wetWasteKg) || 0)
    );

    if (existing.totalWasteKg <= 0) {
      return NextResponse.json(
        { error: "Total waste quantity must be greater than 0 kg." },
        { status: 400 }
      );
    }

    await existing.save();

    await recordAuditLog({
      actorId: currentUser?._id || null,
      actorName: currentUser?.name || "Garbage Operator",
      action: "UPDATE_GARBAGE_LOG",
      module: "GarbageLog",
      recordId: existing._id,
      previousValue: previousSnapshot,
      updatedValue: {
        foodWasteKg: existing.foodWasteKg,
        dryWasteKg: existing.dryWasteKg,
        wetWasteKg: existing.wetWasteKg,
        totalWasteKg: existing.totalWasteKg,
        photosCount: existing.photos?.length || 0,
        remarks: existing.remarks || "",
      },
      req,
    });

    return apiSuccess(
      {
        success: true,
        message: "Garbage entry updated successfully.",
        log: existing,
      },
      ctx
    );
  } catch (error) {
    return handleApiException(error, ctx, "Unable to update garbage entry.");
  }
}

export async function DELETE(req) {
  const ctx = createApiContext("/api/garbage", "DELETE");
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const denied = checkModuleAuthorization(auth.user, "garbage");
    if (denied) return denied;
    ctx.user = auth.user;

    await connectDB();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Garbage entry ID is required." }, { status: 400 });
    }

    const existing = await GarbageLog.findById(id);
    if (!existing) {
      return NextResponse.json({ error: "Garbage entry not found." }, { status: 404 });
    }

    const currentUser = auth.user;
    const isAdmin = isAdminRole(currentUser);
    const isOwner =
      existing.loggedByUserId &&
      currentUser?._id &&
      String(existing.loggedByUserId) === String(currentUser._id);

    if (!isAdmin && !isOwner) {
      return NextResponse.json(
        { error: "Only the creator or an Admin can delete this garbage entry." },
        { status: 403 }
      );
    }

    await existing.deleteOne();

    await recordAuditLog({
      actorId: currentUser?._id || null,
      actorName: currentUser?.name || "Garbage Operator",
      action: "DELETE_GARBAGE_LOG",
      module: "GarbageLog",
      recordId: id,
      previousValue: {
        date: existing.date,
        foodWasteKg: existing.foodWasteKg,
        dryWasteKg: existing.dryWasteKg,
        wetWasteKg: existing.wetWasteKg,
        totalWasteKg: existing.totalWasteKg,
      },
      req,
    });

    return apiSuccess({ success: true, message: "Garbage entry removed." }, ctx);
  } catch (error) {
    return handleApiException(error, ctx, "Unable to delete garbage entry.");
  }
}
