import { NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { connectDB } from "@/lib/db";
import "@/models";
import Submission from "@/models/Submission";
import { requirePermission } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { createAndDispatchNotification } from "@/lib/web-push";

const reviewSchema = z.object({
  action: z.enum(["APPROVE", "REJECT", "FLAG"]),
  supervisorRemarks: z.string().optional().default(""),
  rejectionReason: z.string().optional().default(""),
});

export const PATCH = requirePermission("approve")(async (req, { params, user }) => {
  try {
    await connectDB();
    const { id } = await params;
    const body = await req.json();

    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid review parameters", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { action, supervisorRemarks, rejectionReason } = parsed.data;

    const submission = await Submission.findById(id).populate("checkSheet");
    if (!submission) {
      return NextResponse.json(
        { error: "Submission not found" },
        { status: 404 }
      );
    }

    if (action === "REJECT" && !rejectionReason.trim()) {
      return NextResponse.json(
        { error: "A specific rejection reason is mandatory when rejecting a submission." },
        { status: 400 }
      );
    }

    const now = new Date();
    let newStatus = "APPROVED";
    if (action === "REJECT") newStatus = "REJECTED";
    if (action === "FLAG") newStatus = "FLAGGED";

    const userId = user._id || user.id;

    // Strict Business Logic: Prevent self-approval (Maker-Checker Segregation)
    if (submission.submittedBy && String(submission.submittedBy) === String(userId)) {
      return NextResponse.json(
        { error: "Forbidden: Self-approval is strictly prohibited under factory HACCP SOP. A different supervisor must verify." },
        { status: 403 }
      );
    }

    // Generate SHA-256 Digital Signature Hash
    const signaturePayload = `${submission._id}:${userId}:${now.toISOString()}:${newStatus}`;
    const signatureHash = crypto
      .createHash("sha256")
      .update(signaturePayload)
      .digest("hex");

    submission.status = newStatus;
    submission.reviewedBy = userId;
    submission.reviewedAt = now;
    submission.supervisorRemarks = supervisorRemarks || "";
    submission.rejectionReason = action === "REJECT" ? rejectionReason : null;
    submission.digitalSignature = {
      signedBy: `${user.name} (${user.employeeId || "BAJAJ-SUP"})`,
      timestamp: now,
      hash: signatureHash,
    };

    await submission.save();

    await recordAuditLog({
      actor: userId,
      actorEmail: user.email,
      actorName: user.name,
      actorRole: user.role?.code,
      action: action === "APPROVE" ? "SUBMISSION_APPROVED" : "SUBMISSION_REJECTED",
      module: "Approvals",
      targetId: submission._id.toString(),
      targetType: "Submission",
      description: `Submission for ${submission.checkSheet?.title || "Check Sheet"} marked as ${newStatus} by ${user.name}`,
      metadata: {
        newStatus,
        supervisorRemarks,
        rejectionReason,
        signatureHash,
      },
      req,
    });

    // Notify Operator 2 when a checksheet submission is rejected or flagged for rework
    if (action === "REJECT" || action === "FLAG") {
      try {
        await createAndDispatchNotification({
          title: `Checksheet ${action === "REJECT" ? "Rejected" : "Flagged"}: ${submission.checkSheet?.title || "Checksheet"}`,
          message: `${user.name || "Admin"} marked ${submission.checkSheet?.code || "entry"} as ${newStatus}${rejectionReason ? `: ${rejectionReason}` : "."}`,
          channel: "NORMAL",
          direction: "OUTGOING",
          sender: user.name || "Admin Console",
          recipient: "Operator 2 (Checksheets)",
          priority: "HIGH",
          status: "SENT",
          isRead: false,
          link: "/operator/checksheets",
          targetRoles: ["OPERATOR_2"],
          targetUserIds: submission.submittedBy ? [String(submission.submittedBy)] : [],
          excludeUserId: userId,
          tag: `review-${submission._id}`,
        });
      } catch (notifErr) {
        console.warn("Checksheet review notification warning:", notifErr.message);
      }
    }

    return NextResponse.json({
      success: true,
      message: `Submission successfully marked as ${newStatus}`,
      submission,
    });
  } catch (error) {
    console.error("Error in review action:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
});
