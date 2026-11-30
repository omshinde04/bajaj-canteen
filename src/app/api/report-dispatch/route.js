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
    const { name, email, whatsapp, frequency, departmentName, sendDailyReport, sendMonthlyReport, includePdf, includeExcel } = body;

    if (!name || !email || !whatsapp) {
      return NextResponse.json(
        { success: false, error: "Name, email and WhatsApp phone number are required." },
        { status: 400 }
      );
    }

    const recipient = await ReportRecipient.create({
      name,
      email: email.toLowerCase().trim(),
      whatsapp: whatsapp.trim(),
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
    const { id, name, email, whatsapp, frequency, departmentName, isActive, sendDailyReport, sendMonthlyReport, includePdf, includeExcel } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: "Recipient ID is required." }, { status: 400 });
    }

    const updated = await ReportRecipient.findByIdAndUpdate(
      id,
      {
        name,
        email: email?.toLowerCase().trim(),
        whatsapp: whatsapp?.trim(),
        frequency,
        departmentName,
        isActive,
        sendDailyReport,
        sendMonthlyReport,
        includePdf,
        includeExcel,
      },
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
