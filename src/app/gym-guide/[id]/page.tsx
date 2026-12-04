"use client";

import React, { useState, useEffect, use } from "react";
import {
  Dumbbell,
  User,
  Printer,
  Copy,
  Check,
  Calendar,
  Info,
  AlertCircle,
  Loader2,
  CheckCircle2,
  RotateCcw,
  LayoutGrid,
  ListChecks,
  Sparkles,
  Sun,
  Moon,
  Building2,
  QrCode,
} from "lucide-react";
import QrCodeModal from "@/components/QrCodeModal";

interface RoutineExercise {
  name: string;
  sets: string;
  reps?: string;
  notes?: string;
}

interface RoutineDay {
  dayLabel: string;
  focusTitle: string;
  exercises: RoutineExercise[];
}

interface PublicGymRoutine {
  shareId: string;
  title: string;
  trainerName: string;
  gymName?: string;
  memberName?: string;
  goal?: string;
  guideNotes?: string;
  days: RoutineDay[];
  viewCount?: number;
  updatedAt?: string;
}

const DAY_ACCENTS = [
  {
    badge: "bg-teal-500/15 text-teal-400 light:text-teal-700 border-teal-500/30 light:border-teal-300",
    headerBg: "from-teal-500/15 via-cyan-500/5 to-transparent light:from-teal-50 light:via-cyan-50/40 light:to-white",
    pill: "bg-teal-500/15 text-teal-300 light:bg-teal-100 light:text-teal-800 border-teal-500/30 light:border-teal-300",
    indexBg: "bg-teal-500/15 text-teal-300 light:bg-teal-100 light:text-teal-700",
  },
  {
    badge: "bg-indigo-500/15 text-indigo-400 light:text-indigo-700 border-indigo-500/30 light:border-indigo-300",
    headerBg: "from-indigo-500/15 via-purple-500/5 to-transparent light:from-indigo-50 light:via-purple-50/40 light:to-white",
    pill: "bg-indigo-500/15 text-indigo-300 light:bg-indigo-100 light:text-indigo-800 border-indigo-500/30 light:border-indigo-300",
    indexBg: "bg-indigo-500/15 text-indigo-300 light:bg-indigo-100 light:text-indigo-700",
  },
  {
    badge: "bg-amber-500/15 text-amber-400 light:text-amber-700 border-amber-500/30 light:border-amber-300",
    headerBg: "from-amber-500/15 via-orange-500/5 to-transparent light:from-amber-50 light:via-orange-50/40 light:to-white",
    pill: "bg-amber-500/15 text-amber-300 light:bg-amber-100 light:text-amber-800 border-amber-500/30 light:border-amber-300",
    indexBg: "bg-amber-500/15 text-amber-300 light:bg-amber-100 light:text-amber-700",
  },
  {
    badge: "bg-emerald-500/15 text-emerald-400 light:text-emerald-700 border-emerald-500/30 light:border-emerald-300",
    headerBg: "from-emerald-500/15 via-teal-500/5 to-transparent light:from-emerald-50 light:via-teal-50/40 light:to-white",
    pill: "bg-emerald-500/15 text-emerald-300 light:bg-emerald-100 light:text-emerald-800 border-emerald-500/30 light:border-emerald-300",
    indexBg: "bg-emerald-500/15 text-emerald-300 light:bg-emerald-100 light:text-emerald-700",
  },
];

