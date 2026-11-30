import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import "@/models";
import CheckSheet from "@/models/CheckSheet";
import Department from "@/models/Department";
import Shift from "@/models/Shift";
import { recordAuditLog } from "@/lib/audit";
import { authenticateRequest, requirePermission } from "@/lib/rbac";

export async function GET(req, { params }) {
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    await connectDB();
    const { id } = await params;

    const checkSheet = await CheckSheet.findById(id)
      .populate("department", "name code plantLocation")
      .populate("allowedShifts", "name code startTime endTime")
      .lean();

    if (!checkSheet) {
      return NextResponse.json({ success: false, error: "Check sheet not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, checkSheet });
  } catch (error) {
    console.error("Error fetching check sheet:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

export const DELETE = requirePermission("manage_checksheets")(async (req, { params, user }) => {
  try {
    await connectDB();
    const { id } = await params;

    const deleted = await CheckSheet.findByIdAndDelete(id);

    if (!deleted) {
      return NextResponse.json({ success: false, error: "Check sheet not found" }, { status: 404 });
    }

    await recordAuditLog({
      actorId: user._id,
      actorName: user.name,
      action: "CHECKSHEET_DELETED",
      targetId: id,
      module: "CheckSheet",
      details: { title: deleted.title, code: deleted.code },
      req,
    });

    return NextResponse.json({ success: true, message: "Check sheet deleted successfully" });
  } catch (error) {
    console.error("Error deleting check sheet:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
});

export const PUT = requirePermission("manage_checksheets")(async (req, { params, user }) => {
  try {
    await connectDB();
    const { id } = await params;
    const body = await req.json();

    // Sanitize department and allowedShifts references if passed as populated objects
    if (body.department && typeof body.department === "object" && body.department._id) {
      body.department = body.department._id;
    }
    if (Array.isArray(body.allowedShifts)) {
      body.allowedShifts = body.allowedShifts.map((s) => (typeof s === "object" && s?._id ? s._id : s));
    }

    const updated = await CheckSheet.findByIdAndUpdate(id, body, { returnDocument: "after", runValidators: true })
      .populate("department", "name code plantLocation")
      .populate("allowedShifts", "name code startTime endTime");

    if (!updated) {
      return NextResponse.json({ success: false, error: "Check sheet not found" }, { status: 404 });
    }

    await recordAuditLog({
      actorId: user._id,
      actorName: user.name,
      action: "CHECKSHEET_UPDATED",
      targetId: id,
      module: "CheckSheet",
      details: { title: updated.title, code: updated.code },
      req,
    });

    return NextResponse.json({ success: true, checkSheet: updated });
  } catch (error) {
    console.error("Error updating check sheet:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
});

export const PATCH = PUT;
