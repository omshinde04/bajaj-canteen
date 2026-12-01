import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import ReportRecipient from "@/models/ReportRecipient";
import { recordAuditLog } from "@/lib/audit";
import { authenticateRequest } from "@/lib/rbac";

function checkAdminPermission(user) {
  return (
    user?.role?.code === "SUPER_ADMIN" ||
    user?.role?.code === "ADMIN" ||
    user?.role?.permissions?.includes("manage_settings") ||
    user?.role?.permissions?.includes("export")
  );
}

export async function GET(req) {
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    if (!checkAdminPermission(auth.user)) {
      return NextResponse.json({ success: false, error: "Forbidden: Admin access required." }, { status: 403 });
    }

    await connectDB();
    const recipients = await ReportRecipient.find().sort({ createdAt: -1 });
    return NextResponse.json({ success: true, recipients });
  } catch (error) {
    console.error("GET /api/report-dispatch error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    if (!checkAdminPermission(auth.user)) {
      return NextResponse.json({ success: false, error: "Forbidden: Admin access required." }, { status: 403 });
    }

    await connectDB();
    const body = await req.json();
    const {
      name,
      email,
      whatsapp,
      sendWhatsapp,
      sendEmail,
      frequency,
      departmentName,
      sendDailyReport,
      sendMonthlyReport,
      includePdf,
      includeExcel,
    } = body;

    const cleanEmail = email?.toLowerCase().trim() || "";
    const cleanWhatsapp = whatsapp?.trim() || "";

    if (!name || (!cleanEmail && !cleanWhatsapp)) {
      return NextResponse.json(
        { success: false, error: "Name and at least an Outlook email or WhatsApp number are required." },
        { status: 400 }
      );
    }

    const recipient = await ReportRecipient.create({
      name: name.trim(),
      email: cleanEmail,
      whatsapp: cleanWhatsapp,
      sendWhatsapp: sendWhatsapp !== undefined ? Boolean(sendWhatsapp) : Boolean(cleanWhatsapp),
      sendEmail: sendEmail !== undefined ? Boolean(sendEmail) : Boolean(cleanEmail),
      frequency: frequency || "BOTH",
      departmentName: departmentName || "All Departments",
      sendDailyReport: sendDailyReport !== false,
      sendMonthlyReport: sendMonthlyReport !== false,
      includePdf: includePdf !== false,
      includeExcel: includeExcel !== false,
      isActive: true,
    });

    await recordAuditLog({
      actorId: auth.user._id,
      actorName: auth.user.name,
      action: "RECIPIENT_ADDED",
      targetId: recipient._id.toString(),
      module: "ReportDispatch",
      details: { name, email, whatsapp },
      req,
    });

    return NextResponse.json({ success: true, recipient }, { status: 201 });
  } catch (error) {
    console.error("POST /api/report-dispatch error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(req) {
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    if (!checkAdminPermission(auth.user)) {
      return NextResponse.json({ success: false, error: "Forbidden: Admin access required." }, { status: 403 });
    }

    await connectDB();
    const body = await req.json();
    const {
      id,
      name,
      email,
      whatsapp,
      sendWhatsapp,
      sendEmail,
      frequency,
      departmentName,
      isActive,
      sendDailyReport,
      sendMonthlyReport,
      includePdf,
      includeExcel,
    } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: "Recipient ID is required." }, { status: 400 });
    }

    const updateFields = {};
    if (name !== undefined) updateFields.name = name.trim();
    if (email !== undefined) updateFields.email = email.toLowerCase().trim();
    if (whatsapp !== undefined) updateFields.whatsapp = whatsapp.trim();
    if (sendWhatsapp !== undefined) updateFields.sendWhatsapp = Boolean(sendWhatsapp);
    if (sendEmail !== undefined) updateFields.sendEmail = Boolean(sendEmail);
    if (frequency !== undefined) updateFields.frequency = frequency;
    if (departmentName !== undefined) updateFields.departmentName = departmentName;
    if (isActive !== undefined) updateFields.isActive = Boolean(isActive);
    if (sendDailyReport !== undefined) updateFields.sendDailyReport = Boolean(sendDailyReport);
    if (sendMonthlyReport !== undefined) updateFields.sendMonthlyReport = Boolean(sendMonthlyReport);
    if (includePdf !== undefined) updateFields.includePdf = Boolean(includePdf);
    if (includeExcel !== undefined) updateFields.includeExcel = Boolean(includeExcel);

    const updated = await ReportRecipient.findByIdAndUpdate(
      id,
      updateFields,
      { returnDocument: "after" }
    );

    if (!updated) {
      return NextResponse.json({ success: false, error: "Recipient not found." }, { status: 404 });
    }

    await recordAuditLog({
      actorId: auth.user._id,
      actorName: auth.user.name,
      action: "RECIPIENT_UPDATED",
      targetId: id,
      module: "ReportDispatch",
      details: { name, email, whatsapp },
      req,
    });

    return NextResponse.json({ success: true, recipient: updated });
  } catch (error) {
    console.error("PUT /api/report-dispatch error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    if (!checkAdminPermission(auth.user)) {
      return NextResponse.json({ success: false, error: "Forbidden: Admin access required." }, { status: 403 });
    }

    await connectDB();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, error: "Recipient ID is required." }, { status: 400 });
    }

    const deleted = await ReportRecipient.findByIdAndDelete(id);
    if (deleted) {
      await recordAuditLog({
        actorId: auth.user._id,
        actorName: auth.user.name,
        action: "RECIPIENT_DELETED",
        targetId: id,
        module: "ReportDispatch",
        details: { name: deleted.name, email: deleted.email },
        req,
      });
    }

    return NextResponse.json({ success: true, message: "Recipient deleted successfully." });
  } catch (error) {
    console.error("DELETE /api/report-dispatch error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
