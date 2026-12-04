"use client";

import React, { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Navigation from "@/components/Navigation";
import { isAdminEmail } from "@/lib/admin";
import {
  Shield, KeyRound, Search, RefreshCw, User, Check, Copy, AlertCircle,
  Lock, Key, Sparkles, CheckCircle2, X, Eye, EyeOff, Loader2, Calendar, Phone, Clock, Activity, Dumbbell
} from "lucide-react";

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  canManageGymRoutines?: boolean;
  hasSecurityPin: boolean;
  createdAt: string;
  lastSeen?: string;
  statusMessage?: string;
  lastEntryDate?: string | null;
  lastEntryType?: string | null;
  lastEntrySummary?: string | null;
  hasEntries?: boolean;
}

function formatRelativeTime(dateString?: string | null): string {
  if (!dateString) return "Never";
  try {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    if (diffMs < 0) return "Just now";
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return dateString;
  }
}

export default function AdminPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  // Selected user for password reset modal
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [newPin, setNewPin] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [togglingGymUserId, setTogglingGymUserId] = useState<string | null>(null);

  const userEmail = session?.user?.email?.toLowerCase();
  const isAuthorized = isAdminEmail(userEmail);

  const fetchUsers = async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/admin/users");
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
      } else {
        setErrorMessage("Failed to load user directory.");
      }
    } catch (err) {
      console.error("Error fetching users:", err);
      setErrorMessage("Network error loading users.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    } else if (status === "authenticated" && isAuthorized) {
      fetchUsers();
    }
  }, [status, isAuthorized, router]);

  const generateStrongPassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    const symbols = "!@#$%";
    let pwd = "";
    for (let i = 0; i < 7; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    pwd += symbols.charAt(Math.floor(Math.random() * symbols.length));
    for (let i = 0; i < 2; i++) {
      pwd += Math.floor(Math.random() * 10);
    }
    setNewPassword(pwd);
  };

  const generateRandomPin = () => {
    const pin = Math.floor(1000 + Math.random() * 9000).toString();
    setNewPin(pin);
  };

  const handleToggleGymPermission = async (user: AdminUser) => {
    const nextValue = !Boolean(user.canManageGymRoutines);
    setTogglingGymUserId(user.id);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/admin/users/gym-permission", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, canManageGymRoutines: nextValue }),
      });
      if (res.ok) {
        setUsers((prev) =>
          prev.map((item) =>
            item.id === user.id ? { ...item, canManageGymRoutines: nextValue } : item
          )
        );
      } else {
        const data = await res.json();
        setErrorMessage(data.error || "Failed to update Gym Trainer permission.");
      }
    } catch (err) {
      console.error("Error toggling gym permission:", err);
      setErrorMessage("Network error updating permission.");
    } finally {
      setTogglingGymUserId(null);
    }
  };

  const handleOpenResetModal = (user: AdminUser) => {
    setSelectedUser(user);
    setNewPassword("");
    setNewPin("");
    setResetSuccess(null);
    setErrorMessage(null);
    setCopied(false);
    generateStrongPassword();
  };

  const handleCloseModal = () => {
    setSelectedUser(null);
    setNewPassword("");
    setNewPin("");
    setResetSuccess(null);
    setErrorMessage(null);
    setCopied(false);
  };

  const handleExecuteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;

    if (!newPassword || newPassword.trim().length < 6) {
      setErrorMessage("Password must be at least 6 characters long.");
      return;
    }

    if (newPin && !/^\d{4,6}$/.test(newPin.trim())) {
      setErrorMessage("Security PIN must be a 4-to-6 digit number.");
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/admin/users/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: selectedUser.id,
          targetEmail: selectedUser.email,
          newPassword: newPassword.trim(),
          newSecurityPin: newPin ? newPin.trim() : undefined,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setResetSuccess(
          `Password successfully updated for ${selectedUser.name} (${selectedUser.email})!`
        );
        fetchUsers();
      } else {
        setErrorMessage(data.error || "Failed to reset password.");
      }
    } catch (err) {
      console.error("Reset error:", err);
      setErrorMessage("Network error executing password reset.");
    } finally {
      setSubmitting(false);
    }
  };

  const copyCredentialsText = () => {
    if (!selectedUser) return;
    const shareText = `*Personal Labs Login Credentials*\nAccount Email: ${selectedUser.email}\nNew Password: ${newPassword.trim()}${
      newPin ? `\nSecurity PIN: ${newPin.trim()}` : ""
    }\nLogin Link: ${window.location.origin}/login`;

    navigator.clipboard.writeText(shareText);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  // Filtered users list
  const filteredUsers = users.filter((u) => {
    const q = search.toLowerCase();
    return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
  });

  if (status === "loading" || loading) {
    return (
      <div className="relative min-h-screen bg-[#030308] flex flex-col justify-between">
        <Navigation />
        <div className="flex-grow flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 size={24} className="text-amber-400 animate-spin" />
            <p className="text-xs text-slate-500 uppercase tracking-widest font-mono">
              Loading Administrator Console...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="relative min-h-screen bg-[#030308] flex flex-col justify-between">
        <Navigation />
        <div className="flex-grow flex items-center justify-center px-4">
          <div className="glass-card max-w-md w-full p-8 rounded-2xl border border-red-500/20 text-center">
            <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 mx-auto mb-4">
              <AlertCircle size={24} />
            </div>
            <h3 className="text-base font-bold text-slate-100 uppercase tracking-wide">
              Access Restricted
            </h3>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              This administrative portal is exclusively authorized for system administrator accounts.
            </p>
            <button
              onClick={() => router.push("/dashboard")}
              className="mt-6 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
            >
              Return to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#030308] flex flex-col justify-between">
      <div className="cyber-grid"></div>

      <div className="relative z-10 flex flex-col flex-grow">
        <Navigation />

        <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 flex-grow">
          {/* Header */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-black uppercase font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center gap-1.5">
                  <Shield size={11} /> Admin Access Console
                </span>
                <span className="text-[10px] font-mono text-slate-500">
                  {users.length} Registered {users.length === 1 ? "User" : "Users"}
                </span>
                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/25 flex items-center gap-1">
                  <Activity size={10} /> {users.filter((u) => u.hasEntries).length} Active with entries
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black uppercase tracking-widest text-slate-100 mt-1">
                User Security & Password Portal
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Directly reset passwords, inspect recent site entries, and monitor active platform usage.
              </p>
            </div>

            {/* Actions & Search */}
            <div className="flex items-center gap-3 w-full md:w-auto flex-wrap">
              <a
                href="/wellness?tab=gym_routine"
                className="px-3.5 py-2 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/30 text-teal-300 text-xs font-bold uppercase tracking-wider transition-all inline-flex items-center gap-1.5 flex-shrink-0"
              >
                <Dumbbell size={14} />
                <span>Open Gym Routine</span>
              </a>

              <div className="relative flex-grow md:w-64">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                />
                <input
                  type="text"
                  placeholder="Search user name or email..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full bg-[#0c0c16] light:bg-white border border-white/10 light:border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 light:text-slate-900 placeholder:text-slate-500 outline-none focus:border-indigo-500 transition-all font-mono"
                />
              </div>

              <button
                onClick={fetchUsers}
                disabled={refreshing}
                className="p-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-slate-400 hover:text-slate-200 transition-all cursor-pointer flex-shrink-0"
                title="Refresh users directory"
              >
                <RefreshCw size={14} className={refreshing ? "animate-spin text-indigo-400" : ""} />
              </button>
            </div>
          </div>

          {/* Users Table / Card Grid */}
          <div className="glass-card rounded-2xl border border-white/10 overflow-hidden shadow-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.02] text-[10px] font-black uppercase tracking-wider text-slate-400 font-mono">
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Gym Trainer</th>
                    <th className="py-3 px-4">Security PIN</th>
                    <th className="py-3 px-4">Last Entry</th>
                    <th className="py-3 px-4 hidden md:table-cell">Joined Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-xs">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-500 font-mono text-xs">
                        No user accounts match your search.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const isCurrentUserAdmin = isAdminEmail(u.email) || u.role === "admin";
                      const isSelf = u.email.toLowerCase() === userEmail;

                      return (
                        <tr
                          key={u.id}
                          className="hover:bg-white/[0.02] transition-colors"
                        >
                          {/* User info */}
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white font-black text-xs shadow-md">
                                {u.name ? u.name.slice(0, 1).toUpperCase() : "U"}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-slate-200 truncate">
                                    {u.name}
                                  </span>
                                  {isSelf && (
                                    <span className="text-[9px] font-mono px-1.5 py-0.2 bg-indigo-500/20 text-indigo-300 rounded border border-indigo-500/30">
                                      You
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-400 font-mono truncate">
                                  {u.email}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* Role */}
                          <td className="py-3.5 px-4 font-mono">
                            {isCurrentUserAdmin ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1 w-max">
                                <Shield size={10} /> Admin
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-500/15 text-slate-400 border border-slate-500/20 w-max inline-block">
                                User
                              </span>
                            )}
                          </td>

                          {/* Gym Trainer Permission */}
                          <td className="py-3.5 px-4 font-mono">
                            {isCurrentUserAdmin ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-teal-500/15 text-teal-300 border border-teal-500/30 inline-flex items-center gap-1 w-max">
                                <Dumbbell size={10} /> Full Access
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleToggleGymPermission(u)}
                                disabled={togglingGymUserId === u.id}
                                className={`px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                                  u.canManageGymRoutines
                                    ? "bg-teal-500/20 text-teal-300 border-teal-500/40 hover:bg-rose-500/15 hover:text-rose-300 hover:border-rose-500/30"
                                    : "bg-teal-600/15 text-teal-300 border-teal-500/30 hover:bg-teal-600 hover:text-white"
                                }`}
                                title={
                                  u.canManageGymRoutines
                                    ? "Click to revoke Gym Routine & Guide access"
                                    : "Click to grant Gym Routine & Guide access"
                                }
                              >
                                {togglingGymUserId === u.id ? (
                                  <Loader2 size={11} className="animate-spin" />
                                ) : (
                                  <Dumbbell size={11} />
                                )}
                                <span>{u.canManageGymRoutines ? "Allowed (Revoke)" : "Grant Access"}</span>
                              </button>
                            )}
                          </td>

                          {/* Security PIN Status */}
                          <td className="py-3.5 px-4 font-mono">
                            {u.hasSecurityPin ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1 w-max">
                                <Check size={10} /> Configured
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center gap-1 w-max">
                                Not Configured
                              </span>
                            )}
                          </td>

                          {/* Last Entry / Site Usage */}
                          <td className="py-3.5 px-4 font-mono">
                            {u.lastEntryDate ? (
                              <div className="flex flex-col gap-1 min-w-[130px]">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className={`text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase tracking-wider ${
                                      u.lastEntryType === "Expense"
                                        ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                                        : u.lastEntryType === "Learning"
                                        ? "bg-indigo-500/15 text-indigo-400 border-indigo-500/30"
                                        : u.lastEntryType === "Food"
                                        ? "bg-rose-500/15 text-rose-400 border-rose-500/30"
                                        : u.lastEntryType === "Wellness"
                                        ? "bg-teal-500/15 text-teal-400 border-teal-500/30"
                                        : "bg-blue-500/15 text-blue-400 border-blue-500/30"
                                    }`}
                                  >
                                    {u.lastEntryType}
                                  </span>
                                  <span
                                    className="text-[11px] text-slate-300 font-medium truncate max-w-[150px]"
                                    title={u.lastEntrySummary || ""}
                                  >
                                    {u.lastEntrySummary}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1 text-[10px] text-slate-400">
                                  <Clock size={10} className="text-slate-500" />
                                  <span>{formatRelativeTime(u.lastEntryDate)}</span>
                                </div>
                              </div>
                            ) : (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-500/10 text-slate-500 border border-slate-500/20 w-max inline-block">
                                No entries yet
                              </span>
                            )}
                          </td>

                          {/* Created Date */}
                          <td className="py-3.5 px-4 hidden md:table-cell text-[11px] font-mono text-slate-400">
                            {new Date(u.createdAt).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </td>

                          {/* Action Button */}
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              {!isCurrentUserAdmin && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleGymPermission(u)}
                                  disabled={togglingGymUserId === u.id}
                                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase tracking-wider border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                                    u.canManageGymRoutines
                                      ? "bg-teal-500/20 text-teal-300 border-teal-500/40 hover:bg-rose-500/15 hover:text-rose-300 hover:border-rose-500/30"
                                      : "bg-teal-600/20 hover:bg-teal-600 text-teal-300 hover:text-white border-teal-500/30"
                                  }`}
                                >
                                  {togglingGymUserId === u.id ? (
                                    <Loader2 size={12} className="animate-spin" />
                                  ) : (
                                    <Dumbbell size={12} />
                                  )}
                                  <span>{u.canManageGymRoutines ? "Gym: On" : "Grant Gym"}</span>
                                </button>
                              )}
                              <button
                                onClick={() => handleOpenResetModal(u)}
                                className="px-3 py-1.5 rounded-xl bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 hover:border-indigo-500 text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer shadow-sm inline-flex items-center gap-1.5"
                              >
                                <KeyRound size={12} />
                                <span>Reset Password</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>

      {/* Interactive Password & PIN Reset Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fade-in">
          <div
            className="relative w-full max-w-md rounded-2xl bg-[#0c0c16] light:bg-white border border-white/10 light:border-slate-200 shadow-2xl p-6 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-4 border-b border-white/10 light:border-slate-200">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                  <KeyRound size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-slate-100 light:text-slate-900">
                    Reset User Credentials
                  </h3>
                  <p className="text-xs text-slate-400 light:text-slate-500 truncate max-w-[240px]">
                    {selectedUser.name} ({selectedUser.email})
                  </p>
                </div>
              </div>

              <button
                onClick={handleCloseModal}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-200 light:hover:text-slate-900 cursor-pointer transition-all"
              >
                <X size={18} />
              </button>
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div className="mt-4 p-3 rounded-xl bg-red-950/40 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
                <AlertCircle size={14} className="flex-shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Success State with Copy Box */}
            {resetSuccess ? (
              <div className="py-6 space-y-4">
                <div className="p-4 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-center">
                  <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto mb-2">
                    <CheckCircle2 size={22} />
                  </div>
                  <h4 className="text-sm font-bold text-slate-100 uppercase tracking-wide">
                    Credentials Reset Successfully
                  </h4>
                  <p className="text-xs text-slate-400 mt-1">
                    The new password is now active in the database.
                  </p>
                </div>

                {/* Credentials summary */}
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-1.5 font-mono text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Email:</span>
                    <span className="text-slate-200 font-bold">{selectedUser.email}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">New Password:</span>
                    <span className="text-indigo-400 font-black">{newPassword}</span>
                  </div>
                  {newPin && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Security PIN:</span>
                      <span className="text-amber-400 font-black">{newPin}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2 pt-2">
                  <button
                    onClick={copyCredentialsText}
                    className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold uppercase tracking-wider transition-all cursor-pointer shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2"
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copied ? "Copied to Clipboard!" : "Copy Details to Send to User"}</span>
                  </button>

                  <button
                    onClick={handleCloseModal}
                    className="w-full py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              /* Reset Form */
              <form onSubmit={handleExecuteReset} className="py-4 space-y-4">
                {/* Locked Account Email (Read-Only) */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Lock size={11} />
                    <span>Account Email (Locked — Cannot Be Changed)</span>
                  </label>
                  <input
                    type="email"
                    value={selectedUser.email}
                    readOnly
                    disabled
                    className="w-full bg-white/[0.02] border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-400 font-mono cursor-not-allowed opacity-80"
                  />
                </div>

                {/* New Password Field */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                      New Password (Min 6 chars)
                    </label>
                    <button
                      type="button"
                      onClick={generateStrongPassword}
                      className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer font-mono"
                    >
                      <Sparkles size={11} /> Auto-Generate
                    </button>
                  </div>

                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new password"
                      autoComplete="new-password"
                      required
                      minLength={6}
                      className="w-full bg-[#131322] border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-100 font-mono outline-none focus:border-indigo-500 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                    >
                      {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>

                {/* New Security PIN Field */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                      New Security PIN (Optional, 4-6 Digits)
                    </label>
                    <button
                      type="button"
                      onClick={generateRandomPin}
                      className="text-[10px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer font-mono"
                    >
                      <Sparkles size={11} /> Generate PIN
                    </button>
                  </div>

                  <input
                    type="text"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))}
                    placeholder="Leave blank to keep existing PIN"
                    maxLength={6}
                    className="w-full bg-[#131322] border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-100 font-mono outline-none focus:border-indigo-500"
                  />
                  <p className="text-[10px] text-slate-500">
                    If the user forgot their PIN, set a new PIN here so they can recover their account in the future.
                  </p>
                </div>

                {/* Action Buttons */}
                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold uppercase tracking-wider transition-all cursor-pointer shadow-lg shadow-indigo-500/25 flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {submitting ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        <span>Resetting...</span>
                      </>
                    ) : (
                      <>
                        <Check size={14} />
                        <span>Confirm & Reset</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
