"use client";

import React, { useState, useEffect, use } from "react";
import {
  FileSpreadsheet,
  Calendar,
  Printer,
  FileText,
  Shield,
  Eye,
  EyeOff,
  AlertCircle,
  Unlock,
  CheckCircle2,
  Lock,
  RotateCcw,
} from "lucide-react";
import * as XLSX from "xlsx";

interface SharedReportMeta {
  shareId: string;
  title: string;
  targetName: string;
  periodLabel: string;
  generatedAt: string;
  expiresAt: string | null;
  hasPassword: boolean;
}

interface SharedReportData {
  targetName: string;
  typeFilter: string;
  periodLabel: string;
  transactions: any[];
  allScopedTransactions?: any[];
  totalCount: number;
  totalExpense: number;
  totalIncome: number;
  netBalance: number;
  openingBalance: number;
  cumulativeBalance: number;
  categoryBreakdown: any[];
  yearlyBreakdown: any[];
  allMonthsOptions: any[];
  isMonthFiltered?: boolean;
  selectedMonthFilter?: string;
}

export default function SharedReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const shareId = resolvedParams.id;

  const [loadingMeta, setLoadingMeta] = useState(true);
  const [meta, setMeta] = useState<SharedReportMeta | null>(null);
  const [metaError, setMetaError] = useState<string | null>(null);

  // Password unlock state
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  // Unlocked report data
  const [report, setReport] = useState<SharedReportData | null>(null);
  const [filterMonth, setFilterMonth] = useState<string>("all");
  const [filterType, setFilterType] = useState<"All" | "Income" | "Expense">("All");

  // Format currency helper matching statement modal
  const fmtCurrency = (num: number, withPlus = false) => {
    if (num < 0) return `-₹${Math.abs(num).toLocaleString()}`;
    if (withPlus && num > 0) return `+₹${num.toLocaleString()}`;
    return `₹${num.toLocaleString()}`;
  };

  const handleClearFilters = () => {
    setFilterMonth("all");
    setFilterType("All");
  };

  const handleMonthClick = (monthKey: string) => {
    // If clicking the current month, clicking again toggles to all, otherwise selects month
    setFilterMonth(filterMonth === monthKey ? "all" : monthKey);
    // Smooth scroll directly to Detailed Transaction Logs
    setTimeout(() => {
      const el = document.getElementById("detailed-transaction-logs");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 60);
  };

  useEffect(() => {
    async function fetchMeta() {
      try {
        setLoadingMeta(true);
        const res = await fetch(`/api/reports/shared/${shareId}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to load report metadata");
        }
        setMeta(data);
      } catch (err: any) {
        setMetaError(err.message || "Unable to access this report link.");
      } finally {
        setLoadingMeta(false);
      }
    }
    fetchMeta();
  }, [shareId]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setUnlockError("Please enter the password.");
      return;
    }

    try {
      setUnlocking(true);
      setUnlockError(null);
      const res = await fetch(`/api/reports/shared/${shareId}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Incorrect password.");
      }
      setReport(data.reportData);
    } catch (err: any) {
      setUnlockError(err.message || "Failed to unlock report.");
    } finally {
      setUnlocking(false);
    }
  };

  // Base list of transactions stored in snapshot
  const baseTxns = report?.allScopedTransactions || report?.transactions || [];

  // Filtered transactions based on interactive top controls
  const filteredTxns = baseTxns.filter((tx) => {
    if (filterType !== "All" && tx.type !== filterType) return false;
    if (filterMonth !== "all") {
      const d = new Date(tx.date);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (ym !== filterMonth) return false;
    }
    return true;
  });

  // Dynamically calculate KPIs based on current interactive filters
  const isMonthFiltered = filterMonth !== "all";
  const dynamicExpense = filteredTxns
    .filter((e) => e.type === "Expense")
    .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
  const dynamicIncome = filteredTxns
    .filter((e) => e.type === "Income")
    .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
  const dynamicNet = dynamicIncome - dynamicExpense;

  let dynamicOpening = report?.openingBalance || 0;
  if (isMonthFiltered) {
    const priorToMonth = baseTxns.filter((tx) => {
      const d = new Date(tx.date);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      return ym < filterMonth;
    });
    dynamicOpening =
      (report?.openingBalance || 0) +
      priorToMonth.filter((e) => e.type === "Income").reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0) -
      priorToMonth.filter((e) => e.type === "Expense").reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
  }
  const dynamicCumulative = dynamicOpening + dynamicNet;

  const handleExportExcel = () => {
    if (!report) return;
    const wb = XLSX.utils.book_new();

    const summaryData = [
      ["STATEMENT METRIC", "VALUE (INR)"],
      ["Subject / Target", report.targetName],
      ["Period Scope", report.periodLabel],
      ["Opening / Previous Balance", dynamicOpening],
      ["Total Inflow / Received", dynamicIncome],
      ["Total Outflow / Spent", dynamicExpense],
      ["Period Net Savings", dynamicNet],
      ["Closing Total Savings Pool", dynamicCumulative],
      ["Total Transactions", filteredTxns.length],
    ];
    const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, wsSummary, "Overview Summary");

    const txnHeaders = ["Date", "Description", "Category", "Type", "Amount (INR)"];
    const txnRows = filteredTxns.map((tx) => {
      const d = new Date(tx.date);
      return [
        d.toISOString().split("T")[0],
        tx.description || "",
        tx.category || "Others",
        tx.type || "Expense",
        tx.type === "Income" ? Number(tx.amount) : -Number(tx.amount),
      ];
    });
    const wsTxn = XLSX.utils.aoa_to_sheet([txnHeaders, ...txnRows]);
    XLSX.utils.book_append_sheet(wb, wsTxn, "Ledger Transactions");

    const safeName = `${report.targetName.replace(/\s+/g, "_")}_Statement_${new Date().toISOString().split("T")[0]}.xlsx`;
    XLSX.writeFile(wb, safeName);
  };

  const handleExportCSV = () => {
    if (!report) return;
    const headers = ["Date", "Description", "Category", "Type", "Amount (INR)"];
    const rows = filteredTxns.map((tx) => {
      const d = new Date(tx.date);
      const dateFormatted = d.toISOString().split("T")[0];
      const desc = `"${(tx.description || "").replace(/"/g, '""')}"`;
      const cat = `"${(tx.category || "Others").replace(/"/g, '""')}"`;
      const type = tx.type || "Expense";
      const amt = tx.type === "Income" ? Number(tx.amount) : -Number(tx.amount);
      return [dateFormatted, desc, cat, type, amt].join(",");
    });

    const metaComments = [
      `# PERSONAL LEDGER - TRANSACTION STATEMENT`,
      `# Subject / Person: ${report.targetName}`,
      `# Scope: ${report.periodLabel}`,
      `# Generated On: ${new Date().toLocaleString()}`,
      `# Total Transactions: ${filteredTxns.length}`,
      `# Opening / Previous Balance: ₹${dynamicOpening}`,
      `# Total Income: +₹${dynamicIncome}`,
      `# Total Expenses: -₹${dynamicExpense}`,
      `# Current Period Net: ₹${dynamicNet}`,
      `# Closing Total Savings Pool: ₹${dynamicCumulative}`,
      ``,
    ].join("\n");

    const csvContent =
      metaComments +
      headers.join(",") +
      "\n" +
      rows.join("\n") +
      `\nTotal Income,,,,${dynamicIncome}\nTotal Expenses,,,,-${dynamicExpense}\nPeriod Net Balance,,,,${dynamicNet}\nOpening Balance,,,,${dynamicOpening}\nClosing Total Savings Pool,,,,${dynamicCumulative}`;

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeFileName = `${report.targetName.replace(/\s+/g, "_")}_Statement_${new Date().toISOString().split("T")[0]}.csv`;
    link.setAttribute("href", url);
    link.setAttribute("download", safeFileName);
    link.click();
  };

  // 1. Loading Meta
  if (loadingMeta) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#07070f] text-slate-100">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs uppercase font-mono tracking-widest text-slate-400">
            Verifying report link...
          </p>
        </div>
      </div>
    );
  }

  // 2. Error / Expired
  if (metaError || !meta) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#07070f] text-slate-100">
        <div className="max-w-md w-full glass-card p-8 rounded-3xl border border-red-500/20 text-center space-y-4 shadow-2xl">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 shadow-inner">
            <AlertCircle size={28} />
          </div>
          <h2 className="text-lg font-black uppercase tracking-wide text-slate-100">
            Report Unavailable
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            {metaError || "This report link is invalid or has expired."}
          </p>
          <div className="pt-2">
            <a
              href="/"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold uppercase tracking-wider transition-all"
            >
              <span>Return Home</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  // 3. Password Prompt (Locked state)
  if (!report) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#07070f] text-slate-100">
        <div className="max-w-md w-full glass-card p-7 sm:p-9 rounded-3xl border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.6)] space-y-6">
          {/* Header Badge & Icon */}
          <div className="text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-tr from-indigo-500/20 via-purple-500/20 to-teal-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shadow-inner">
              <Shield size={26} />
            </div>
            <div>
              <span className="text-[10px] font-mono font-black uppercase tracking-widest px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                Password Protected
              </span>
              <h2 className="text-lg font-black tracking-wide text-slate-100 mt-2">
                {meta.title}
              </h2>
              <p className="text-xs text-slate-400 mt-1.5 flex items-center justify-center gap-1.5 flex-wrap">
                <span>Prepared for</span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-400/40 text-amber-300 font-black text-xs shadow-sm">
                  <span>👤</span>
                  {meta.targetName}
                </span>
                <span>• {meta.periodLabel}</span>
              </p>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleUnlock} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-300 flex items-center justify-between">
                <span>Enter Passcode / Password</span>
                <span className="text-slate-500 text-[9px]">Provided by owner</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setUnlockError(null);
                  }}
                  placeholder="••••••••"
                  autoFocus
                  required
                  className="w-full bg-black/40 border border-white/10 focus:border-indigo-500/60 rounded-xl py-3 pl-3.5 pr-10 text-sm font-mono text-slate-100 placeholder-slate-600 outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {unlockError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2 animate-shake">
                <AlertCircle size={15} className="flex-shrink-0" />
                <span>{unlockError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={unlocking || !password}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2"
            >
              {unlocking ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <Unlock size={14} />
                  <span>Unlock Statement Report</span>
                </>
              )}
            </button>
          </form>

          {/* Security Notice Footer */}
          <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[10px] text-slate-500 font-mono">
            <span>End-to-end encrypted snapshot</span>
            <span>Personal Labs</span>
          </div>
        </div>
      </div>
    );
  }

  // 4. Unlocked State: Render EXACT identical layout as the Transaction Statement modal in Image 2
  return (
    <div className="min-h-screen bg-[#07070f] text-slate-100 py-4 sm:py-8 px-2 sm:px-6 lg:px-8 flex flex-col items-center justify-start">
      <div className="statement-modal-card relative w-full max-w-5xl bg-[#0c0c16] light:bg-white border border-white/10 light:border-slate-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Modal Top Action Header */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 p-4 border-b border-white/10 light:border-slate-200 bg-white/[0.02] light:bg-slate-50">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-gradient-to-tr from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 text-indigo-400 shadow-inner">
              <FileSpreadsheet size={18} />
            </span>
            <div>
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-200 light:text-slate-800">
                Transaction Statement
              </h3>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[9px] uppercase tracking-wider text-slate-400 light:text-slate-500 font-semibold">
                  Statement For:
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-amber-500/20 via-orange-500/15 to-yellow-500/20 border border-amber-400/50 text-amber-300 light:text-amber-900 font-black text-[11px] shadow-sm tracking-wide">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                  <span>👤 {report.targetName}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Filter Switches: Type & Month & Clear Filter */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Combined (All) vs Expense vs Income */}
            <div className="flex bg-white/[0.03] light:bg-slate-200 border border-white/5 light:border-slate-300 p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => setFilterType("All")}
                className={`px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                  filterType === "All"
                    ? "bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 font-black"
                    : "text-slate-400 hover:text-slate-200 light:text-slate-600"
                }`}
              >
                Combined (All)
              </button>
              <button
                type="button"
                onClick={() => setFilterType("Expense")}
                className={`px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                  filterType === "Expense"
                    ? "bg-red-500/20 text-red-400 border border-red-500/30 font-black"
                    : "text-slate-400 hover:text-slate-200 light:text-slate-600"
                }`}
              >
                Expenses
              </button>
              <button
                type="button"
                onClick={() => setFilterType("Income")}
                className={`px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                  filterType === "Income"
                    ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-black"
                    : "text-slate-400 hover:text-slate-200 light:text-slate-600"
                }`}
              >
                Income
              </button>
            </div>

            {/* Scope Badge */}
            <div className="flex bg-white/[0.03] light:bg-slate-200 border border-white/5 light:border-slate-300 p-0.5 rounded-lg">
              <span className="px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider rounded-md bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                {report.periodLabel}
              </span>
            </div>

            {/* Month Filter Selector */}
            {report.allMonthsOptions && report.allMonthsOptions.length > 0 && (
              <div className="flex items-center gap-1 bg-white/[0.03] light:bg-slate-200 border border-white/5 light:border-slate-300 p-0.5 rounded-lg">
                <Calendar size={12} className="text-indigo-400 ml-1.5 flex-shrink-0" />
                <select
                  value={filterMonth}
                  onChange={(e) => setFilterMonth(e.target.value)}
                  className="bg-transparent text-slate-300 light:text-slate-800 font-bold uppercase tracking-wider px-2 py-1 rounded cursor-pointer outline-none text-[9px] font-mono"
                  title="Filter or Combine statement by Month"
                >
                  <option value="all" className="bg-[#0c0c16] text-slate-200 font-bold">
                    ALL MONTHS (COMBINED)
                  </option>
                  {report.allMonthsOptions.map((opt: any) => (
                    <option key={opt.key} value={opt.key} className="bg-[#0c0c16] text-slate-200 font-mono">
                      {opt.label.toUpperCase()} ({opt.count} TXNS)
                    </option>
                  ))}
                </select>
                {filterMonth !== "all" && (
                  <button
                    type="button"
                    onClick={() => setFilterMonth("all")}
                    className="px-1.5 py-0.5 text-[8px] font-black bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 rounded cursor-pointer transition-all uppercase mr-0.5"
                    title="Reset to All Months Combined"
                  >
                    All
                  </button>
                )}
              </div>
            )}

            {/* Clear All Filters Button */}
            {(filterMonth !== "all" || filterType !== "All") && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="flex items-center gap-1.5 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 light:text-amber-800 border border-amber-500/40 transition-all cursor-pointer shadow-sm animate-pulse"
                title="Clear all active month and category/type filters"
              >
                <RotateCcw size={11} />
                <span>Clear Filters</span>
              </button>
            )}
          </div>
        </div>

        {/* Printable Statement Document Content */}
        <div className="overflow-y-auto p-4 sm:p-6 space-y-6 flex-grow" id="printable-statement">
          {/* Statement Paper Header with Highlighted Subject Name */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-5 border-b border-white/10 light:border-slate-200">
            <div className="space-y-1.5">
              <span className="text-[10px] font-mono uppercase tracking-widest text-indigo-400 font-bold">
                Personal Labs • Transaction Ledger Statement
              </span>
              <h2 className="text-xl font-black uppercase tracking-wider text-slate-100 light:text-slate-900 mt-1">
                {report.targetName}
              </h2>
              <p className="text-xs text-slate-400 light:text-slate-500 pt-0.5">
                Period Scope: <strong className="text-slate-200 light:text-slate-700">{report.periodLabel}</strong>
              </p>
            </div>

            <div className="text-left sm:text-right font-mono text-xs text-slate-400 space-y-0.5">
              <p className="text-[9px] uppercase tracking-wider text-slate-500">Report Date</p>
              <p className="text-slate-200 light:text-slate-800 font-bold">
                {new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
              </p>
              <p className="text-[10px] text-slate-500">Security Verified Snapshot</p>
            </div>
          </div>

          {/* Summary KPI Cards in Statement (Exact 5-column grid) */}
          <div className="statement-kpi-grid grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="statement-kpi-card p-3 rounded-xl bg-white/[0.02] light:bg-slate-50 border border-white/5 light:border-slate-200">
              <span className="text-[9px] uppercase tracking-wider text-slate-500 font-bold">Opening Balance</span>
              <p
                className={`text-base font-black font-mono mt-1 ${
                  dynamicOpening >= 0 ? "text-slate-200 light:text-slate-800" : "text-red-400 light:text-red-600"
                }`}
              >
                {fmtCurrency(dynamicOpening)}
              </p>
            </div>
            <div className="statement-kpi-card p-3 rounded-xl bg-emerald-950/10 light:bg-emerald-50 border border-emerald-500/10 light:border-emerald-200">
              <span className="text-[9px] uppercase tracking-wider text-emerald-400 light:text-emerald-700 font-bold">Total Income</span>
              <p className="text-base font-black font-mono text-emerald-400 light:text-emerald-700 mt-1">
                {fmtCurrency(dynamicIncome, true)}
              </p>
            </div>
            <div className="statement-kpi-card p-3 rounded-xl bg-red-950/10 light:bg-red-50 border border-red-500/10 light:border-red-200">
              <span className="text-[9px] uppercase tracking-wider text-red-400 light:text-red-700 font-bold">Total Expenses</span>
              <p className="text-base font-black font-mono text-red-400 light:text-red-700 mt-1">
                {fmtCurrency(dynamicExpense)}
              </p>
            </div>
            <div className="statement-kpi-card p-3 rounded-xl bg-purple-950/10 light:bg-purple-50 border border-purple-500/10 light:border-purple-200">
              <span className="text-[9px] uppercase tracking-wider text-purple-400 light:text-purple-700 font-bold">Period Net</span>
              <p
                className={`text-base font-black font-mono mt-1 ${
                  dynamicNet >= 0 ? "text-purple-400 light:text-purple-700" : "text-red-400 light:text-red-700"
                }`}
              >
                {fmtCurrency(dynamicNet, true)}
              </p>
            </div>
            <div className="statement-kpi-card p-3 rounded-xl bg-indigo-950/10 light:bg-indigo-50 border border-indigo-500/10 light:border-indigo-200 col-span-2 sm:col-span-1">
              <span className="text-[9px] uppercase tracking-wider text-indigo-400 light:text-indigo-700 font-bold">Total Savings Pool</span>
              <p
                className={`text-base font-black font-mono mt-1 ${
                  dynamicCumulative >= 0 ? "text-emerald-400 light:text-emerald-700" : "text-red-400 light:text-red-700"
                }`}
              >
                {fmtCurrency(dynamicCumulative)}
              </p>
            </div>
          </div>

          {/* Savings Rollover Formula Banner */}
          <div className="statement-formula-banner p-2.5 rounded-xl bg-indigo-500/5 light:bg-indigo-50/60 border border-indigo-500/15 flex flex-wrap items-center justify-between gap-2 text-[9.5px] font-mono">
            <span className="text-slate-400 light:text-slate-600 font-bold uppercase tracking-wider">
              Savings Rollover Formula:
            </span>
            <span className="text-slate-200 light:text-slate-800">
              Opening ({fmtCurrency(dynamicOpening)}) + Period Net ({fmtCurrency(dynamicNet, true)}) ={" "}
              <strong className="text-indigo-400 light:text-indigo-700 font-bold">
                {fmtCurrency(dynamicCumulative)} (Total Savings Pool)
              </strong>
            </span>
          </div>

          {/* ── 📅 MONTH-WISE BREAKDOWN & YEARLY TOTALS IN REPORT TOP ── */}
          {report.yearlyBreakdown && report.yearlyBreakdown.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="p-1 rounded-md bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                    <Calendar size={12} />
                  </span>
                  <h4 className="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-400 light:text-slate-600">
                    Month-Wise Totals & Summary
                  </h4>
                </div>

                {/* Interactive toggle pills (hidden during print) */}
                <div className="no-print flex items-center gap-1.5 text-[9px] font-mono">
                  <button
                    type="button"
                    onClick={() => setFilterMonth("all")}
                    className={`px-2 py-0.5 rounded-md border transition-all cursor-pointer ${
                      filterMonth === "all"
                        ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/40 font-bold"
                        : "bg-white/[0.02] text-slate-400 border-white/10 hover:text-slate-200"
                    }`}
                  >
                    Combined (All Months)
                  </button>
                  {filterMonth !== "all" && (
                    <span className="px-2 py-0.5 rounded-md bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 font-bold">
                      Filtered: {report.allMonthsOptions?.find((o: any) => o.key === filterMonth)?.label || filterMonth}
                    </span>
                  )}
                </div>
              </div>

              {/* Year Breakdown Cards / Grid (Side-by-side in print and desktop) */}
              <div
                className={`grid gap-3 ${
                  report.yearlyBreakdown.length > 1 ? "grid-cols-1 md:grid-cols-2 statement-year-grid" : "grid-cols-1"
                }`}
              >
                {report.yearlyBreakdown.map((yg: any) => (
                  <div
                    key={yg.year}
                    className="table-print-wrapper rounded-xl border border-white/10 light:border-slate-200 overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="py-1 px-2.5 bg-indigo-500/10 light:bg-indigo-50 border-b border-indigo-500/20 font-bold flex items-center justify-between text-[9.5px] font-mono text-indigo-300 light:text-indigo-900 uppercase tracking-wider">
                        <span>📅 Calendar Year {yg.year}</span>
                        <span className="text-[8.5px] text-slate-400 light:text-slate-600 font-normal">
                          {yg.months.length} Months • {yg.totalCount} Txns
                        </span>
                      </div>
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-white/[0.03] light:bg-slate-100 border-b border-white/10 light:border-slate-200 text-[8.5px] uppercase tracking-wider text-slate-400 light:text-slate-600 font-mono">
                            <th className="py-1 px-2">Month</th>
                            <th className="py-1 px-2 text-right">Received (₹)</th>
                            <th className="py-1 px-2 text-right">Expense (₹)</th>
                            <th className="py-1 px-2 text-right">Net (₹)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 light:divide-slate-200 font-mono text-[9.5px]">
                          {yg.months.map((m: any) => {
                            const isSelected = filterMonth === m.monthKey;
                            return (
                              <tr
                                key={m.monthKey}
                                onClick={() => handleMonthClick(m.monthKey)}
                                className={`cursor-pointer transition-all hover:bg-white/[0.04] light:hover:bg-slate-100 group ${
                                  isSelected
                                    ? "bg-indigo-500/20 light:bg-indigo-100/70 font-bold border-l-2 border-indigo-400"
                                    : ""
                                }`}
                                title="Click to filter statement & jump to Detailed Transaction Logs"
                              >
                                <td className="py-1 px-2 text-slate-200 light:text-slate-900 font-semibold whitespace-nowrap">
                                  <span className="group-hover:text-indigo-300 transition-colors">{m.label}</span>
                                  <span className="text-[8px] text-slate-500 light:text-slate-400 font-normal ml-1">
                                    ({m.count})
                                  </span>
                                  <span className="ml-1.5 opacity-0 group-hover:opacity-100 text-[8px] text-indigo-400 font-mono font-bold uppercase tracking-wider transition-opacity">
                                    Logs ↓
                                  </span>
                                </td>
                                <td className="py-1 px-2 text-right text-emerald-400 light:text-emerald-700 font-bold whitespace-nowrap">
                                  {m.income > 0 ? `+₹${m.income.toLocaleString()}` : "₹0"}
                                </td>
                                <td className="py-1 px-2 text-right text-slate-100 light:text-slate-900 font-bold whitespace-nowrap">
                                  ₹{m.expense.toLocaleString()}
                                </td>
                                <td
                                  className={`py-1 px-2 text-right font-bold whitespace-nowrap ${
                                    m.net >= 0 ? "text-emerald-400 light:text-emerald-700" : "text-red-400 light:text-red-700"
                                  }`}
                                >
                                  {fmtCurrency(m.net, true)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <div className="py-1 px-2.5 bg-white/[0.04] light:bg-slate-100 border-t border-white/10 light:border-slate-200 font-mono font-black text-[9.5px] flex items-center justify-between">
                      <span className="text-indigo-400 light:text-indigo-800 uppercase tracking-wider text-[9px]">
                        {yg.year} Total
                      </span>
                      <div className="flex items-center gap-2.5">
                        <span className="text-emerald-400 light:text-emerald-700">+{fmtCurrency(yg.totalIncome)}</span>
                        <span className="text-slate-200 light:text-slate-900">{fmtCurrency(yg.totalExpense)}</span>
                        <span
                          className={
                            yg.net >= 0 ? "text-emerald-400 light:text-emerald-700" : "text-red-400 light:text-red-700"
                          }
                        >
                          {fmtCurrency(yg.net, true)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Detailed Transaction Logs Table */}
          <div id="detailed-transaction-logs" className="statement-detailed-section space-y-2 scroll-mt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-400 light:text-slate-600">
                  Detailed Transaction Logs ({filteredTxns.length} Records)
                </h4>
                {isMonthFiltered && (
                  <span className="px-2 py-0.5 text-[8.5px] font-mono font-bold rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    Month: {report.allMonthsOptions?.find((o: any) => o.key === filterMonth)?.label || filterMonth}
                  </span>
                )}
                {filterType !== "All" && (
                  <span className="px-2 py-0.5 text-[8.5px] font-mono font-bold rounded-md bg-purple-500/20 text-purple-300 border border-purple-500/30">
                    Type: {filterType}
                  </span>
                )}
              </div>

              {(filterMonth !== "all" || filterType !== "All") && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="no-print inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 light:text-amber-800 border border-amber-500/30 text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer shadow-sm"
                  title="Reset all filters to show complete transaction records"
                >
                  <RotateCcw size={10} />
                  <span>Clear Filters ({filteredTxns.length} of {baseTxns.length} Records)</span>
                </button>
              )}
            </div>
            <div className="table-print-wrapper overflow-x-auto rounded-xl border border-white/10 light:border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-white/[0.03] light:bg-slate-100 border-b border-white/10 light:border-slate-200 text-[9px] uppercase tracking-wider text-slate-400 light:text-slate-600 font-mono">
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Description / Note</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 light:divide-slate-200">
                  {filteredTxns.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500 italic">
                        No records found for the selected scope.
                      </td>
                    </tr>
                  ) : (
                    filteredTxns.map((t: any, idx: number) => {
                      const d = new Date(t.date);
                      const dateDisplay = d.toLocaleDateString("en-US", {
                        month: "short",
                        day: "2-digit",
                        year: "numeric",
                      });
                      return (
                        <tr
                          key={t._id || idx}
                          className="hover:bg-white/[0.02] light:hover:bg-slate-50 transition-all font-mono"
                        >
                          <td className="py-2.5 px-3 text-slate-300 light:text-slate-700 whitespace-nowrap">
                            {dateDisplay}
                          </td>
                          <td className="py-2.5 px-3 text-slate-200 light:text-slate-900 font-sans font-medium">
                            {t.description}
                          </td>
                          <td className="py-2.5 px-3 text-purple-400 light:text-purple-700 font-semibold">
                            {t.category || "Others"}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`text-[8px] uppercase tracking-wider px-1.5 py-0.5 rounded font-bold ${
                                t.type === "Income"
                                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 print-income-tag"
                                  : "bg-red-500/10 text-red-400 border border-red-500/20 print-expense-tag"
                              }`}
                            >
                              {t.type}
                            </span>
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-bold whitespace-nowrap ${
                              t.type === "Income"
                                ? "text-emerald-400 light:text-emerald-600"
                                : "text-slate-100 light:text-slate-900"
                            }`}
                          >
                            {t.type === "Income" ? "+" : "-"}₹{Number(t.amount).toLocaleString()}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-white/[0.03] light:bg-slate-100 border-t border-white/10 light:border-slate-200 font-mono font-black text-xs">
                    <td colSpan={4} className="py-3 px-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <span className="uppercase tracking-wider text-slate-300 light:text-slate-800">
                          Grand Total ({filteredTxns.length} Records)
                        </span>
                        <span className="text-[9px] text-slate-400 font-normal font-mono">
                          Income:{" "}
                          <strong className="text-emerald-400 light:text-emerald-700">
                            +{fmtCurrency(dynamicIncome)}
                          </strong>{" "}
                          | Expenses:{" "}
                          <strong className="text-red-400 light:text-red-700">
                            -{fmtCurrency(dynamicExpense)}
                          </strong>
                        </span>
                      </div>
                    </td>
                    <td
                      className={`py-3 px-3 text-right text-sm ${
                        dynamicNet >= 0
                          ? "text-emerald-400 light:text-emerald-700"
                          : "text-red-400 light:text-red-700"
                      }`}
                    >
                      {fmtCurrency(dynamicNet, true)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>

        {/* Modal Bottom Action Footer */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 p-4 border-t border-white/10 light:border-slate-200 bg-white/[0.02] light:bg-slate-50">
          <p className="text-[9px] uppercase tracking-wider font-mono text-slate-500">
            Ready to download or print
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-all"
            >
              <FileSpreadsheet size={13} />
              <span>Download Excel</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 border border-blue-500/20 text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-all"
            >
              <FileText size={13} />
              <span>Download CSV</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-bold uppercase tracking-wider cursor-pointer shadow-lg shadow-indigo-500/20 transition-all"
            >
              <Printer size={13} />
              <span>Print / Save as PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
