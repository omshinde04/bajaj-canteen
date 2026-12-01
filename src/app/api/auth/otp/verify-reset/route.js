import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import "@/models";
import User from "@/models/User";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import cache from "@/lib/cache";

const verifyResetSchema = z.object({
  email: z.string().email("Valid email address required"),
  otp: z.string().regex(/^\d{6}$/, "OTP must be a 6-digit numeric code"),
  newPassword: z.string().min(6, "New password must be at least 6 characters"),
});

export async function POST(req) {
  try {
    const body = await req.json();
    const parsed = verifyResetSchema.safeParse(body);
    if (!parsed.success) {
      const firstErr = parsed.error?.issues?.[0]?.message || "Invalid input";
      return NextResponse.json({ success: false, error: firstErr }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase().trim();
    const { otp, newPassword } = parsed.data;

    await connectDB();
    const user = await User.findOne({ email })
      .select("+resetOtpHash +password")
      .populate("role");

    if (!user || !user.isActive) {
      return NextResponse.json(
        { success: false, error: "Invalid email or inactive account." },
        { status: 404 }
      );
    }

    if (!["SUPER_ADMIN", "ADMIN"].includes(user.role?.code)) {
      return NextResponse.json(
        { success: false, error: "OTP verification is restricted to Admin & Super Admin accounts." },
        { status: 403 }
      );
    }

    if (!user.resetOtpHash || !user.resetOtpExpiresAt) {
      return NextResponse.json(
        { success: false, error: "No active OTP found. Please request a new OTP." },
        { status: 400 }
      );
    }

    if (new Date(user.resetOtpExpiresAt).getTime() < Date.now()) {
      user.resetOtpHash = null;
      user.resetOtpExpiresAt = null;
      user.resetOtpAttempts = 0;
      await user.save();
      return NextResponse.json(
        { success: false, error: "OTP has expired. Please request a fresh 6-digit OTP." },
        { status: 400 }
      );
    }

    if ((user.resetOtpAttempts || 0) >= 5) {
      user.resetOtpHash = null;
      user.resetOtpExpiresAt = null;
      await user.save();
      return NextResponse.json(
        { success: false, error: "Too many wrong OTP attempts. Please request a new OTP." },
        { status: 429 }
      );
    }

    const isOtpValid = await verifyPassword(otp, user.resetOtpHash);
    if (!isOtpValid) {
      user.resetOtpAttempts = (user.resetOtpAttempts || 0) + 1;
      await user.save();
      const remaining = Math.max(0, 5 - user.resetOtpAttempts);
      return NextResponse.json(
        {
          success: false,
          error: `Incorrect OTP code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`,
        },
        { status: 400 }
      );
    }

    // OTP valid: update password and clear OTP + brute-force locks
    user.password = await hashPassword(newPassword);
    user.resetOtpHash = null;
    user.resetOtpExpiresAt = null;
    user.resetOtpAttempts = 0;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    user.passwordChangedAt = new Date();
    await user.save();

    const clientIp =
      req.headers.get("x-forwarded-for") ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";
    await cache.del(`rate:login:${clientIp}:${email}`);

    await recordAuditLog({
      actor: user._id,
      actorEmail: user.email,
      actorName: user.name,
      actorRole: user.role?.code,
      action: "ADMIN_PASSWORD_UPDATED_OTP",
      module: "Auth",
      targetId: user._id.toString(),
      targetType: "User",
      description: `Admin password updated via Outlook OTP verification for ${user.email}`,
      req,
    });

    return NextResponse.json({
      success: true,
      message: "Password updated successfully! You can now sign in with your new password.",
    });
  } catch (error) {
    console.error("POST /api/auth/otp/verify-reset error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to verify OTP" },
      { status: 500 }
    );
  }
}
