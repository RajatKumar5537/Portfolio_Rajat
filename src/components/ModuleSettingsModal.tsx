"use client";

import React from "react";
import { CreditCard, BookOpen, Apple, Heart, SlidersHorizontal, X, Check, ShieldCheck, Lock, Landmark } from "lucide-react";
import { useModules } from "@/lib/useModules";

interface ModuleSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ModuleSettingsModal({ isOpen, onClose }: ModuleSettingsModalProps) {
  const { modules, updateModule } = useModules();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-fade-in">
      <div
        className="relative w-full max-w-lg rounded-2xl bg-[#0c0c16] light:bg-white border border-white/10 light:border-slate-200 shadow-2xl p-6 overflow-hidden max-h-[90vh] flex flex-col justify-between"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-white/10 light:border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 light:text-indigo-600 shadow-inner">
              <SlidersHorizontal size={20} />
            </div>
            <div>
              <h3 className="text-base font-black tracking-wide text-slate-100 light:text-slate-900 uppercase">
                Feature Modules
              </h3>
              <p className="text-xs text-slate-400 light:text-slate-500">
                Customize active tools in navigation and reports
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 light:hover:text-slate-900 hover:bg-white/5 light:hover:bg-slate-100 transition-all cursor-pointer"
            title="Close Settings"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modules List */}
        <div className="py-4 space-y-3 overflow-y-auto">
          {/* Expenses (Default Core) */}
          <div className="p-3.5 rounded-xl border border-purple-500/30 bg-purple-950/15 light:bg-purple-50/50 flex items-center justify-between gap-3 transition-all">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-purple-500/20 text-purple-400 light:text-purple-600 flex items-center justify-center flex-shrink-0">
                <CreditCard size={18} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-bold text-slate-200 light:text-slate-900 truncate">
                    Expenses & Budget
                  </h4>
                  <span className="text-[9px] font-black uppercase font-mono px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 light:text-purple-700 border border-purple-500/30 flex items-center gap-1">
                    <Lock size={9} /> Default
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 light:text-slate-500 truncate">
                  Ledger, income, expense categories, budgets & savings
                </p>
              </div>
            </div>

            {/* Permanent Active Switch */}
            <div
              className="relative inline-flex h-6 w-11 flex-shrink-0 cursor-not-allowed items-center rounded-full bg-purple-600 transition-colors opacity-80"
              title="Expenses is the core tracker and is always enabled"
            >
              <span className="inline-block h-4 w-4 transform rounded-full bg-white transition-transform translate-x-6" />
            </div>
          </div>

          {/* Wealth, SIP & Provident Fund Hub (Optional for Expenses) */}
          <div className="p-3.5 rounded-xl border border-white/5 light:border-slate-200 bg-white/[0.02] light:bg-slate-50/60 hover:border-teal-500/30 transition-all flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-teal-500/20 text-teal-400 light:text-teal-600 flex items-center justify-center flex-shrink-0">
                <Landmark size={18} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-bold text-slate-200 light:text-slate-900 truncate">
                    Wealth, SIP & Provident Fund Hub
                  </h4>
                  {modules.wealth ? (
                    <span className="text-[9px] font-bold uppercase font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 light:text-emerald-700 border border-emerald-500/30">
                      Active
                    </span>
                  ) : (
                    <span className="text-[9px] font-bold uppercase font-mono px-1.5 py-0.5 rounded bg-slate-500/15 text-slate-400 light:text-slate-500">
                      Hidden
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 light:text-slate-500 truncate">
                  Provident Fund (EPF), SIP/Mutual Funds, Health & Term Insurance
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => updateModule("wealth", !modules.wealth)}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none ${
                modules.wealth ? "bg-teal-600" : "bg-slate-700 light:bg-slate-300"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  modules.wealth ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          {/* Learning Module */}
          <div className="p-3.5 rounded-xl border border-white/5 light:border-slate-200 bg-white/[0.02] light:bg-slate-50/60 hover:border-indigo-500/30 transition-all flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-indigo-500/20 text-indigo-400 light:text-indigo-600 flex items-center justify-center flex-shrink-0">
                <BookOpen size={18} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-bold text-slate-200 light:text-slate-900 truncate">
                    Learning & Roadmap
                  </h4>
                  {modules.learning ? (
                    <span className="text-[9px] font-bold uppercase font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 light:text-emerald-700 border border-emerald-500/30">
                      Active
                    </span>
                  ) : (
                    <span className="text-[9px] font-bold uppercase font-mono px-1.5 py-0.5 rounded bg-slate-500/15 text-slate-400 light:text-slate-500">
                      Hidden
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 light:text-slate-500 truncate">
                  Study timer, 6-month career roadmaps & daily streaks
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => updateModule("learning", !modules.learning)}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none ${
                modules.learning ? "bg-indigo-600" : "bg-slate-700 light:bg-slate-300"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  modules.learning ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          {/* Food Module */}
          <div className="p-3.5 rounded-xl border border-white/5 light:border-slate-200 bg-white/[0.02] light:bg-slate-50/60 hover:border-teal-500/30 transition-all flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-teal-500/20 text-teal-400 light:text-teal-600 flex items-center justify-center flex-shrink-0">
                <Apple size={18} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-bold text-slate-200 light:text-slate-900 truncate">
                    Food & Nutrition
                  </h4>
                  {modules.food ? (
                    <span className="text-[9px] font-bold uppercase font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 light:text-emerald-700 border border-emerald-500/30">
                      Active
                    </span>
                  ) : (
                    <span className="text-[9px] font-bold uppercase font-mono px-1.5 py-0.5 rounded bg-slate-500/15 text-slate-400 light:text-slate-500">
                      Hidden
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 light:text-slate-500 truncate">
                  Daily meal intake, calories, protein, carbs & fats
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => updateModule("food", !modules.food)}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none ${
                modules.food ? "bg-teal-600" : "bg-slate-700 light:bg-slate-300"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  modules.food ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          {/* Wellness Module */}
          <div className="p-3.5 rounded-xl border border-white/5 light:border-slate-200 bg-white/[0.02] light:bg-slate-50/60 hover:border-rose-500/30 transition-all flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-rose-500/20 text-rose-400 light:text-rose-600 flex items-center justify-center flex-shrink-0">
                <Heart size={18} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-bold text-slate-200 light:text-slate-900 truncate">
                    Wellness & Health
                  </h4>
                  {modules.wellness ? (
                    <span className="text-[9px] font-bold uppercase font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 light:text-emerald-700 border border-emerald-500/30">
                      Active
                    </span>
                  ) : (
                    <span className="text-[9px] font-bold uppercase font-mono px-1.5 py-0.5 rounded bg-slate-500/15 text-slate-400 light:text-slate-500">
                      Hidden
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 light:text-slate-500 truncate">
                  Workout sessions, exercise durations & sleep tracking
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => updateModule("wellness", !modules.wellness)}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none ${
                modules.wellness ? "bg-rose-600" : "bg-slate-700 light:bg-slate-300"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  modules.wellness ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        </div>

        {/* Data Security Notice */}
        <div className="mt-2 p-3 rounded-xl bg-slate-900/60 light:bg-slate-100 border border-white/5 light:border-slate-200 flex items-start gap-2.5">
          <ShieldCheck size={16} className="text-emerald-400 light:text-emerald-600 flex-shrink-0 mt-0.5" />
          <p className="text-[10px] text-slate-400 light:text-slate-600 leading-relaxed">
            <strong className="text-slate-200 light:text-slate-800">Your data is safe:</strong> Toggling off a module only hides it from the navigation bar and reports. All previously saved records remain securely stored in the database and will immediately reappear when re-enabled.
          </p>
        </div>

        {/* Footer Actions */}
        <div className="pt-4 mt-2 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold uppercase tracking-wider transition-all cursor-pointer shadow-lg shadow-indigo-500/25 flex items-center gap-1.5"
          >
            <Check size={14} />
            <span>Done</span>
          </button>
        </div>
      </div>
    </div>
  );
}