export default function PublicGymGuidePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const shareId = resolvedParams.id;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [routine, setRoutine] = useState<PublicGymRoutine | null>(null);
  const [viewMode, setViewMode] = useState<"cards" | "checklist">("cards");
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [filterDayIdx, setFilterDayIdx] = useState<number | "all">("all");
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const saved = localStorage.getItem(`gym_guide_checked_${shareId}`);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    if (typeof window === "undefined") return "dark";
    const saved = localStorage.getItem("theme");
    return saved === "light" ? "light" : "dark";
  });

  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("theme", next);
  };

  useEffect(() => {
    async function loadRoutine() {
      try {
        setLoading(true);
        const res = await fetch(`/api/gym-guide/${shareId}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Gym routine not found.");
        }
        setRoutine(data);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Unable to load this gym routine.";
        setError(message);
      } finally {
        setLoading(false);
      }
    }
    loadRoutine();
  }, [shareId]);

  const toggleExerciseCheck = (dayIdx: number, exIdx: number) => {
    const key = `${dayIdx}-${exIdx}`;
    const next = { ...checkedMap, [key]: !checkedMap[key] };
    setCheckedMap(next);
    try {
      localStorage.setItem(`gym_guide_checked_${shareId}`, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const resetChecks = () => {
    setCheckedMap({});
    try {
      localStorage.removeItem(`gym_guide_checked_${shareId}`);
    } catch {
      // ignore
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="relative min-h-screen bg-background flex items-center justify-center p-6">
        <div className="cyber-grid" />
        <div className="relative z-10 flex flex-col items-center gap-3">
          <Loader2 size={28} className="animate-spin text-teal-400" />
          <p className="text-xs font-mono uppercase tracking-widest text-slate-400 light:text-slate-600">
            Loading Gym Routine...
          </p>
        </div>
      </div>
    );
  }

  if (error || !routine) {
    return (
      <div className="relative min-h-screen bg-background flex items-center justify-center p-6">
        <div className="cyber-grid" />
        <div className="relative z-10 glass-card max-w-md w-full p-8 rounded-2xl text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
            <AlertCircle size={24} />
          </div>
          <h1 className="text-lg font-black uppercase tracking-wider text-slate-100 light:text-slate-900">
            Routine Unavailable
          </h1>
          <p className="text-xs text-slate-400 light:text-slate-600 leading-relaxed">
            {error || "This gym routine link may have been set to private or removed by the trainer."}
          </p>
        </div>
      </div>
    );
  }

  const totalExercises = routine.days.reduce(
    (sum, d) => sum + (d.exercises ? d.exercises.length : 0),
    0
  );
  const activeDay = routine.days[selectedDayIdx] || routine.days[0];
  const visibleDays =
    filterDayIdx === "all"
      ? routine.days.map((d, idx) => ({ day: d, idx }))
      : routine.days[filterDayIdx]
      ? [{ day: routine.days[filterDayIdx], idx: filterDayIdx }]
      : [];

  return (
    <div className="relative min-h-screen bg-background print:bg-white print:text-black">
      <div className="cyber-grid print:hidden" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Hero / Header Card */}
        <div className="glass-card p-6 sm:p-7 rounded-2xl print:bg-white print:border print:border-slate-300 print:shadow-none">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg bg-teal-500/15 text-teal-400 light:bg-teal-100 light:text-teal-800 border border-teal-500/30 light:border-teal-300">
                  <Dumbbell size={12} />
                  Gym Routine &amp; Guide
                </span>
                {routine.gymName && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 light:bg-amber-100 light:text-amber-800 border border-amber-500/30 light:border-amber-300">
                    <Building2 size={11} />
                    {routine.gymName}
                  </span>
                )}
                {routine.goal && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-indigo-500/15 text-indigo-300 light:bg-indigo-100 light:text-indigo-800 border border-indigo-500/30 light:border-indigo-300">
                    <Sparkles size={11} />
                    {routine.goal}
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-100 light:text-slate-900 print:text-black">
                {routine.title}
              </h1>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400 light:text-slate-600 print:text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <User size={13} className="text-teal-400 light:text-teal-600" />
                  <span>
                    Trainer:{" "}
                    <strong className="text-slate-200 light:text-slate-900 print:text-black">
                      {routine.trainerName}
                    </strong>
                  </span>
                </span>
                {routine.memberName && (
                  <span className="inline-flex items-center gap-1.5">
                    <span>
                      Prepared for:{" "}
                      <strong className="text-amber-300 light:text-amber-700 print:text-black">
                        {routine.memberName}
                      </strong>
                    </span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Calendar size={13} className="text-indigo-400 light:text-indigo-600" />
                  <span>
                    {routine.days.length} Days / Week • {totalExercises} Exercises
                  </span>
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 print:hidden">
              <div className="flex items-center p-1 rounded-xl bg-white/[0.04] light:bg-slate-100 border border-white/10 light:border-slate-200">
                <button
                  type="button"
                  onClick={() => setViewMode("cards")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                    viewMode === "cards"
                      ? "bg-teal-500/20 text-teal-300 light:bg-white light:text-teal-700 border border-teal-500/30 light:border-slate-200 shadow-sm"
                      : "text-slate-400 light:text-slate-600 hover:text-slate-200 light:hover:text-slate-900 border border-transparent"
                  }`}
                >
                  <LayoutGrid size={13} />
                  <span>Routine Cards</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("checklist")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                    viewMode === "checklist"
                      ? "bg-teal-500/20 text-teal-300 light:bg-white light:text-teal-700 border border-teal-500/30 light:border-slate-200 shadow-sm"
                      : "text-slate-400 light:text-slate-600 hover:text-slate-200 light:hover:text-slate-900 border border-transparent"
                  }`}
                >
                  <ListChecks size={13} />
                  <span>Workout Mode</span>
                </button>
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] light:bg-slate-100 light:hover:bg-slate-200 border border-white/10 light:border-slate-300 text-slate-200 light:text-slate-800 inline-flex items-center justify-center cursor-pointer transition-all"
                title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              >
                {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
              </button>

              <button
                type="button"
                onClick={() => setShowQr(true)}
                className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 light:bg-amber-100 light:hover:bg-amber-200 border border-amber-500/30 light:border-amber-300 text-xs font-bold text-amber-300 light:text-amber-800 inline-flex items-center gap-1.5 cursor-pointer transition-all"
                title="Show QR Code to share"
              >
                <QrCode size={13} />
                <span>QR</span>
              </button>

              <button
                type="button"
                onClick={handleCopyLink}
                className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] light:bg-slate-100 light:hover:bg-slate-200 border border-white/10 light:border-slate-300 text-xs font-bold text-slate-200 light:text-slate-800 inline-flex items-center gap-1.5 cursor-pointer transition-all"
              >
                {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                <span>{copied ? "Copied!" : "Copy Link"}</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all shadow-lg shadow-teal-500/20"
              >
                <Printer size={13} />
                <span>Print / PDF</span>
              </button>
            </div>
          </div>

          {/* Trainer's Guide & Notes */}
          {routine.guideNotes && (
            <div className="mt-5 p-4 rounded-xl bg-teal-500/10 light:bg-teal-50 border border-teal-500/25 light:border-teal-200 flex items-start gap-3">
              <Info size={16} className="text-teal-400 light:text-teal-700 flex-shrink-0 mt-0.5" />
              <div className="text-xs text-slate-200 light:text-slate-800 leading-relaxed whitespace-pre-line">
                <strong className="uppercase tracking-wider text-[10px] text-teal-300 light:text-teal-800 block mb-0.5">
                  Trainer&apos;s Guide &amp; Notes
                </strong>
                {routine.guideNotes}
              </div>
            </div>
          )}
        </div>

        {/* Main Content: Modern Day Cards OR Interactive Workout Checklist */}
        {viewMode === "cards" ? (
          <div className="space-y-5">
            {/* Day Filter Pills */}
            {routine.days.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => setFilterDayIdx("all")}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                    filterDayIdx === "all"
                      ? "bg-teal-500/20 text-teal-300 light:bg-teal-600 light:text-white border-teal-500/40"
                      : "bg-white/[0.03] light:bg-white text-slate-400 light:text-slate-600 border-white/10 light:border-slate-200 hover:text-slate-200 light:hover:text-slate-900"
                  }`}
                >
                  All Days ({routine.days.length})
                </button>
                {routine.days.map((d, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setFilterDayIdx(idx)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                      filterDayIdx === idx
                        ? "bg-teal-500/20 text-teal-300 light:bg-teal-600 light:text-white border-teal-500/40"
                        : "bg-white/[0.03] light:bg-white text-slate-400 light:text-slate-600 border-white/10 light:border-slate-200 hover:text-slate-200 light:hover:text-slate-900"
                    }`}
                  >
                    {d.dayLabel} • {d.focusTitle}
                  </button>
                ))}
              </div>
            )}

            {/* Day Cards Grid */}
            <div
              className={`grid gap-5 ${
                visibleDays.length === 1
                  ? "grid-cols-1 max-w-2xl mx-auto"
                  : "grid-cols-1 md:grid-cols-2"
              }`}
            >
              {visibleDays.map(({ day, idx }) => {
                const accent = DAY_ACCENTS[idx % DAY_ACCENTS.length];
                return (
                  <div
                    key={idx}
                    className="glass-card rounded-2xl overflow-hidden flex flex-col print:bg-white print:border print:border-slate-300 print:shadow-none print:break-inside-avoid"
                  >
                    {/* Day Card Header */}
                    <div
                      className={`p-5 bg-gradient-to-r ${accent.headerBg} border-b border-white/10 light:border-slate-200 flex items-center justify-between gap-3`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider border ${accent.badge}`}
                        >
                          {day.dayLabel}
                        </span>
                        <div>
                          <h2 className="text-base sm:text-lg font-black text-slate-100 light:text-slate-900 print:text-black">
                            {day.focusTitle}
                          </h2>
                          <p className="text-[11px] text-slate-400 light:text-slate-500">
                            {day.exercises.length}{" "}
                            {day.exercises.length === 1 ? "exercise" : "exercises"}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Exercises Stack */}
                    <div className="p-4 space-y-2.5 flex-1">
                      {day.exercises.length === 0 ? (
                        <p className="text-xs text-slate-500 text-center py-6">
                          Rest / Active Recovery
                        </p>
                      ) : (
                        day.exercises.map((ex, exIdx) => (
                          <div
                            key={exIdx}
                            className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] light:bg-slate-50/90 border border-white/[0.06] light:border-slate-200/80 hover:border-teal-500/30 transition-colors print:bg-white print:border-slate-200"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-black font-mono flex-shrink-0 ${accent.indexBg}`}
                              >
                                {String(exIdx + 1).padStart(2, "0")}
                              </span>
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-slate-100 light:text-slate-900 truncate print:text-black">
                                  {ex.name}
                                </p>
                                {ex.notes && (
                                  <p className="text-[11px] text-slate-400 light:text-slate-600 mt-0.5">
                                    {ex.notes}
                                  </p>
                                )}
                              </div>
                            </div>

                            {(ex.sets || ex.reps) && (
                              <div className="flex items-center gap-1.5 flex-shrink-0">
                                <span
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold font-mono border ${accent.pill}`}
                                >
                                  {[ex.sets, ex.reps ? `${ex.reps} reps` : ""]
                                    .filter(Boolean)
                                    .join(" × ")}
                                </span>
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Interactive Workout Checklist Mode */
          <div className="space-y-4 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {routine.days.map((day, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedDayIdx(idx)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                      selectedDayIdx === idx
                        ? "bg-teal-500/20 text-teal-300 light:bg-teal-600 light:text-white border-teal-500/40 shadow"
                        : "bg-white/[0.03] light:bg-white text-slate-400 light:text-slate-600 border-white/10 light:border-slate-200 hover:text-slate-200 light:hover:text-slate-900"
                    }`}
                  >
                    {day.dayLabel}: {day.focusTitle}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={resetChecks}
                className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] light:bg-slate-100 light:hover:bg-slate-200 border border-white/10 light:border-slate-300 text-[11px] font-bold text-slate-300 light:text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw size={12} />
                <span>Reset Checks</span>
              </button>
            </div>

            {activeDay && (
              <div className="glass-card p-5 sm:p-6 rounded-2xl space-y-3">
                <div className="flex items-center justify-between pb-3 border-b border-white/10 light:border-slate-200">
                  <div className="flex items-center gap-2.5">
                    <span className="px-2.5 py-1 rounded-lg bg-teal-500/15 text-teal-300 light:bg-teal-100 light:text-teal-800 border border-teal-500/30 text-xs font-black uppercase">
                      {activeDay.dayLabel}
                    </span>
                    <h2 className="text-base sm:text-lg font-black text-slate-100 light:text-slate-900">
                      {activeDay.focusTitle}
                    </h2>
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-400 light:text-slate-600">
                    {
                      activeDay.exercises.filter(
                        (_, exIdx) => checkedMap[`${selectedDayIdx}-${exIdx}`]
                      ).length
                    }{" "}
                    / {activeDay.exercises.length} completed
                  </span>
                </div>

                <div className="space-y-2.5">
                  {activeDay.exercises.map((ex, exIdx) => {
                    const isChecked = Boolean(checkedMap[`${selectedDayIdx}-${exIdx}`]);
                    return (
                      <button
                        key={exIdx}
                        type="button"
                        onClick={() => toggleExerciseCheck(selectedDayIdx, exIdx)}
                        className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                          isChecked
                            ? "bg-emerald-500/10 light:bg-emerald-50 border-emerald-500/30 light:border-emerald-300 text-slate-400 light:text-slate-500"
                            : "bg-white/[0.03] hover:bg-white/[0.06] light:bg-slate-50 light:hover:bg-slate-100 border-white/10 light:border-slate-200 text-slate-100 light:text-slate-900"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <CheckCircle2
                            size={19}
                            className={
                              isChecked
                                ? "text-emerald-400 light:text-emerald-600 flex-shrink-0"
                                : "text-slate-500 light:text-slate-400 flex-shrink-0"
                            }
                          />
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-bold truncate ${
                                isChecked ? "line-through opacity-75" : ""
                              }`}
                            >
                              {ex.name}
                            </p>
                            {ex.notes && (
                              <p className="text-[11px] text-slate-400 light:text-slate-600 mt-0.5">
                                {ex.notes}
                              </p>
                            )}
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-teal-500/15 text-teal-300 light:bg-teal-100 light:text-teal-800 border border-teal-500/30 light:border-teal-300 flex-shrink-0">
                          {[ex.sets, ex.reps ? `${ex.reps} reps` : ""].filter(Boolean).join(" × ")}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        <footer className="text-center pt-4 pb-2 text-[11px] text-slate-500 light:text-slate-600 print:text-slate-600">
          {routine.gymName ? `${routine.gymName} • ` : ""}Gym Routine &amp; Training Guide
        </footer>
      </div>

      <QrCodeModal
        isOpen={showQr}
        onClose={() => setShowQr(false)}
        url={typeof window !== "undefined" ? window.location.href : ""}
        title={routine.title}
        subtitle={[
          routine.gymName,
          routine.memberName ? `Member: ${routine.memberName}` : "",
          `Trainer: ${routine.trainerName}`,
        ]
          .filter(Boolean)
          .join(" • ")}
      />
    </div>
  );
}
