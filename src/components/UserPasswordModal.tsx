"use client";

import React, { useState } from "react";
import {
  X,
  KeyRound,
  Lock,
  ShieldCheck,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

interface UserPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  userEmail: string;
  userName?: string;
}

export default function UserPasswordModal({
  isOpen,
  onClose,
  userEmail,
  userName,
}: UserPasswordModalProps) {
  const [activeTab, setActiveTab] = useState<"password" | "pin">("password");

  // Password form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // PIN form state (for existing users to set/update their recovery PIN)
  const [pinCurrentPassword, setPinCurrentPassword] = useState("");
  const [securityPin, setSecurityPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showPin, setShowPin] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  if (!isOpen) return null;

  const resetMessages = () => {
    setError("");
    setSuccess("");
  };

  const handleClose = () => {
    resetMessages();
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPinCurrentPassword("");
    setSecurityPin("");
    setConfirmPin("");
    onClose();
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("Please fill out all password fields.");
      return;
    }
    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/user/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update-password",
          currentPassword,
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to reset password.");
      }

      setSuccess("Password updated successfully! Your email remains unchanged.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to reset password.";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (!pinCurrentPassword || !securityPin || !confirmPin) {
      setError("Please fill out all Security PIN fields.");
      return;
    }
    if (!/^\d{4,6}$/.test(securityPin.trim())) {
      setError("Security PIN must be a 4-to-6 digit number.");
      return;
    }
    if (securityPin !== confirmPin) {
      setError("Security PINs do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/user/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update-pin",
          currentPassword: pinCurrentPassword,
          securityPin: securityPin.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update Security PIN.");
      }

      setSuccess("Security PIN saved! You can also use this PIN on Forgot Password.");
      setPinCurrentPassword("");
      setSecurityPin("");
      setConfirmPin("");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update Security PIN.";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-md rounded-2xl bg-[#0c0c16] light:bg-white border border-white/10 light:border-slate-200 shadow-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-white/10 light:border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <KeyRound size={20} />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-100 light:text-slate-900">
                Account Security
              </h3>
              <p className="text-xs text-slate-400 light:text-slate-500 truncate max-w-[240px]">
                {userName ? `${userName} • ` : ""}
                {userEmail}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-200 light:hover:text-slate-900 cursor-pointer transition-all"
          >
            <X size={18} />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex gap-2 mt-4 p-1 rounded-xl bg-white/[0.03] border border-white/10 light:border-slate-200">
          <button
            type="button"
            onClick={() => {
              setActiveTab("password");
              resetMessages();
            }}
            className={`flex-1 py-2 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === "password"
                ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Lock size={12} />
            <span>Reset Password</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("pin");
              resetMessages();
            }}
            className={`flex-1 py-2 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === "pin"
                ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <ShieldCheck size={12} />
            <span>Security PIN</span>
          </button>
        </div>

        {/* Read-only Email Notice */}
        <div className="mt-4 space-y-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <Lock size={10} />
            <span>Account Email (Locked — Cannot Be Changed)</span>
          </label>
          <input
            type="email"
            value={userEmail}
            readOnly
            disabled
            className="w-full bg-white/[0.02] light:bg-slate-100 border border-white/10 light:border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-400 light:text-slate-600 font-mono cursor-not-allowed"
          />
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-red-950/40 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
            <AlertCircle size={14} className="flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mt-4 p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 size={14} className="flex-shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {activeTab === "password" ? (
          <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-3.5">
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300 light:text-slate-700">
                Current Password
              </label>
              <div className="relative">
                <input
                  type={showCurrent ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  autoComplete="current-password"
                  required
                  className="w-full bg-[#131322] light:bg-white border border-white/10 light:border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-100 light:text-slate-900 outline-none focus:border-indigo-500 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  {showCurrent ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300 light:text-slate-700">
                New Password (Min 6 chars)
              </label>
              <div className="relative">
                <input
                  type={showNew ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                  autoComplete="new-password"
                  minLength={6}
                  required
                  className="w-full bg-[#131322] light:bg-white border border-white/10 light:border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-100 light:text-slate-900 outline-none focus:border-indigo-500 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  {showNew ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300 light:text-slate-700">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  type={showConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  autoComplete="new-password"
                  minLength={6}
                  required
                  className="w-full bg-[#131322] light:bg-white border border-white/10 light:border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-100 light:text-slate-900 outline-none focus:border-indigo-500 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  {showConfirm ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 light:text-slate-700 text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold uppercase tracking-wider cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                {submitting && <Loader2 size={13} className="animate-spin" />}
                <span>Update Password</span>
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handlePinSubmit} className="mt-4 space-y-3.5">
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Set or update your 4–6 digit Security PIN so you can also recover your password from the Login page if you ever forget it.
            </p>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300 light:text-slate-700">
                Current Password
              </label>
              <input
                type="password"
                value={pinCurrentPassword}
                onChange={(e) => setPinCurrentPassword(e.target.value)}
                placeholder="Verify current password"
                autoComplete="current-password"
                required
                className="w-full bg-[#131322] light:bg-white border border-white/10 light:border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-100 light:text-slate-900 outline-none focus:border-amber-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300 light:text-slate-700">
                New Security PIN (4–6 Digits)
              </label>
              <div className="relative">
                <input
                  type={showPin ? "text" : "password"}
                  value={securityPin}
                  onChange={(e) => setSecurityPin(e.target.value.replace(/\D/g, ""))}
                  maxLength={6}
                  placeholder="e.g. 123456"
                  required
                  className="w-full bg-[#131322] light:bg-white border border-white/10 light:border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-100 light:text-slate-900 font-mono outline-none focus:border-amber-500 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPin(!showPin)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  {showPin ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300 light:text-slate-700">
                Confirm Security PIN
              </label>
              <input
                type="password"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ""))}
                maxLength={6}
                placeholder="Re-enter Security PIN"
                required
                className="w-full bg-[#131322] light:bg-white border border-white/10 light:border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-100 light:text-slate-900 font-mono outline-none focus:border-amber-500"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 light:text-slate-700 text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold uppercase tracking-wider cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                {submitting && <Loader2 size={13} className="animate-spin" />}
                <span>Save Security PIN</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
