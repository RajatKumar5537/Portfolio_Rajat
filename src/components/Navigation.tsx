"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  BookOpen, CreditCard, Apple, LayoutDashboard, LogOut, User, Sun, Moon, Activity, Heart, Timer, Square, SlidersHorizontal, Shield, KeyRound
} from "lucide-react";
import { useModules } from "@/lib/useModules";
import { isAdminEmail } from "@/lib/admin";
import ModuleSettingsModal from "@/components/ModuleSettingsModal";
import SecretChatModal from "@/components/SecretChatModal";
import UserPasswordModal from "@/components/UserPasswordModal";

export default function Navigation() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { modules } = useModules();
  const isAdmin = isAdminEmail(session?.user?.email) || (session?.user as any)?.role === "admin";
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Stealth Secret Chat Modal state & triple-click listener for Wellness navbar item
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const wellnessClickCountRef = useRef(0);
  const wellnessClickTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Poll unread chat messages for badge display
  const fetchUnreadChatCount = async () => {
    try {
      const res = await fetch("/api/chat/unread");
      if (res.ok) {
        const data = await res.json();
        setUnreadChatCount(data.unreadCount || 0);
      }
    } catch (_) {}
  };

  useEffect(() => {
    if (!session?.user) return;
    fetchUnreadChatCount();
    const interval = setInterval(fetchUnreadChatCount, 3000);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") fetchUnreadChatCount();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [session?.user]);

  // Listen for global custom event to open chat (e.g. from /wellness page title click)
  useEffect(() => {
    const handleOpenChat = () => setIsChatOpen(true);
    window.addEventListener("open-secret-chat", handleOpenChat);
    return () => window.removeEventListener("open-secret-chat", handleOpenChat);
  }, []);

  const handleWellnessClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    wellnessClickCountRef.current += 1;
    if (wellnessClickTimerRef.current) clearTimeout(wellnessClickTimerRef.current);

    if (wellnessClickCountRef.current >= 3) {
      e.preventDefault();
      wellnessClickCountRef.current = 0;
      setIsChatOpen(true);
    } else {
      // If user is already on /wellness, prevent redundant reload/scroll jumps while clicking
      if (pathname === "/wellness") {
        e.preventDefault();
      }
      wellnessClickTimerRef.current = setTimeout(() => {
        wellnessClickCountRef.current = 0;
      }, 1500);
    }
  };

  // Global persistent study stopwatch widget states
  const [stopwatchActive, setStopwatchActive] = useState(false);
  const [stopwatchSeconds, setStopwatchSeconds] = useState(0);
  const globalTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Safeguard: Ensure any dangling modal scroll locks on body or html are safely cleared on page navigation
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.body.style.removeProperty("overflow");
      document.body.style.removeProperty("position");
      document.body.style.removeProperty("top");
      document.body.style.removeProperty("width");
      document.body.style.removeProperty("height");
      document.body.style.removeProperty("touch-action");
      document.documentElement.style.removeProperty("overflow");
    }
  }, [pathname]);

  useEffect(() => {
    const checkStopwatch = () => {
      const active = localStorage.getItem("study_stopwatch_is_active") === "true";
      setStopwatchActive(active);

      if (active) {
        const startTime = Number(localStorage.getItem("study_stopwatch_start_time") || Date.now());
        const accumulated = Number(localStorage.getItem("study_stopwatch_accumulated_seconds") || 0);
        const elapsed = Math.round((Date.now() - startTime) / 1000) + accumulated;
        setStopwatchSeconds(elapsed);

        // Start interval
        if (globalTimerRef.current) clearInterval(globalTimerRef.current);
        globalTimerRef.current = setInterval(() => {
          const currentElapsed = Math.round((Date.now() - startTime) / 1000) + accumulated;
          setStopwatchSeconds(currentElapsed);
        }, 1000);
      } else {
        if (globalTimerRef.current) {
          clearInterval(globalTimerRef.current);
          globalTimerRef.current = null;
        }
        setStopwatchSeconds(0);
      }
    };

    checkStopwatch();

    window.addEventListener("study-stopwatch-changed", checkStopwatch);
    // Also listen to storage events to sync across multiple tabs
    window.addEventListener("storage", checkStopwatch);

    return () => {
      window.removeEventListener("study-stopwatch-changed", checkStopwatch);
      window.removeEventListener("storage", checkStopwatch);
      if (globalTimerRef.current) clearInterval(globalTimerRef.current);
    };
  }, []);

  const handleStopPersistentSession = async () => {
    const savedTaskId = localStorage.getItem("study_stopwatch_task_id") || null;
    const savedTopic = localStorage.getItem("study_stopwatch_task_topic") || "Algorithms Practice";

    const topicName = prompt("What did you study during this session?", savedTopic);
    if (topicName === null) return; // Discard click

    const finalTopic = topicName.trim() || savedTopic || "Algorithms Practice";
    const minutes = Math.max(1, Math.round(stopwatchSeconds / 60));

    // Clear local storage persistent states
    localStorage.removeItem("study_stopwatch_is_active");
    localStorage.removeItem("study_stopwatch_start_time");
    localStorage.removeItem("study_stopwatch_accumulated_seconds");
    localStorage.removeItem("study_stopwatch_task_topic");
    localStorage.removeItem("study_stopwatch_task_id");
    
    // Notify all listeners
    window.dispatchEvent(new Event("study-stopwatch-changed"));

    try {
      if (savedTaskId) {
        await fetch(`/api/tracking/study?id=${savedTaskId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topic: finalTopic,
            durationMinutes: minutes,
            status: "completed",
            completed: true,
          }),
        });
      } else {
        await fetch("/api/tracking/study", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topic: finalTopic,
            durationMinutes: minutes,
            status: "completed",
            completed: true,
          }),
        });
      }
    } catch (err) {
      console.error("Error saving persistent study log:", err);
    }
  };

  const formatStopwatch = (totalSecs: number) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    return `${hrs > 0 ? String(hrs).padStart(2, '0') + ':' : ''}${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowProfileDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme") as "dark" | "light";
    if (savedTheme) {
      setTheme(savedTheme);
      document.documentElement.classList.toggle("light", savedTheme === "light");
      document.documentElement.classList.toggle("dark", savedTheme === "dark");
    } else {
      document.documentElement.classList.add("dark");
    }
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    localStorage.setItem("theme", nextTheme);
    document.documentElement.classList.toggle("light", nextTheme === "light");
    document.documentElement.classList.toggle("dark", nextTheme === "dark");
  };

  const allLinks = [
    { key: "dashboard", href: "/dashboard", label: "Dashboard", icon: <LayoutDashboard size={16} />, visible: true },
    { key: "expenses", href: "/expenses", label: "Expenses", icon: <CreditCard size={16} />, visible: modules.expenses },
    { key: "learning", href: "/learning", label: "Learning", icon: <BookOpen size={16} />, visible: modules.learning },
    { key: "food", href: "/food", label: "Food Log", icon: <Apple size={16} />, visible: modules.food },
    { key: "wellness", href: "/wellness", label: "Wellness", icon: <Heart size={16} />, visible: modules.wellness },
  ];
  const links = allLinks.filter((l) => l.visible);

  return (
    <>
      <header className="relative z-20 w-full nav-header">
      <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-1 sm:gap-4">

        {/* Brand Link to Dashboard */}
        <Link href="/dashboard" className="flex items-center gap-2 group cursor-pointer select-none">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white group-hover:scale-105 transition-all shadow-md shadow-indigo-500/10">
            <Activity size={16} className="animate-pulse" />
          </div>
          <div className="hidden sm:block">
          <h1 className="text-sm font-black uppercase tracking-widest text-slate-200 light:text-slate-850 group-hover:text-indigo-400 light:group-hover:text-indigo-600 transition-all">Personal Labs</h1>
            <p className="text-[9px] uppercase tracking-wider text-slate-500 light:text-slate-600">
              {session?.user?.name ? `${session.user.name.split(" ")[0]}'s` : "System"} Growth Core
            </p>
          </div>
        </Link>

        {/* Links (Filtered dynamically by active feature modules) */}
        <nav className="flex items-center gap-1 sm:gap-2">
          {links.map((link) => {
            const isActive = pathname === link.href;
            const isWellness = link.key === "wellness";

            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={isWellness ? handleWellnessClick : undefined}
                className={`flex items-center gap-1 px-1.5 py-1 sm:px-3 sm:py-1.5 rounded-xl text-[10px] sm:text-xs font-bold uppercase tracking-wider transition-all nav-link ${
                  isActive ? "nav-link-active" : ""
                } ${isWellness && unreadChatCount > 0 ? "text-amber-400 font-black animate-pulse" : ""}`}
                title={isWellness ? "Wellness Tracker (Triple-click for Secret Chat)" : link.label}
              >
                {link.icon}
                <span className="hidden md:inline">{link.label}</span>
                {isWellness && unreadChatCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 text-[9px] font-black text-white bg-amber-500 rounded-full shadow animate-pulse font-mono">
                    {unreadChatCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>


        {/* Settings, Profile, Theme Switcher & LogOut */}
        <div className="flex items-center gap-2 sm:gap-4">
          <div ref={dropdownRef} className="relative">
            <button
              onClick={() => setShowProfileDropdown(!showProfileDropdown)}
              className="profile-3d-card flex items-center gap-1 text-[10px] sm:text-xs font-bold text-slate-400 light:text-slate-800 hover:text-slate-200 light:hover:text-slate-950 px-1.5 py-1 sm:px-3 sm:py-1.5 rounded-xl cursor-pointer transition-all focus:outline-none"
              title="View Profile Info"
            >
              <User size={12} className="text-indigo-600 dark:text-indigo-400 flex-shrink-0" />
              <span className="hidden sm:inline max-w-[100px] truncate">{session?.user?.name || "User"}</span>
              <span className="inline sm:hidden font-bold">{session?.user?.name ? session.user.name.split(" ")[0].slice(0, 1).toUpperCase() : "U"}</span>
            </button>

            {showProfileDropdown && (
              <div className="absolute right-0 mt-2 w-56 rounded-xl border border-white/10 light:border-slate-200 bg-[#0c0c16] light:bg-white backdrop-blur-xl shadow-2xl p-3 text-xs space-y-1 z-30">
                <p className="text-[10px] uppercase font-bold text-slate-500 light:text-slate-400 tracking-wider">Logged In As</p>
                <p className="font-bold text-slate-200 light:text-slate-900 truncate">{session?.user?.name || "User"}</p>
                <p className="text-[10px] text-slate-450 light:text-slate-500 truncate">{session?.user?.email || "No Email Associated"}</p>
                <div className="pt-2 mt-2 border-t border-white/10 light:border-slate-200 space-y-1">
                  {isAdmin && (
                    <Link
                      href="/admin"
                      onClick={() => setShowProfileDropdown(false)}
                      className="w-full text-left flex items-center gap-2 text-amber-400 light:text-amber-600 hover:underline font-bold text-[11px] py-1 cursor-pointer"
                    >
                      <Shield size={12} />
                      <span>Admin Portal (Reset Passwords)</span>
                    </Link>
                  )}
                  <button
                    onClick={() => {
                      setShowProfileDropdown(false);
                      setShowPasswordModal(true);
                    }}
                    className="w-full text-left flex items-center gap-2 text-teal-400 light:text-teal-600 hover:underline font-bold text-[11px] py-1 cursor-pointer"
                  >
                    <KeyRound size={12} />
                    <span>Reset Password &amp; PIN</span>
                  </button>
                  <button
                    onClick={() => {
                      setShowProfileDropdown(false);
                      setShowSettingsModal(true);
                    }}
                    className="w-full text-left flex items-center gap-2 text-indigo-400 light:text-indigo-600 hover:underline font-bold text-[11px] py-1 cursor-pointer"
                  >
                    <SlidersHorizontal size={12} />
                    <span>Configure Modules</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Admin Portal Header Button */}
          {isAdmin && (
            <Link
              href="/admin"
              className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-bold text-[10px] uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-sm"
              title="Admin Security & Password Portal"
            >
              <Shield size={12} className="text-amber-400 flex-shrink-0" />
              <span className="hidden sm:inline">Admin</span>
            </Link>
          )}

          {/* Module Settings Modal Button */}
          <button
            onClick={() => setShowSettingsModal(true)}
            className="p-1.5 sm:p-2 rounded-xl bg-slate-100 dark:bg-white/[0.02] hover:bg-slate-200 dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/5 text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer transition-all flex items-center justify-center"
            title="Feature Modules & Navigation Settings"
          >
            <SlidersHorizontal size={12} />
          </button>

          <button
            onClick={toggleTheme}
            className="p-1.5 sm:p-2 rounded-xl bg-slate-100 dark:bg-white/[0.02] hover:bg-slate-200 dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/5 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer transition-all flex items-center justify-center"
            title="Toggle Theme"
          >
            {theme === "dark" ? <Sun size={12} /> : <Moon size={12} />}
          </button>

          <button
            onClick={() => {
              if (window.confirm("Are you sure you want to log out?")) {
                signOut({ callbackUrl: "/" });
              }
            }}
            className="flex items-center gap-1 bg-red-50 dark:bg-red-950/20 hover:bg-red-100 dark:hover:bg-red-950/40 border border-red-200 dark:border-red-500/10 hover:border-red-300 dark:hover:border-red-500/25 text-red-600 dark:text-red-400 text-[10px] font-bold uppercase tracking-widest p-1.5 sm:px-3 sm:py-2 rounded-xl cursor-pointer transition-all"
            title="Log Out"
          >
            <LogOut size={12} />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>

    </header>

    {/* Persistent Floating Stopwatch Widget (visible only when active and learning module is enabled) */}
    {stopwatchActive && modules.learning && (
      <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 flex items-center gap-2 sm:gap-3 bg-[#0d0d1a]/95 light:bg-white/95 border border-teal-500/30 light:border-teal-500/20 backdrop-blur-xl shadow-2xl p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl animate-pulse-subtle transition-all">
        <div className="relative flex items-center justify-center flex-shrink-0">
          <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-teal-500 animate-ping absolute" />
          <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-teal-500 relative" />
        </div>

        <div className="flex flex-col text-left">
          <span className="hidden sm:inline text-[8px] font-black uppercase tracking-wider text-slate-500 light:text-slate-400">Study Session Active</span>
          <span className="text-xs sm:text-sm font-black font-mono tracking-widest text-slate-100 light:text-slate-800">{formatStopwatch(stopwatchSeconds)}</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 border-l border-white/10 light:border-slate-200 pl-2 sm:pl-3">
          <Link
            href="/learning"
            className="text-[8px] sm:text-[9px] font-bold text-indigo-400 light:text-indigo-600 hover:underline hover:text-indigo-300 light:hover:text-indigo-500 whitespace-nowrap"
          >
            Console
          </Link>
          <button
            onClick={handleStopPersistentSession}
            className="flex items-center gap-1 bg-red-600 hover:bg-red-500 text-white text-[8px] sm:text-[9px] font-bold uppercase tracking-wider px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg border border-red-500/20 shadow-md transition-all cursor-pointer whitespace-nowrap"
            title="Stop and save session"
          >
            <Square size={8} fill="currentColor" />
            <span>Stop</span>
          </button>
        </div>
      </div>
    )}

    {/* Feature Modules Settings Modal */}
    <ModuleSettingsModal
      isOpen={showSettingsModal}
      onClose={() => setShowSettingsModal(false)}
    />

    {/* User Password & Security PIN Modal */}
    <UserPasswordModal
      isOpen={showPasswordModal}
      onClose={() => setShowPasswordModal(false)}
      userEmail={session?.user?.email || ""}
      userName={session?.user?.name || ""}
    />

    {/* Stealth Secret Chat Modal */}
    <SecretChatModal
      isOpen={isChatOpen}
      onClose={() => setIsChatOpen(false)}
      onMessagesRead={fetchUnreadChatCount}
    />
  </>
  );
}
