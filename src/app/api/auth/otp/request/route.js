import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import "@/models";
import User from "@/models/User";
import { hashPassword } from "@/lib/auth";
import { sendAdminOtpEmail } from "@/lib/mailer";
import { recordAuditLog } from "@/lib/audit";
import { authenticateRequest } from "@/lib/rbac";
import cache from "@/lib/cache";

const otpRequestSchema = z.object({
  email: z.string().email("Valid Outlook / corporate email is required").optional(),
  purpose: z.enum(["FORGOT_PASSWORD", "UPDATE_PASSWORD"]).default("FORGOT_PASSWORD"),
});

export async function POST(req) {
  try {
    const body = await req.json();
    const parsed = otpRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Please enter a valid corporate/Outlook email address." },
        { status: 400 }
      );
    }

    const { purpose } = parsed.data;
    let targetEmail = parsed.data.email?.toLowerCase().trim();

    if (purpose === "UPDATE_PASSWORD") {
      const auth = await authenticateRequest(req);
      if (!auth.authenticated) {
        return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
      }
      targetEmail = targetEmail || auth.user.email?.toLowerCase().trim();
      if (auth.user.email?.toLowerCase().trim() !== targetEmail) {
        return NextResponse.json(
          { success: false, error: "You can only request a password-update OTP for your own account." },
          { status: 403 }
        );
      }
    }

    if (!targetEmail) {
      return NextResponse.json(
        { success: false, error: "Email address is required." },
        { status: 400 }
      );
    }

    const clientIp =
      req.headers.get("x-forwarded-for") ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";
    const rateKey = `rate:otp:${clientIp}:${targetEmail}`;
    const reqCount = (await cache.get(rateKey)) || 0;
    if (reqCount >= 5) {
      return NextResponse.json(
        { success: false, error: "Too many OTP requests. Please wait 15 minutes before retrying." },
        { status: 429 }
      );
    }

    await connectDB();
    const user = await User.findOne({ email: targetEmail }).populate("role");

    if (!user || !user.isActive) {
      await cache.set(rateKey, reqCount + 1, 900);
      return NextResponse.json(
        { success: false, error: "No active Admin account found with this email address." },
        { status: 404 }
      );
    }

    // Strict Policy: Admin & Super Admin only for OTP password reset/update
    const isAdminUser = ["SUPER_ADMIN", "ADMIN"].includes(user.role?.code);
    if (!isAdminUser) {
      return NextResponse.json(
        {
          success: false,
          error: "OTP self-reset is restricted to Admin & Super Admin accounts. Please ask your Administrator to update your password.",
        },
        { status: 403 }
      );
    }

    // 60-second resend cooldown
    if (user.resetOtpLastSentAt) {
      const secondsSince = (Date.now() - new Date(user.resetOtpLastSentAt).getTime()) / 1000;
      if (secondsSince < 60) {
        const waitSec = Math.ceil(60 - secondsSince);
        return NextResponse.json(
          { success: false, error: `Please wait ${waitSec}s before requesting another OTP.` },
          { status: 429 }
        );
      }
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = await hashPassword(otp);

    user.resetOtpHash = otpHash;
    user.resetOtpExpiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    user.resetOtpAttempts = 0;
    user.resetOtpLastSentAt = new Date();
    await user.save();

    await cache.set(rateKey, reqCount + 1, 900);

    const emailRes = await sendAdminOtpEmail({
      to: user.email,
      name: user.name,
      otp,
      purpose,
      expiresMinutes: 10,
    });

    if (!emailRes.success) {
      return NextResponse.json(
        { success: false, error: emailRes.error || "Unable to deliver OTP email right now." },
        { status: 500 }
      );
    }

    await recordAuditLog({
      actor: user._id,
      actorEmail: user.email,
      actorName: user.name,
      actorRole: user.role?.code,
      action: "ADMIN_OTP_REQUESTED",
      module: "Auth",
      details: { purpose, simulated: emailRes.simulated || false },
      req,
    });

    return NextResponse.json({
      success: true,
      message: `A 6-digit security OTP has been sent to ${user.email}. Check your Outlook Inbox (or Junk folder).`,
      expiresInMinutes: 10,
      simulated: emailRes.simulated || false,
    });
  } catch (error) {
    console.error("POST /api/auth/otp/request error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to send OTP" },
      { status: 500 }
    );
  }
}
