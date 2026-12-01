"use client";

import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Mail, Lock, KeyRound, CheckCircle2, AlertCircle, Send } from "lucide-react";

/**
 * Shared 2-step Admin Password Reset / Update dialog powered by Outlook Email OTP.
 */
export default function AdminOtpPasswordModal({
  open,
  onOpenChange,
  defaultEmail = "",
  purpose = "FORGOT_PASSWORD",
  lockEmail = false,
  onSuccess,
}) {
  const [step, setStep] = useState("REQUEST"); // "REQUEST" | "VERIFY"
  const [email, setEmail] = useState(defaultEmail);
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    if (open) {
      setStep("REQUEST");
      setEmail(defaultEmail || "");
      setOtp("");
      setNewPassword("");
      setConfirmPassword("");
      setError("");
      setInfo("");
    }
  }, [open, defaultEmail]);

  const handleSendOtp = async (e) => {
    e?.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, purpose }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to send security OTP");
      }
      setInfo(data.message);
      setStep("VERIFY");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyReset = async (e) => {
    e.preventDefault();
    setError("");
    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp: otp.trim(), newPassword }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to verify OTP");
      }
      if (onSuccess) {
        onSuccess({ email, newPassword, message: data.message });
      }
      onOpenChange(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const isUpdate = purpose === "UPDATE_PASSWORD";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onClose={() => onOpenChange(false)} className="max-w-md bg-white rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#0A2540]">
            <span className="w-8 h-8 rounded-xl bg-blue-50 text-[#0052CC] flex items-center justify-center">
              <KeyRound className="w-4 h-4" />
            </span>
            <span>{isUpdate ? "Update Admin Password (Outlook OTP)" : "Reset Admin Password (Outlook OTP)"}</span>
          </DialogTitle>
        </DialogHeader>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 flex items-start gap-2 text-xs text-rose-700">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {info && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-start gap-2 text-xs text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{info}</span>
          </div>
        )}

        {step === "REQUEST" ? (
          <form onSubmit={handleSendOtp} className="space-y-4 text-xs pt-1">
            <p className="text-slate-500 leading-relaxed">
              Enter your registered Admin Outlook email address. We will send a 6-digit verification OTP to your inbox (valid for 10 minutes).
            </p>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                Admin Outlook Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  type="email"
                  required
                  disabled={lockEmail}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@bajajauto.co.in or @outlook.com"
                  className="pl-9 h-10 rounded-xl"
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="rounded-xl">
                Cancel
              </Button>
              <Button
                type="submit"
                loading={loading}
                className="rounded-xl bg-[#0052CC] hover:bg-[#0041A3] text-white font-semibold"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{loading ? "Sending OTP..." : "Send 6-Digit OTP"}</span>
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <form onSubmit={handleVerifyReset} className="space-y-3.5 text-xs pt-1">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                6-Digit Outlook OTP Code
              </label>
              <Input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456"
                className="h-11 rounded-xl font-mono text-lg font-extrabold tracking-[0.35em] text-center text-[#0052CC]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="pl-9 h-10 rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="pl-9 h-10 rounded-xl"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] pt-0.5">
              {!lockEmail ? (
                <button
                  type="button"
                  onClick={() => setStep("REQUEST")}
                  className="text-slate-500 hover:text-slate-800 underline cursor-pointer"
                >
                  Change email
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                disabled={loading}
                onClick={handleSendOtp}
                className="text-[#0052CC] font-semibold hover:underline cursor-pointer"
              >
                Resend OTP
              </button>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="rounded-xl">
                Cancel
              </Button>
              <Button
                type="submit"
                loading={loading}
                className="rounded-xl bg-[#0052CC] hover:bg-[#0041A3] text-white font-semibold"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{loading ? "Updating..." : "Verify & Update"}</span>
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
