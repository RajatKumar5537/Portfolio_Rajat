"use client";

import React, { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import Navigation from "@/components/Navigation";
import { useModules } from "@/lib/useModules";
import { AmountPeriodEditor, PfPeriodEditor } from "@/components/DeductionPeriodsEditor";
import {
  accumulateAmounts,
  accumulatePf,
  currentYearMonth,
  explainAmounts,
  explainPf,
  formatYearMonth,
  normalizeWealthSettings,
  resolveViewEnd,
  toMonthIndex,
  type ScheduleSlice,
  type WealthSettings,
} from "@/lib/deductionSchedule";
import * as XLSX from "xlsx";
import {
  CreditCard, Trash2, Calendar, IndianRupee, Tag, FileText, Loader2,
  Plus, Sparkles, TrendingDown, TrendingUp, Wallet, ChevronLeft, ChevronRight,
  Pencil, Check, X, Download, FileSpreadsheet, Printer, ChevronDown, Search,
  PieChart, Percent, Info, Layers, ArrowRight, Shield, Coins, Building,
  AlertTriangle, SlidersHorizontal, Landmark, PiggyBank, Settings2,
  Share2, Copy, Lock, ExternalLink, CheckCircle2, RotateCcw
} from "lucide-react";

function WealthSliceTable({
  mode,
  slices,
  opening,
  empty,
}: {
  mode: "pf" | "amount";
  slices: ScheduleSlice[];
  opening: number;
  empty: string;
}) {
  if (!slices.length && opening <= 0) {
    return <p className="text-xs font-mono text-slate-500">{empty}</p>;
  }
  const rangeTotal = slices.reduce((sum, slice) => sum + slice.total, 0) + opening;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-[10px] font-mono">
        <thead>
          <tr className="text-[8px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-white/10">
            <th className="py-2 pr-2 font-bold">From</th>
            <th className="py-2 pr-2 font-bold">Till</th>
            {mode === "pf" && <th className="py-2 pr-2 font-bold">You / mo</th>}
            {mode === "pf" && <th className="py-2 pr-2 font-bold">Company / mo</th>}
            <th className="py-2 pr-2 font-bold">{mode === "pf" ? "Sum / mo" : "₹ / mo"}</th>
            <th className="py-2 pr-2 font-bold">Months</th>
            <th className="py-2 font-bold text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {opening > 0 && (
            <tr className="border-b border-slate-100 dark:border-white/5 text-slate-700 dark:text-slate-300">
              <td className="py-2 pr-2" colSpan={mode === "pf" ? 6 : 4}>Opening PF balance</td>
              <td className="py-2 text-right font-bold">₹{opening.toLocaleString()}</td>
            </tr>
          )}
          {slices.map((slice) => (
            <tr key={`${slice.from}-${slice.monthly}`} className="border-b border-slate-100 dark:border-white/5 text-slate-800 dark:text-slate-200">
              <td className="py-2 pr-2">{formatYearMonth(slice.from)}</td>
              <td className="py-2 pr-2">{formatYearMonth(slice.to)}</td>
              {mode === "pf" && <td className="py-2 pr-2">₹{slice.employee.toLocaleString()}</td>}
              {mode === "pf" && <td className="py-2 pr-2">₹{slice.employer.toLocaleString()}</td>}
              <td className="py-2 pr-2 text-teal-700 dark:text-teal-300 font-bold">
                {mode === "pf"
                  ? `₹${slice.employee.toLocaleString()} + ₹${slice.employer.toLocaleString()} = ₹${slice.monthly.toLocaleString()}`
                  : `₹${slice.monthly.toLocaleString()}`}
              </td>
              <td className="py-2 pr-2">{slice.months}</td>
              <td className="py-2 text-right font-bold">₹{slice.total.toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="text-slate-900 dark:text-slate-100">
            <td className="pt-2 font-black uppercase" colSpan={mode === "pf" ? 6 : 4}>Sum for this range</td>
            <td className="pt-2 text-right font-black">₹{rangeTotal.toLocaleString()}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function LedgerWindowTable({
  card,
  expenses,
  from,
  to,
  parseTxDate,
}: {
  card: "sip" | "savings";
  expenses: any[];
  from: string;
  to: string;
  parseTxDate: (dateVal: any) => { dateStr: string };
}) {
  const buckets = new Map<string, { income: number; expense: number; sip: number; sipCount: number }>();
  expenses.forEach((exp) => {
    const ym = parseTxDate(exp.date).dateStr.slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(ym) || ym < from || ym > to) return;
    const bucket = buckets.get(ym) || { income: 0, expense: 0, sip: 0, sipCount: 0 };
    const amount = Number(exp.amount) || 0;
    const blob = `${exp.category || ""} ${exp.description || ""}`.toLowerCase();
    if (exp.type === "Income") bucket.income += amount;
    if (exp.type === "Expense") {
      bucket.expense += amount;
      if (blob.includes("sip") || blob.includes("mutual")) {
        bucket.sip += amount;
        bucket.sipCount += 1;
      }
    }
    buckets.set(ym, bucket);
  });
  const rows = [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .filter(([, bucket]) => (card === "sip" ? bucket.sip > 0 : bucket.income > 0 || bucket.expense > 0));
  if (!rows.length) {
    return <p className="text-xs font-mono text-slate-500">Nothing logged between these months.</p>;
  }
  const sipTotal = rows.reduce((sum, [, bucket]) => sum + bucket.sip, 0);
  const incomeTotal = rows.reduce((sum, [, bucket]) => sum + bucket.income, 0);
  const expenseTotal = rows.reduce((sum, [, bucket]) => sum + bucket.expense, 0);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[480px] text-left text-[10px] font-mono">
        <thead>
          <tr className="text-[8px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-white/10">
            <th className="py-2 pr-2 font-bold">Month</th>
            {card === "sip" ? (
              <>
                <th className="py-2 pr-2 font-bold">Entries</th>
                <th className="py-2 font-bold text-right">SIP sum</th>
              </>
            ) : (
              <>
                <th className="py-2 pr-2 font-bold">Income</th>
                <th className="py-2 pr-2 font-bold">Expense</th>
                <th className="py-2 font-bold text-right">Net</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map(([ym, bucket]) => (
            <tr key={ym} className="border-b border-slate-100 dark:border-white/5 text-slate-800 dark:text-slate-200">
              <td className="py-2 pr-2">{formatYearMonth(ym)}</td>
              {card === "sip" ? (
                <>
                  <td className="py-2 pr-2">{bucket.sipCount}</td>
                  <td className="py-2 text-right font-bold">₹{bucket.sip.toLocaleString()}</td>
                </>
              ) : (
                <>
                  <td className="py-2 pr-2">₹{bucket.income.toLocaleString()}</td>
                  <td className="py-2 pr-2">₹{bucket.expense.toLocaleString()}</td>
                  <td className={`py-2 text-right font-bold ${bucket.income - bucket.expense >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>
                    ₹{(bucket.income - bucket.expense).toLocaleString()}
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="text-slate-900 dark:text-slate-100">
            <td className="pt-2 font-black uppercase" colSpan={card === "sip" ? 2 : 3}>Sum for this range</td>
            <td className="pt-2 text-right font-black">
              ₹{(card === "sip" ? sipTotal : incomeTotal - expenseTotal).toLocaleString()}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export default function ExpensesPage() {
  const { data: session } = useSession();
  const { modules, updateModule } = useModules();
  const userEmailLower = session?.user?.email?.toLowerCase();
  const isRajat = userEmailLower === "kumarrajatpradhan5537@gmail.com" || userEmailLower === "kumarrajatpradhan5364@gmail.com";
  const userIdentifier = (session?.user as any)?.id || session?.user?.email || "guest";

  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const logsRef = useRef<HTMLDivElement>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const ITEMS_PER_PAGE = 10;

  // Search filter state
  const [searchQuery, setSearchQuery] = useState("");

  // Export & Statement states
  const [showExportDropdown, setShowExportDropdown] = useState(false);
  const [showStatementModal, setShowStatementModal] = useState(false);
  const [statementScope, setStatementScope] = useState<"current" | "all">("current");
  const [statementType, setStatementType] = useState<"All" | "Income" | "Expense">("All");
  const [statementMonth, setStatementMonth] = useState<string>("all");
  const exportDropdownRef = useRef<HTMLDivElement>(null);

  // Share Protected Report Link state
  const [showShareModal, setShowShareModal] = useState(false);
  const [sharePassword, setSharePassword] = useState("");
  const [shareExpiresIn, setShareExpiresIn] = useState<string>("30");
  const [shareLoading, setShareLoading] = useState(false);
  const [shareResult, setShareResult] = useState<{ url: string; password: string } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);

  // Category Budgets State & Modal
  const [categoryBudgets, setCategoryBudgets] = useState<{ [key: string]: number }>({});
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [budgetForm, setBudgetForm] = useState<{ [key: string]: string }>({});

  // Provident Fund (PF) & Wealth Portfolio Settings (Dynamic & Opt-in per user)
  const [pfSettings, setPfSettings] = useState<WealthSettings>(() => normalizeWealthSettings({}, false));
  const [showPfModal, setShowPfModal] = useState(false);
  const [pfForm, setPfForm] = useState<WealthSettings>(() => normalizeWealthSettings({}, false));
  const [openWealthCard, setOpenWealthCard] = useState<"savings" | "sip" | "pf" | "health" | "term" | null>(null);
  const [wealthFrom, setWealthFrom] = useState(currentYearMonth());
  const [wealthTo, setWealthTo] = useState(currentYearMonth());
  const wealthDetailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (exportDropdownRef.current && !exportDropdownRef.current.contains(e.target as Node)) {
        setShowExportDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ date: "", description: "", amount: "", category: "", type: "Expense" });

  const [filterMode, setFilterMode] = useState<"month" | "range">("range");

  const getLocalDateString = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [startDate, setStartDate] = useState<string | null>(getLocalDateString());
  const [endDate, setEndDate] = useState<string | null>(getLocalDateString());

  // Selected Month & Year states (-1 represents "All")
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth()); // 0-11 or -1
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear()); // Year or -1

  // Interactive Card Filter state
  const [activeFilter, setActiveFilter] = useState<{
    type: "Income" | "Expense" | null;
    category: string | null;
    label: string;
  }>({ type: null, category: null, label: "All" });

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedMonth, selectedYear, startDate, endDate, filterMode, activeFilter, searchQuery]);

  const [form, setForm] = useState({
    date: new Date().toISOString().split("T")[0],
    description: "",
    amount: "",
    category: "Others",
    type: "Expense",
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [expenseCategories, setExpenseCategories] = useState<string[]>([]);
  const [incomeCategories, setIncomeCategories] = useState<string[]>([]);
  
  const months = [
    "January", "February", "March", "April", "May", "June", 
    "July", "August", "September", "October", "November", "December"
  ];

  useEffect(() => {
    fetchExpenses();
  }, []);

  const fetchExpenses = async () => {
    try {
      const res = await fetch("/api/tracking/expenses");
      const data = await res.json();
      if (Array.isArray(data)) {
        setExpenses(data);
      }
    } catch (err) {
      console.error("Failed to fetch expenses: ", err);
    } finally {
      setLoading(false);
    }
  };

  // 1. Initial load from LocalStorage cache & MongoDB database sync
  useEffect(() => {
    if (!session?.user) return;
    const uEmail = session.user.email?.toLowerCase();
    const isRajatUser = uEmail === "kumarrajatpradhan5537@gmail.com" || uEmail === "kumarrajatpradhan5364@gmail.com";
    const uId = (session.user as any).id || session.user.email || "guest";
    const expKey = `custom_expense_categories_${uId}`;
    const incKey = `custom_income_categories_${uId}`;
    const budgetKey = `category_budgets_${uId}`;
    const pfKey = `pf_settings_${uId}`;

    // A. Immediate load from local storage for fast render
    const savedExp = localStorage.getItem(expKey);
    const savedInc = localStorage.getItem(incKey);

    if (savedExp) {
      try {
        const parsed = JSON.parse(savedExp);
        if (isRajatUser && !parsed.includes("Health Insurance")) {
          const idx = parsed.indexOf("Term Insurance");
          parsed.splice(idx >= 0 ? idx : Math.max(0, parsed.length - 2), 0, "Health Insurance");
        }
        setExpenseCategories(prev => Array.from(new Set([...(prev.length > 0 ? prev : parsed), ...parsed])));
      } catch {}
    } else if (isRajatUser) {
      setExpenseCategories(["Home", "Delhi Room", "Swarna", "Ajit", "SIP", "Health Insurance", "Term Insurance", "Travel", "Others"]);
    } else {
      setExpenseCategories(["Others"]);
    }

    if (savedInc) {
      try {
        setIncomeCategories(JSON.parse(savedInc));
      } catch {}
    } else if (isRajatUser) {
      setIncomeCategories(["Salary", "Bonus", "Others"]);
    } else {
      setIncomeCategories(["Others"]);
    }

    // Load category budgets from local cache
    const savedBudgets = localStorage.getItem(budgetKey);
    if (savedBudgets) {
      try {
        const parsed = JSON.parse(savedBudgets);
        if (isRajatUser && parsed["Health Insurance"] === undefined) {
          parsed["Health Insurance"] = 505;
        }
        setCategoryBudgets(parsed);
        const strForm: { [key: string]: string } = {};
        Object.keys(parsed).forEach(k => strForm[k] = String(parsed[k]));
        setBudgetForm(strForm);
      } catch {}
    } else if (isRajatUser) {
      const defaultBudgets: { [key: string]: number } = { "Home": 25000, "Ajit": 15000, "Delhi Room": 12000, "Swarna": 8000, "SIP": 5000, "Health Insurance": 505, "Term Insurance": 1500, "Travel": 5000, "Others": 8000 };
      setCategoryBudgets(defaultBudgets);
      const strForm: { [key: string]: string } = {};
      Object.keys(defaultBudgets).forEach(k => strForm[k] = String(defaultBudgets[k]));
      setBudgetForm(strForm);
    }

    // Load PF settings from local cache
    const savedPf = localStorage.getItem(pfKey);
    if (savedPf) {
      try {
        const normalizedPf = normalizeWealthSettings(JSON.parse(savedPf), isRajatUser);
        setPfSettings(normalizedPf);
        setPfForm(normalizedPf);
      } catch {}
    } else if (isRajatUser) {
      const defaultPf = normalizeWealthSettings({ enabled: true, startMonth: "2024-10" }, true);
      setPfSettings(defaultPf);
      setPfForm(defaultPf);
    }

    // B. Fetch authoritative synchronized settings from MongoDB (ensuring Mobile/Desktop cross-device sync)
    async function loadDbSettings() {
      try {
        const res = await fetch("/api/tracking/expenses/settings");
        if (res.ok) {
          const dbData = await res.json();
          if (dbData && dbData.pfSettings) {
            const normalizedPf = normalizeWealthSettings(
              { ...dbData.pfSettings, enabled: dbData.pfSettings.enabled ?? isRajatUser },
              isRajatUser
            );
            setPfSettings(normalizedPf);
            localStorage.setItem(pfKey, JSON.stringify(normalizedPf));
            setPfForm(normalizedPf);
          }

          if (dbData.categoryBudgets && typeof dbData.categoryBudgets === "object") {
            setCategoryBudgets(prev => {
              const merged = { ...prev, ...dbData.categoryBudgets };
              localStorage.setItem(budgetKey, JSON.stringify(merged));
              const strForm: { [key: string]: string } = {};
              Object.keys(merged).forEach(k => strForm[k] = String(merged[k]));
              setBudgetForm(strForm);
              return merged;
            });
          }

          if (Array.isArray(dbData.expenseCategories) && dbData.expenseCategories.length > 0) {
            setExpenseCategories(prev => {
              const merged = Array.from(new Set([...prev, ...dbData.expenseCategories]));
              localStorage.setItem(expKey, JSON.stringify(merged));
              return merged;
            });
          }

          if (Array.isArray(dbData.incomeCategories) && dbData.incomeCategories.length > 0) {
            setIncomeCategories(dbData.incomeCategories);
            localStorage.setItem(incKey, JSON.stringify(dbData.incomeCategories));
          }
        }
      } catch (err) {
        console.error("Failed to load user settings from DB:", err);
      }
    }

    loadDbSettings();
  }, [session]);

  // 2. Dynamic generation of custom lists based on transaction history
  useEffect(() => {
    if (!session?.user) return;
    const uEmail = session.user.email?.toLowerCase();
    const isRajatUser = uEmail === "kumarrajatpradhan5537@gmail.com" || uEmail === "kumarrajatpradhan5364@gmail.com";
    const uId = (session.user as any).id || session.user.email || "guest";
    const expKey = `custom_expense_categories_${uId}`;
    const incKey = `custom_income_categories_${uId}`;

    if (expenses.length === 0) return;

    const uniqueExpCats = Array.from(new Set(expenses.filter(e => e.type === "Expense").map(e => e.category).filter(Boolean)));
    const uniqueIncCats = Array.from(new Set(expenses.filter(e => e.type === "Income").map(e => e.category).filter(Boolean)));

    setExpenseCategories(prev => {
      const base = isRajatUser && prev.length === 0 ? ["Home", "Delhi Room", "Swarna", "Ajit", "SIP", "Health Insurance", "Term Insurance", "Travel", "Others"] : prev;
      const merged = Array.from(new Set([...base, ...uniqueExpCats, "Others"]));
      localStorage.setItem(expKey, JSON.stringify(merged));
      return merged;
    });

    setIncomeCategories(prev => {
      const base = isRajatUser && prev.length === 0 ? ["Salary", "Bonus", "Others"] : prev;
      const merged = Array.from(new Set([...base, ...uniqueIncCats, "Others"]));
      localStorage.setItem(incKey, JSON.stringify(merged));
      return merged;
    });
  }, [expenses, session]);

  const handleSaveBudgets = async (e: React.FormEvent) => {
    e.preventDefault();
    const uId = (session?.user as any)?.id || session?.user?.email || "guest";
    const budgetKey = `category_budgets_${uId}`;
    const newBudgets: { [key: string]: number } = {};
    Object.keys(budgetForm).forEach(k => {
      const num = parseFloat(budgetForm[k]);
      if (!isNaN(num) && num > 0) {
        newBudgets[k] = num;
      }
    });
    setCategoryBudgets(newBudgets);
    localStorage.setItem(budgetKey, JSON.stringify(newBudgets));
    setShowBudgetModal(false);

    try {
      await fetch("/api/tracking/expenses/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categoryBudgets: newBudgets }),
      });
    } catch (err) {
      console.error("Failed to sync budgets to DB:", err);
    }
  };

  const handleSavePfSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const ranges = [...pfForm.pfPeriods, ...pfForm.healthPeriods, ...pfForm.termPeriods];
    const invalidRange = ranges.find((row) => row.to && toMonthIndex(row.from) != null && toMonthIndex(row.to) != null && (toMonthIndex(row.to) as number) < (toMonthIndex(row.from) as number));
    if (invalidRange) {
      alert("A date range ends before it starts. Check the From and To months.");
      return;
    }
    const uId = (session?.user as any)?.id || session?.user?.email || "guest";
    const pfKey = `pf_settings_${uId}`;
    const newPf = normalizeWealthSettings(pfForm, isRajat, { keepEmptyPeriods: true });
    setPfSettings(newPf);
    setPfForm(newPf);
    localStorage.setItem(pfKey, JSON.stringify(newPf));
    if (newPf.enabled && !modules.wealth) {
      updateModule("wealth", true);
    }
    setShowPfModal(false);

    try {
      await fetch("/api/tracking/expenses/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pfSettings: newPf }),
      });
    } catch (err) {
      console.error("Failed to sync PF settings to DB:", err);
    }
  };

  const handleAddCustomCategory = async (name: string) => {
    const cleanName = name.trim();
    if (!cleanName) return;

    const uId = (session?.user as any)?.id || session?.user?.email || "guest";
    const expKey = `custom_expense_categories_${uId}`;
    const incKey = `custom_income_categories_${uId}`;

    if (form.type === "Expense") {
      if (expenseCategories.includes(cleanName)) return;
      const updated = [...expenseCategories, cleanName];
      setExpenseCategories(updated);
      localStorage.setItem(expKey, JSON.stringify(updated));
      setForm(prev => ({ ...prev, category: cleanName }));
      try {
        await fetch("/api/tracking/expenses/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ expenseCategories: updated }),
        });
      } catch {}
    } else {
      if (incomeCategories.includes(cleanName)) return;
      const updated = [...incomeCategories, cleanName];
      setIncomeCategories(updated);
      localStorage.setItem(incKey, JSON.stringify(updated));
      setForm(prev => ({ ...prev, category: cleanName }));
      try {
        await fetch("/api/tracking/expenses/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ incomeCategories: updated }),
        });
      } catch {}
    }
  };

  const handleDeleteCustomCategory = async () => {
    const target = form.category;
    if (target === "Others") {
      alert("Cannot delete the default 'Others' category.");
      return;
    }
    if (!confirm(`Delete custom category '${target}'? (Existing transactions will remain unchanged)`)) return;

    const uId = (session?.user as any)?.id || session?.user?.email || "guest";
    const expKey = `custom_expense_categories_${uId}`;
    const incKey = `custom_income_categories_${uId}`;

    if (form.type === "Expense") {
      const updated = expenseCategories.filter(c => c !== target);
      setExpenseCategories(updated);
      localStorage.setItem(expKey, JSON.stringify(updated));
      setForm(prev => ({ ...prev, category: "Others" }));
      try {
        await fetch("/api/tracking/expenses/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ expenseCategories: updated }),
        });
      } catch {}
    } else {
      const updated = incomeCategories.filter(c => c !== target);
      setIncomeCategories(updated);
      localStorage.setItem(incKey, JSON.stringify(updated));
      setForm(prev => ({ ...prev, category: "Others" }));
      try {
        await fetch("/api/tracking/expenses/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ incomeCategories: updated }),
        });
      } catch {}
    }
  };

  // Generate dynamic list of years based on recorded transaction history
  const availableYears = Array.from(
    new Set([
      new Date().getFullYear(),
      ...expenses.map((e) => new Date(e.date).getFullYear())
    ])
  ).sort((a, b) => b - a);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
    setError("");
  };

  const handleTypeChange = (selectedType: string) => {
    setForm({
      ...form,
      type: selectedType,
      category: "Others",
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.description || !form.amount || !form.category || !form.type) {
      setError("Please fill out all required fields.");
      return;
    }

    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const res = await fetch("/api/tracking/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const newExpense = await res.json();

      if (!res.ok) {
        throw new Error(newExpense.error || "Failed to log record");
      }

      setExpenses([newExpense, ...expenses]);

      // Set selectors to match the month/year of the newly logged transaction
      const newTxDate = new Date(form.date);
      setSelectedMonth(newTxDate.getMonth());
      setSelectedYear(newTxDate.getFullYear());

      // Reset filters so the user sees the newly logged item
      setActiveFilter({ type: null, category: null, label: "All" });

      setForm({
        date: new Date().toISOString().split("T")[0],
        description: "",
        amount: "",
        category: "Others",
        type: form.type,
      });
      setSuccess("Record saved successfully!");
      setTimeout(() => setSuccess(""), 3000);
    } catch (err: any) {
      setError(err.message || "Failed to submit transaction.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this transaction record?")) return;

    try {
      const res = await fetch(`/api/tracking/expenses?id=${id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        setExpenses(expenses.filter((exp) => exp._id !== id));
      } else {
        const errData = await res.json();
        alert(errData.error || "Failed to delete transaction");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleEditStart = (exp: any) => {
    setEditingId(exp._id);
    setEditForm({
      date: new Date(exp.date).toISOString().split("T")[0],
      description: exp.description,
      amount: String(exp.amount),
      category: exp.category,
      type: exp.type,
    });
  };

  const handleEditSave = async (id: string) => {
    try {
      const res = await fetch(`/api/tracking/expenses?id=${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      if (res.ok) {
        const updated = await res.json();
        setExpenses(expenses.map((exp) => (exp._id === id ? updated : exp)));
        setEditingId(null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handlePrevMonth = () => {
    if (selectedMonth === -1) {
      setSelectedMonth(11);
      return;
    }
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      setSelectedYear(selectedYear === -1 ? new Date().getFullYear() - 1 : selectedYear - 1);
    } else {
      setSelectedMonth(selectedMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === -1) {
      setSelectedMonth(0);
      return;
    }
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear(selectedYear === -1 ? new Date().getFullYear() + 1 : selectedYear + 1);
    } else {
      setSelectedMonth(selectedMonth + 1);
    }
  };

  const handleCardFilter = (type: "Income" | "Expense" | null, category: string | null, label: string) => {
    if (activeFilter.type === type && activeFilter.category === category) {
      setActiveFilter({ type: null, category: null, label: "All" });
    } else {
      setActiveFilter({ type, category, label });
    }

    setTimeout(() => {
      logsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  // Helper to print correct month/year selection label in elements
  const getContextLabel = () => {
    if (filterMode === "range") {
      if (startDate && endDate) {
        if (startDate === endDate) {
          return new Date(startDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
        }
        return `${new Date(startDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })} to ${new Date(endDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
      }
      return "Date Range";
    }
    if (selectedMonth === -1 && selectedYear === -1) return "Lifetime";
    if (selectedMonth === -1) return `${selectedYear} (Year)`;
    if (selectedYear === -1) return `${months[selectedMonth]} (All Years)`;
    return `${months[selectedMonth].slice(0, 3)} '${String(selectedYear).slice(-2)}`;
  };

  // Helper for category styling with budget alert support
  const getCategoryTheme = (cat: string, isOver?: boolean, isNear?: boolean) => {
    if (isOver) {
      return {
        bar: "bg-red-500",
        text: "text-red-700 dark:text-red-400 font-black",
        bg: "bg-red-50 dark:bg-red-500/20",
        border: "border-red-200 dark:border-red-500/50",
        cardBg: "border-red-400 dark:border-red-500/80 bg-red-50/60 dark:bg-red-950/40 shadow-lg shadow-red-500/20",
        alert: true
      };
    }
    if (isNear) {
      return {
        bar: "bg-amber-500",
        text: "text-amber-800 dark:text-amber-400 font-bold",
        bg: "bg-amber-50 dark:bg-amber-500/15",
        border: "border-amber-200 dark:border-amber-500/40",
        cardBg: "border-amber-300 dark:border-amber-500/40 bg-amber-50/50 dark:bg-amber-950/20",
        alert: false
      };
    }
    const c = (cat || "").toLowerCase();
    if (c.includes("sip") || c.includes("mutual")) return { bar: "bg-emerald-500", text: "text-emerald-800 dark:text-emerald-400 font-bold", bg: "bg-emerald-50 dark:bg-emerald-500/10", border: "border-emerald-200 dark:border-emerald-500/20", cardBg: "", alert: false };
    if (c.includes("health") || c.includes("medical") || c.includes("gmc")) return { bar: "bg-rose-500", text: "text-rose-800 dark:text-rose-400 font-bold", bg: "bg-rose-50 dark:bg-rose-500/10", border: "border-rose-200 dark:border-rose-500/20", cardBg: "", alert: false };
    if (c.includes("insurance") || c.includes("term")) return { bar: "bg-cyan-500", text: "text-cyan-800 dark:text-cyan-400 font-bold", bg: "bg-cyan-50 dark:bg-cyan-500/10", border: "border-cyan-200 dark:border-cyan-500/20", cardBg: "", alert: false };
    if (c.includes("pf") || c.includes("epf")) return { bar: "bg-teal-500", text: "text-teal-800 dark:text-teal-400 font-bold", bg: "bg-teal-50 dark:bg-teal-500/10", border: "border-teal-200 dark:border-teal-500/20", cardBg: "", alert: false };
    if (c.includes("home")) return { bar: "bg-emerald-500", text: "text-emerald-800 dark:text-emerald-400 font-bold", bg: "bg-emerald-50 dark:bg-emerald-500/10", border: "border-emerald-200 dark:border-emerald-500/20", cardBg: "", alert: false };
    if (c.includes("ajit")) return { bar: "bg-blue-500", text: "text-blue-800 dark:text-blue-400 font-bold", bg: "bg-blue-50 dark:bg-blue-500/10", border: "border-blue-200 dark:border-blue-500/20", cardBg: "", alert: false };
    if (c.includes("swarna")) return { bar: "bg-purple-500", text: "text-purple-800 dark:text-purple-400 font-bold", bg: "bg-purple-50 dark:bg-purple-500/10", border: "border-purple-200 dark:border-purple-500/20", cardBg: "", alert: false };
    if (c.includes("delhi") || c.includes("room")) return { bar: "bg-amber-500", text: "text-amber-800 dark:text-amber-400 font-bold", bg: "bg-amber-50 dark:bg-amber-500/10", border: "border-amber-200 dark:border-amber-500/20", cardBg: "", alert: false };
    if (c.includes("travel")) return { bar: "bg-sky-500", text: "text-sky-800 dark:text-sky-400 font-bold", bg: "bg-sky-50 dark:bg-sky-500/10", border: "border-sky-200 dark:border-sky-500/20", cardBg: "", alert: false };
    return { bar: "bg-indigo-500", text: "text-indigo-800 dark:text-indigo-400 font-bold", bg: "bg-indigo-50 dark:bg-indigo-500/10", border: "border-indigo-200 dark:border-indigo-500/20", cardBg: "", alert: false };
  };

  // Timezone-safe date parser to prevent UTC midnight shifts on YYYY-MM-DD
  const parseTxDate = (dateVal: any) => {
    if (!dateVal) return { year: 1970, month: 0, day: 1, dateStr: "1970-01-01" };
    if (typeof dateVal === "string") {
      const clean = dateVal.split("T")[0];
      const parts = clean.split("-");
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1; // 0-indexed (0=Jan, 7=Aug, 8=Sep)
        const d = parseInt(parts[2], 10);
        if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
          return { year: y, month: m, day: d, dateStr: clean };
        }
      }
    }
    const d = new Date(dateVal);
    const y = d.getFullYear();
    const m = d.getMonth();
    const day = d.getDate();
    return {
      year: y,
      month: m,
      day: day,
      dateStr: `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    };
  };

  // 1. Filter expenses by selected Month, Year or Date Range
  const monthlyExpenses = expenses.filter((exp) => {
    const tx = parseTxDate(exp.date);
    if (filterMode === "range") {
      const start = startDate || "1970-01-01";
      const end = endDate || "2999-12-31";
      return tx.dateStr >= start && tx.dateStr <= end;
    }
    const monthMatches = selectedMonth === -1 || tx.month === selectedMonth;
    const yearMatches = selectedYear === -1 || tx.year === selectedYear;
    return monthMatches && yearMatches;
  });

  // Calculate prior month/period net savings to carry forward into the active period
  let previousBalance = 0;
  let previousExpenses: any[] = [];

  if (filterMode === "range") {
    if (startDate) {
      previousExpenses = expenses.filter((exp) => {
        const tx = parseTxDate(exp.date);
        return tx.dateStr < startDate;
      });
      const prevInc = previousExpenses.filter(e => e.type === "Income").reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
      const prevExp = previousExpenses.filter(e => e.type === "Expense").reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
      previousBalance = prevInc - prevExp;
    }
  } else {
    // Month Mode: carry forward the immediate previous month's net savings
    if (selectedMonth !== -1) {
      const prevMonthNum = selectedMonth === 0 ? 11 : selectedMonth - 1;
      const prevMonthYear = selectedMonth === 0 ? (selectedYear === -1 ? new Date().getFullYear() - 1 : selectedYear - 1) : (selectedYear === -1 ? new Date().getFullYear() : selectedYear);
      
      previousExpenses = expenses.filter((exp) => {
        const tx = parseTxDate(exp.date);
        return tx.month === prevMonthNum && tx.year === prevMonthYear;
      });
      const prevInc = previousExpenses.filter(e => e.type === "Income").reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
      const prevExp = previousExpenses.filter(e => e.type === "Expense").reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
      previousBalance = prevInc - prevExp;
    } else if (selectedYear !== -1) {
      // All months of selected year: carry forward previous year net
      previousExpenses = expenses.filter((exp) => {
        const tx = parseTxDate(exp.date);
        return tx.year === selectedYear - 1;
      });
      const prevInc = previousExpenses.filter(e => e.type === "Income").reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
      const prevExp = previousExpenses.filter(e => e.type === "Expense").reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
      previousBalance = prevInc - prevExp;
    }
  }

  // 2. Calculations based on Monthly/Yearly/Range data
  const incomeTotal = monthlyExpenses.filter(e => e.type === "Income").reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
  const expenseTotal = monthlyExpenses.filter(e => e.type === "Expense").reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
  const currentPeriodBalance = incomeTotal - expenseTotal;
  const newSavingBalance = previousBalance + currentPeriodBalance;

  // Match a transaction to one category card only. Description text must not pull the same amount into a second card.
  const sameCategory = (value: string | undefined | null, category: string) =>
    (value || "").trim().toLowerCase() === category.trim().toLowerCase();

  // Dynamically compute sum & percentage for all active categories with budget evaluations.
  // Received (income) and spent (expense) stay separate. A payment is counted once, in its own type.
  const categoryTotals = expenseCategories.map(cat => {
    const total = monthlyExpenses
      .filter(e => e.type === "Expense" && sameCategory(e.category, cat))
      .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
    const received = monthlyExpenses
      .filter(e => e.type === "Income" && sameCategory(e.category, cat))
      .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
    const budget = Number(categoryBudgets[cat]) || 0;
    const percentage = expenseTotal > 0 ? (total / expenseTotal) * 100 : 0;
    const incomeShare = incomeTotal > 0 ? (total / incomeTotal) * 100 : 0;
    const isOverBudget = budget > 0 && total > budget;
    const isNearBudget = budget > 0 && !isOverBudget && total >= budget * 0.85;
    const overAmount = Math.max(0, total - budget);
    const remainingBudget = Math.max(0, budget - total);
    const budgetPercentage = budget > 0 ? (total / budget) * 100 : 0;
    const overflowPercentage = budget > 0 && total > budget ? ((total - budget) / budget) * 100 : 0;
    return {
      category: cat,
      total,
      received,
      net: received - total,
      budget,
      percentage,
      incomeShare,
      isOverBudget,
      isNearBudget,
      overAmount,
      remainingBudget,
      budgetPercentage,
      overflowPercentage
    };
  }).filter(item => item.total > 0 || item.received > 0);

  const overBudgetCategories = categoryTotals.filter(c => c.isOverBudget);

  // Wealth & Investments Calculations
  const currentMonthSIP = monthlyExpenses
    .filter(e => e.type === "Expense" && ((e.category || "").toLowerCase().includes("sip") || (e.category || "").toLowerCase().includes("mutual") || (e.description || "").toLowerCase().includes("sip") || (e.description || "").toLowerCase().includes("mutual")))
    .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);

  const lifetimeSIP = expenses
    .filter(e => e.type === "Expense" && ((e.category || "").toLowerCase().includes("sip") || (e.category || "").toLowerCase().includes("mutual") || (e.description || "").toLowerCase().includes("sip") || (e.description || "").toLowerCase().includes("mutual")))
    .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);

  const wealthViewEnd = resolveViewEnd({
    selectedMonth,
    selectedYear,
    endDate,
    useRange: filterMode === "range",
  });
  const pfAccumulation = pfSettings.enabled
    ? accumulatePf(pfSettings.pfPeriods, wealthViewEnd.year, wealthViewEnd.monthIndex)
    : { total: 0, months: 0, current: 0, currentEmployee: 0, currentEmployer: 0 };
  const healthAccumulation = pfSettings.enabled
    ? accumulateAmounts(pfSettings.healthPeriods, wealthViewEnd.year, wealthViewEnd.monthIndex)
    : { total: 0, months: 0, current: Number(categoryBudgets["Health Insurance"]) || 0, currentEmployee: 0, currentEmployer: 0 };
  const termAccumulation = accumulateAmounts(pfSettings.termPeriods, wealthViewEnd.year, wealthViewEnd.monthIndex);
  const healthDeductionPerMonth = healthAccumulation.current;

  const currentMonthHealthInsurance = monthlyExpenses
    .filter(e => e.type === "Expense" && ((e.category || "").toLowerCase().includes("health") || (e.category || "").toLowerCase().includes("gmc") || (e.category || "").toLowerCase().includes("mediclaim") || (e.description || "").toLowerCase().includes("health") || (e.description || "").toLowerCase().includes("gmc")))
    .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);

  const lifetimeHealthInsurance = expenses
    .filter(e => e.type === "Expense" && ((e.category || "").toLowerCase().includes("health") || (e.category || "").toLowerCase().includes("gmc") || (e.category || "").toLowerCase().includes("mediclaim") || (e.description || "").toLowerCase().includes("health") || (e.description || "").toLowerCase().includes("gmc")))
    .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);

  const monthlyTotalPF = pfAccumulation.current;
  const activePfMonths = pfAccumulation.months;
  const totalAccumulatedPF = pfSettings.enabled
    ? pfAccumulation.total + (Number(pfSettings.initialCorpus) || 0)
    : 0;
  const totalTermPremium = termAccumulation.total;

  // Total Net Worth = Liquid Net Savings + Lifetime SIP + Accumulated PF Corpus
  const totalNetWorth = newSavingBalance + lifetimeSIP + totalAccumulatedPF;
  const viewTill = `${wealthViewEnd.year}-${String(wealthViewEnd.monthIndex + 1).padStart(2, "0")}`;
  const wealthRangeInvalid =
    toMonthIndex(wealthFrom) != null &&
    toMonthIndex(wealthTo) != null &&
    (toMonthIndex(wealthTo) as number) < (toMonthIndex(wealthFrom) as number);
  const pfSlices = pfSettings.enabled ? explainPf(pfSettings.pfPeriods, wealthFrom, wealthTo) : [];
  const healthSlices = pfSettings.enabled ? explainAmounts(pfSettings.healthPeriods, wealthFrom, wealthTo) : [];
  const termSlices = explainAmounts(pfSettings.termPeriods, wealthFrom, wealthTo);

  const openWealthDetail = (card: "savings" | "sip" | "pf" | "health" | "term") => {
    if (openWealthCard === card) {
      setOpenWealthCard(null);
      return;
    }
    const preset =
      card === "pf" ? pfSettings.pfPeriods[0]?.from
      : card === "health" ? pfSettings.healthPeriods[0]?.from
      : card === "term" ? pfSettings.termPeriods[0]?.from
      : "";
    let from = preset || "";
    if (!from) {
      const earliest = expenses
        .map((exp) => parseTxDate(exp.date).dateStr.slice(0, 7))
        .filter((ym) => /^\d{4}-\d{2}$/.test(ym))
        .sort()[0];
      from = earliest || viewTill;
    }
    setWealthFrom(from);
    setWealthTo(viewTill);
    setOpenWealthCard(card);
    window.setTimeout(() => {
      wealthDetailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
  };

  // 3. Filter displayed logs based on active card filters & live search
  const displayedExpenses = monthlyExpenses.filter((exp) => {
    // 1. Live search query (matches category OR description)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const cat = (exp.category || "").toLowerCase();
      const desc = (exp.description || "").toLowerCase();
      if (!cat.includes(q) && !desc.includes(q)) return false;
    }

    // 2. Type filter
    if (activeFilter.type && exp.type !== activeFilter.type) return false;

    // 3. Category filter matches the category field only, same rule as the cards
    if (activeFilter.category && !sameCategory(exp.category, activeFilter.category)) return false;

    return true;
  });

  const shownExpense = displayedExpenses
    .filter((e) => e.type === "Expense")
    .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
  const shownIncome = displayedExpenses
    .filter((e) => e.type === "Income")
    .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);

  // Pagination calculations
  const totalPages = Math.ceil(displayedExpenses.length / ITEMS_PER_PAGE);
  const paginatedExpenses = displayedExpenses.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  // Helper to extract transactions for export / statement
  const getExportData = (
    scope: "current" | "all",
    customType?: "All" | "Income" | "Expense",
    selectedMonthFilter: string = statementMonth
  ) => {
    let list = expenses;
    if (scope === "current") {
      list = monthlyExpenses;
    }

    // Filter by live search query if any (matches category OR description)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((e) =>
        (e.category || "").toLowerCase().includes(q) ||
        (e.description || "").toLowerCase().includes(q)
      );
    }

    if (activeFilter.category) {
      const selectedCategory = activeFilter.category;
      list = list.filter((e) => sameCategory(e.category, selectedCategory));
    }

    // Determine type: if customType is provided, use it; otherwise use activeFilter.type if set, or "All"
    const typeToFilter = customType !== undefined ? customType : (activeFilter.type || "All");

    if (typeToFilter !== "All") {
      list = list.filter((e) => e.type === typeToFilter);
    }

    // Sort by date descending
    const sorted = [...list].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    let targetName = activeFilter.category
      ? activeFilter.category
      : searchQuery.trim()
      ? `Search: "${searchQuery.trim()}"`
      : "Personal Ledger";

    if (typeToFilter === "All") {
      targetName += (activeFilter.category || searchQuery.trim()) ? " (All Income & Expenses)" : " (Income & Expenses Combined)";
    } else {
      targetName += ` (${typeToFilter}s)`;
    }

    // 1. Group transactions into Month-wise and Year-wise breakdown (from the full scoped sorted list)
    const yearMap = new Map<number, Map<string, {
      year: number;
      monthIndex: number;
      monthKey: string; // e.g. "2026-11"
      monthName: string; // "Nov"
      monthFullName: string; // "November"
      label: string; // "Nov 2026"
      income: number;
      expense: number;
      net: number;
      count: number;
    }>>();

    sorted.forEach((tx) => {
      const txDate = parseTxDate(tx.date);
      const y = txDate.year;
      const m = txDate.month;
      const monthKey = `${y}-${String(m + 1).padStart(2, "0")}`;
      const mName = months[m] ? months[m].slice(0, 3) : `M${m + 1}`;
      const mFullName = months[m] || `Month ${m + 1}`;

      if (!yearMap.has(y)) {
        yearMap.set(y, new Map());
      }
      const mMap = yearMap.get(y)!;
      if (!mMap.has(monthKey)) {
        mMap.set(monthKey, {
          year: y,
          monthIndex: m,
          monthKey,
          monthName: mName,
          monthFullName: mFullName,
          label: `${mName} ${y}`,
          income: 0,
          expense: 0,
          net: 0,
          count: 0,
        });
      }
      const mStat = mMap.get(monthKey)!;
      const amt = Number(tx.amount) || 0;
      if (tx.type === "Income") {
        mStat.income += amt;
      } else {
        mStat.expense += amt;
      }
      mStat.net = mStat.income - mStat.expense;
      mStat.count += 1;
    });

    const yearlyBreakdown = Array.from(yearMap.entries())
      .sort(([yA], [yB]) => yB - yA)
      .map(([year, mMap]) => {
        // Sort months descending (e.g. Nov, Oct, Sep, Aug, ...)
        const monthsList = Array.from(mMap.values()).sort((a, b) => b.monthIndex - a.monthIndex);
        const yearIncome = monthsList.reduce((acc, curr) => acc + curr.income, 0);
        const yearExpense = monthsList.reduce((acc, curr) => acc + curr.expense, 0);
        return {
          year,
          months: monthsList,
          totalIncome: yearIncome,
          totalExpense: yearExpense,
          net: yearIncome - yearExpense,
          totalCount: monthsList.reduce((acc, curr) => acc + curr.count, 0),
        };
      });

    // Flat options list of all months for the selector dropdown
    const allMonthsOptions = yearlyBreakdown.flatMap((yg) =>
      yg.months.map((m) => ({
        key: m.monthKey,
        label: m.label,
        count: m.count,
        year: yg.year,
        income: m.income,
        expense: m.expense,
        net: m.net,
      }))
    );

    // 2. Filter transactions if a specific month is selected
    const isMonthFiltered = Boolean(selectedMonthFilter && selectedMonthFilter !== "all");
    const activeTransactions = isMonthFiltered
      ? sorted.filter((tx) => parseTxDate(tx.date).dateStr.startsWith(selectedMonthFilter))
      : sorted;

    let periodLabel = getContextLabel();
    if (isMonthFiltered) {
      const matchOpt = allMonthsOptions.find((o) => o.key === selectedMonthFilter);
      periodLabel = matchOpt ? `${matchOpt.label} (Filtered Month)` : selectedMonthFilter;
    } else if (scope === "all") {
      if (sorted.length > 0) {
        const oldestDate = new Date(sorted[sorted.length - 1].date);
        const newestDate = new Date(sorted[0].date);

        const formatDate = (d: Date) =>
          d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });

        if (oldestDate.toDateString() === newestDate.toDateString()) {
          periodLabel = formatDate(oldestDate);
        } else {
          periodLabel = `${formatDate(oldestDate)} to ${formatDate(newestDate)}`;
        }
      } else {
        periodLabel = "No Records";
      }
    }

    const totalExp = activeTransactions
      .filter((e) => e.type === "Expense")
      .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
    const totalInc = activeTransactions
      .filter((e) => e.type === "Income")
      .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
    const netBal = totalInc - totalExp;

    let openingBal = 0;
    if (isMonthFiltered) {
      const priorToMonth = expenses.filter(
        (exp) => parseTxDate(exp.date).dateStr < `${selectedMonthFilter}-01`
      );
      openingBal =
        priorToMonth.filter((e) => e.type === "Income").reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0) -
        priorToMonth.filter((e) => e.type === "Expense").reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
    } else {
      const prevList = scope === "current" ? previousExpenses : [];
      openingBal =
        prevList
          .filter((e) => e.type === "Income")
          .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0) -
        prevList
          .filter((e) => e.type === "Expense")
          .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
    }
    const cumulativeBal = openingBal + netBal;

    const exportCategories = Array.from(new Set(activeTransactions.map((e) => e.category).filter(Boolean))) as string[];
    const categoryBreakdown = exportCategories.map((cat) => {
      const spent = activeTransactions
        .filter((e) => e.type === "Expense" && sameCategory(e.category, cat))
        .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
      const receivedAmt = activeTransactions
        .filter((e) => e.type === "Income" && sameCategory(e.category, cat))
        .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
      return {
        category: cat,
        total: spent,
        received: receivedAmt,
        net: receivedAmt - spent,
        percentage: totalExp > 0 ? (spent / totalExp) * 100 : 0,
        incomeShare: totalInc > 0 ? (spent / totalInc) * 100 : 0,
      };
    });

    return {
      targetName,
      typeFilter: typeToFilter,
      periodLabel,
      transactions: activeTransactions,
      allScopedTransactions: sorted,
      totalCount: activeTransactions.length,
      totalExpense: totalExp,
      totalIncome: totalInc,
      netBalance: netBal,
      openingBalance: openingBal,
      cumulativeBalance: cumulativeBal,
      categoryBreakdown,
      yearlyBreakdown,
      allMonthsOptions,
      isMonthFiltered,
      selectedMonthFilter,
    };
  };

  const handleExportExcel = (
    scope: "current" | "all",
    customType: "All" | "Income" | "Expense" = statementType,
    customMonth: string = statementMonth
  ) => {
    const data = getExportData(scope, customType, customMonth);
    if (data.transactions.length === 0) {
      alert(`No transactions found for ${data.targetName} (${data.periodLabel}).`);
      return;
    }

    const wb = XLSX.utils.book_new();

    // Metadata Header with Person, Rolling Savings & Category Breakdown Details
    const wsData: any[][] = [
      ["PERSONAL LEDGER - TRANSACTION STATEMENT"],
      [],
      ["Statement Subject / Person:", data.targetName],
      ["Period / Scope:", data.periodLabel],
      ["Generated Date:", new Date().toLocaleString()],
      ["Total Transactions:", data.totalCount],
      ["Opening / Previous Balance (INR):", data.openingBalance],
      ["Total Income (INR):", data.totalIncome],
      ["Total Expenses (INR):", data.totalExpense],
      ["Current Period Net Savings (INR):", data.netBalance],
      ["Closing / Total Savings Pool (INR):", data.cumulativeBalance],
      ["Savings Rollover Formula:", `Previous (₹${data.openingBalance}) + Current Net (₹${data.netBalance}) = Closing Savings (₹${data.cumulativeBalance})`],
      [],
      ["MONTH-WISE RECEIVED & EXPENSE BREAKDOWN"],
      ["Year / Month", "Received (INR)", "Expense (INR)", "Net Balance (INR)", "Transactions"]
    ];

    data.yearlyBreakdown.forEach((yg) => {
      wsData.push([`--- Calendar Year ${yg.year} ---`, "", "", "", ""]);
      yg.months.forEach((m) => {
        wsData.push([
          m.label,
          m.income,
          m.expense,
          m.net,
          m.count
        ]);
      });
      wsData.push([`${yg.year} Total`, yg.totalIncome, yg.totalExpense, yg.net, yg.totalCount]);
    });

    wsData.push([]);
    wsData.push(["CATEGORY RECEIVED & EXPENSE BREAKDOWN"]);
    wsData.push(["Category Name", "Received (INR)", "Expense (INR)", "Net Received − Expense (INR)", "% of Total Expenses"]);

    data.categoryBreakdown.forEach((cat) => {
      wsData.push([
        cat.category,
        cat.received || 0,
        cat.total,
        cat.net ?? (cat.received || 0) - cat.total,
        `${cat.percentage.toFixed(1)}%`,
      ]);
    });

    wsData.push([]);
    wsData.push(["DETAILED TRANSACTION LOGS"]);
    wsData.push(["Date", "Description / Purpose", "Category / Person", "Type", "Amount (INR)"]);

    // Data rows
    data.transactions.forEach((tx) => {
      const d = new Date(tx.date);
      const dateFormatted = d.toISOString().split("T")[0];
      const amountVal = tx.type === "Income" ? Number(tx.amount) : -Number(tx.amount);
      wsData.push([
        dateFormatted,
        tx.description || "",
        tx.category || "Others",
        tx.type || "Expense",
        amountVal
      ]);
    });

    // Grand total row
    wsData.push([]);
    wsData.push(["Total Income", "", "", "", data.totalIncome]);
    wsData.push(["Total Expenses", "", "", "", -data.totalExpense]);
    wsData.push(["Current Period Net", "", "", "", data.netBalance]);
    wsData.push(["Opening Previous Balance", "", "", "", data.openingBalance]);
    wsData.push(["Closing Total Savings Pool", "", "", "", data.cumulativeBalance]);

    const ws = XLSX.utils.aoa_to_sheet(wsData);

    // Set Column Widths
    ws["!cols"] = [
      { wch: 22 }, // Date / Category / Year-Month
      { wch: 40 }, // Description / Expense
      { wch: 22 }, // Category / % Expenses
      { wch: 20 }, // Type / Net
      { wch: 18 }  // Amount
    ];

    const safeSheetName = (data.targetName.replace(/[^a-zA-Z0-9]/g, "_").slice(0, 25) || "Statement");
    XLSX.utils.book_append_sheet(wb, ws, safeSheetName);

    const monthSuffix = customMonth && customMonth !== "all" ? `_${customMonth}` : "";
    const safeFileName = `${data.targetName.replace(/\s+/g, "_")}_Statement_${scope === "all" ? "AllTime" : "Range"}${monthSuffix}_${new Date().toISOString().split("T")[0]}.xlsx`;
    XLSX.writeFile(wb, safeFileName);
    setShowExportDropdown(false);
  };

  const handleExportCSV = (
    scope: "current" | "all",
    customType: "All" | "Income" | "Expense" = statementType,
    customMonth: string = statementMonth
  ) => {
    const data = getExportData(scope, customType, customMonth);
    if (data.transactions.length === 0) {
      alert(`No transactions found for ${data.targetName} (${data.periodLabel}).`);
      return;
    }

    const headers = ["Date", "Description", "Category", "Type", "Amount (INR)"];
    const rows = data.transactions.map((tx) => {
      const d = new Date(tx.date);
      const dateFormatted = d.toISOString().split("T")[0];
      const desc = `"${(tx.description || "").replace(/"/g, '""')}"`;
      const cat = `"${(tx.category || "Others").replace(/"/g, '""')}"`;
      const type = tx.type || "Expense";
      const amt = tx.type === "Income" ? Number(tx.amount) : -Number(tx.amount);
      return [dateFormatted, desc, cat, type, amt].join(",");
    });

    const monthLines = data.yearlyBreakdown.flatMap((yg) => [
      `# Year ${yg.year} Total: Received ₹${yg.totalIncome}, Expense ₹${yg.totalExpense}, Net ₹${yg.net} (${yg.totalCount} txns)`,
      ...yg.months.map((m) => `#   ${m.label}: Received ₹${m.income}, Expense ₹${m.expense}, Net ₹${m.net} (${m.count} txns)`)
    ]).join("\n");

    const categoryLines = data.categoryBreakdown.map(
      (c) => `# Category: ${c.category}, Received: ₹${c.received || 0}, Expense: ₹${c.total}, Net: ₹${c.net ?? (c.received || 0) - c.total}`
    ).join("\n");

    const metaComments = [
      `# PERSONAL LEDGER - TRANSACTION STATEMENT`,
      `# Subject / Person: ${data.targetName}`,
      `# Scope: ${data.periodLabel}`,
      `# Generated On: ${new Date().toLocaleString()}`,
      `# Total Transactions: ${data.totalCount}`,
      `# Opening / Previous Balance: ₹${data.openingBalance}`,
      `# Total Income: +₹${data.totalIncome}`,
      `# Total Expenses: -₹${data.totalExpense}`,
      `# Current Period Net: ₹${data.netBalance}`,
      `# Closing Total Savings Pool: ₹${data.cumulativeBalance}`,
      `# Equation: Previous (₹${data.openingBalance}) + Current Net (₹${data.netBalance}) = Closing Savings (₹${data.cumulativeBalance})`,
      `# --- Month-Wise Breakdown ---`,
      monthLines,
      `# --- Category Spend Distribution ---`,
      categoryLines,
      ``
    ].join("\n");

    const csvContent = metaComments + headers.join(",") + "\n" + rows.join("\n") + `\nTotal Income,,,,${data.totalIncome}\nTotal Expenses,,,,-${data.totalExpense}\nPeriod Net Balance,,,,${data.netBalance}\nOpening Balance,,,,${data.openingBalance}\nClosing Total Savings Pool,,,,${data.cumulativeBalance}`;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const monthSuffix = customMonth && customMonth !== "all" ? `_${customMonth}` : "";
    const safeFileName = `${data.targetName.replace(/\s+/g, "_")}_Statement_${scope === "all" ? "AllTime" : "Range"}${monthSuffix}_${new Date().toISOString().split("T")[0]}.csv`;
    link.setAttribute("href", url);
    link.setAttribute("download", safeFileName);
    link.click();
    setShowExportDropdown(false);
  };

  const handleOpenShareModal = (targetScope?: "current" | "all", targetMonth?: string) => {
    if (targetScope) setStatementScope(targetScope);
    if (targetMonth) setStatementMonth(targetMonth);
    const randomPin = Math.floor(100000 + Math.random() * 900000).toString();
    setSharePassword(randomPin);
    setShareResult(null);
    setCopiedLink(false);
    setCopiedMessage(false);
    setShowExportDropdown(false);
    setShowShareModal(true);
  };

  const handleCreateShareLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sharePassword || sharePassword.trim().length < 3) {
      alert("Password must be at least 3 characters.");
      return;
    }

    setShareLoading(true);
    try {
      const data = getExportData(statementScope, statementType, statementMonth);
      const res = await fetch("/api/reports/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: sharePassword.trim(),
          reportData: data,
          scope: statementScope,
          statementType,
          statementMonth,
          expiresInDays: shareExpiresIn === "never" ? null : parseInt(shareExpiresIn, 10),
          title: `${data.targetName} - Transaction Statement`,
        }),
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error || "Failed to generate share link");
      }

      const fullUrl = `${window.location.origin}${resData.sharePath}`;
      setShareResult({
        url: fullUrl,
        password: sharePassword.trim(),
      });
    } catch (err: any) {
      alert(err.message || "Failed to create share link.");
    } finally {
      setShareLoading(false);
    }
  };

  const activeCategories = form.type === "Income"
    ? Array.from(new Set([...incomeCategories, ...expenseCategories]))
    : expenseCategories;



  return (
    <div className="relative min-h-screen bg-[#030308] flex flex-col justify-between">
      <div className="cyber-grid"></div>

      <div className="relative z-10 flex flex-col flex-grow">
        <Navigation />

        <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 flex-grow">
          {/* Header & Month Selector & Quick Modals */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
            <div>
              <h2 className="page-heading text-xl font-black uppercase tracking-widest text-slate-900 dark:text-slate-200">Personal Ledger</h2>
              <p className="page-subheading text-xs text-slate-500 uppercase tracking-wider mt-0.5">Manage cash flows, category budgets & wealth assets</p>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              {/* Category Budgets & PF Settings Action Buttons */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowBudgetModal(true)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer shadow-sm ${
                    overBudgetCategories.length > 0
                      ? "bg-red-500/20 text-red-400 border-red-500/40 animate-pulse"
                      : "bg-white/[0.02] light:bg-white text-indigo-400 border-indigo-500/20 hover:border-indigo-500/40"
                  }`}
                  title="Configure monthly budget targets"
                >
                  <SlidersHorizontal size={12} className={overBudgetCategories.length > 0 ? "text-red-400" : "text-indigo-400"} />
                  <span>Budgets {overBudgetCategories.length > 0 && `(${overBudgetCategories.length} Alert)`}</span>
                </button>

                {modules.wealth ? (
                  <button
                    type="button"
                    onClick={() => setShowPfModal(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-500/10 hover:bg-teal-500/20 text-teal-400 border border-teal-500/20 text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer shadow-sm"
                    title="Configure Provident Fund (PF) and SIP settings"
                  >
                    <PiggyBank size={12} className="text-teal-400" />
                    <span>PF & Wealth</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      updateModule("wealth", true);
                      setShowPfModal(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/[0.03] hover:bg-teal-500/10 text-slate-500 hover:text-teal-400 border border-slate-200 dark:border-white/10 hover:border-teal-500/30 text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer"
                    title="Enable Wealth, SIP & Provident Fund Hub"
                  >
                    <Landmark size={12} />
                    <span>+ Wealth & PF</span>
                  </button>
                )}
              </div>

              {/* Premium 3D Floating Mode selector bar */}
              <div className="filter-bar flex flex-wrap items-center gap-3 bg-white dark:bg-[#0c0c16]/60 shadow-lg dark:shadow-[0_8px_30px_rgb(0,0,0,0.5)] border border-slate-200 dark:border-white/10 p-2 rounded-xl hover:border-slate-300 dark:hover:border-white/15 transition-all w-full sm:w-auto">
                {/* Toggle switch for Range vs Month */}
                <div className="mode-toggle flex bg-slate-100 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 p-0.5 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setFilterMode("range")}
                    className={`px-2 py-1 text-[9px] font-bold uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                      filterMode === "range"
                        ? "active bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/20"
                        : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    Range
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterMode("month")}
                    className={`px-2 py-1 text-[9px] font-bold uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                      filterMode === "month"
                        ? "active bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/20"
                        : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    Month
                  </button>
                </div>

                {filterMode === "month" ? (
                  /* Month Mode */
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handlePrevMonth}
                      className="bar-btn p-1 rounded-lg bg-slate-100 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 hover:bg-slate-200 dark:hover:bg-white/[0.08] text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer transition-all"
                    >
                      <ChevronLeft size={13} />
                    </button>

                    <select
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                      className="bg-transparent text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 outline-none cursor-pointer py-1 px-1 font-sans"
                    >
                      <option value={-1} className="bg-white dark:bg-[#0c0c16] text-indigo-600 dark:text-indigo-400 font-bold">ALL MONTHS</option>
                      {months.map((m, idx) => (
                        <option key={m} value={idx} className="bg-white dark:bg-[#0c0c16] text-slate-800 dark:text-slate-300">{m.toUpperCase()}</option>
                      ))}
                    </select>

                    <select
                      value={selectedYear}
                      onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                      className="bg-transparent text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 outline-none cursor-pointer py-1 px-1 font-sans"
                    >
                      <option value={-1} className="bg-white dark:bg-[#0c0c16] text-indigo-600 dark:text-indigo-400 font-bold">ALL YEARS</option>
                      {availableYears.map((year) => (
                        <option key={year} value={year} className="bg-white dark:bg-[#0c0c16] text-slate-800 dark:text-slate-300">{year}</option>
                      ))}
                    </select>

                    <button
                      onClick={handleNextMonth}
                      className="bar-btn p-1 rounded-lg bg-slate-100 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 hover:bg-slate-200 dark:hover:bg-white/[0.08] text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer transition-all"
                    >
                      <ChevronRight size={13} />
                    </button>
                  </div>
                ) : (
                  /* Range Mode (From Date & To Date) */
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="range-pill flex items-center gap-1 bg-indigo-50 dark:bg-indigo-500/5 border border-indigo-200 dark:border-indigo-500/20 px-2 py-1 rounded-xl text-indigo-600 dark:text-indigo-400">
                      <span className="text-[8px] uppercase tracking-wider font-bold text-slate-500 font-sans mr-1">From</span>
                      <input
                        type="date"
                        value={startDate || ""}
                        onChange={(e) => setStartDate(e.target.value || null)}
                        className="bg-transparent border-none outline-none text-xs font-bold text-indigo-600 dark:text-indigo-400 cursor-pointer font-mono w-[110px] min-h-[1.5rem] py-0.5"
                      />
                    </div>
                    <div className="range-pill flex items-center gap-1 bg-indigo-50 dark:bg-indigo-500/5 border border-indigo-200 dark:border-indigo-500/20 px-2 py-1 rounded-xl text-indigo-600 dark:text-indigo-400">
                      <span className="text-[8px] uppercase tracking-wider font-bold text-slate-500 font-sans mr-1">Till</span>
                      <input
                        type="date"
                        value={endDate || ""}
                        onChange={(e) => setEndDate(e.target.value || null)}
                        className="bg-transparent border-none outline-none text-xs font-bold text-indigo-600 dark:text-indigo-400 cursor-pointer font-mono w-[110px] min-h-[1.5rem] py-0.5"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ── 🔴 RED ALERT BANNER (If Any Category Exceeds Monthly Budget) ── */}
          {overBudgetCategories.length > 0 && (
            <div className="mb-6 p-4 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-500/40 shadow-xl shadow-red-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-pulse">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-red-100 dark:bg-red-500/20 text-red-600 dark:text-red-400 border border-red-300 dark:border-red-500/30 flex-shrink-0">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-red-700 dark:text-red-400 flex items-center gap-1.5">
                    <span>🔴 RED ALERT: {overBudgetCategories.length} {overBudgetCategories.length === 1 ? "Category" : "Categories"} Over Budget ({getContextLabel()})</span>
                  </h4>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    {overBudgetCategories.map((c) => (
                      <span key={c.category} className="text-[10px] font-mono text-slate-900 dark:text-slate-200 bg-white dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 px-2 py-0.5 rounded-lg shadow-sm">
                        <strong className="text-red-700 dark:text-red-400 font-black">{c.category}:</strong> ₹{c.total.toLocaleString()} / ₹{c.budget.toLocaleString()} (+{c.overflowPercentage.toFixed(0)}% Overflow • {c.budgetPercentage.toFixed(0)}% Budget • {c.incomeShare.toFixed(1)}% Income • +₹{c.overAmount.toLocaleString()} over)
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBudgetModal(true)}
                className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-[9px] uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap self-start sm:self-auto shadow-lg shadow-red-500/20"
              >
                Adjust Budgets
              </button>
            </div>
          )}

          {/* Grid Overview Cards (Filtered by selected Month & Year, horizontally scrollable on mobile with native momentum) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3.5 mb-6">
            {/* Income Card */}
            <div
              onClick={() => handleCardFilter("Income", null, "Income")}
              className={`p-3.5 rounded-xl cursor-pointer min-w-0 mini-3d-card transition-all active:scale-[0.98] ${
                activeFilter.type === "Income" && !activeFilter.category
                  ? "mini-3d-card-active-income"
                  : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[9px] uppercase tracking-widest text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1">
                  <TrendingUp size={10} />
                  <span>Income</span>
                </span>
                <span className="text-[8px] font-mono font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-500/30 px-1.5 py-0.5 rounded">
                  Inflow
                </span>
              </div>
              <h3 className="text-lg font-black font-mono text-emerald-700 dark:text-emerald-400 mt-1">₹{incomeTotal.toLocaleString()}</h3>
              <div className="mt-1.5 pt-1 border-t border-slate-200 dark:border-white/5 space-y-0.5 text-[8px] font-mono text-slate-600 dark:text-slate-400">
                <div className="flex items-center justify-between">
                  <span>Total Inflow</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">100%</span>
                </div>
                <div className="text-[7.5px] truncate">
                  {getContextLabel()}
                </div>
              </div>
            </div>

            {/* Expenses Card with Total % of Income */}
            <div
              onClick={() => handleCardFilter("Expense", null, "Expense")}
              className={`p-3.5 rounded-xl cursor-pointer min-w-0 mini-3d-card transition-all active:scale-[0.98] ${
                activeFilter.type === "Expense" && !activeFilter.category
                  ? "mini-3d-card-active-expense"
                  : ""
              }`}
              title={`Total Expenses: ₹${expenseTotal.toLocaleString()} (${incomeTotal > 0 ? ((expenseTotal / incomeTotal) * 100).toFixed(1) : 0}% of Monthly Income)`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[9px] uppercase tracking-widest text-red-700 dark:text-red-400 font-bold flex items-center gap-1">
                  <TrendingDown size={10} />
                  <span>Expenses</span>
                </span>
                {incomeTotal > 0 && (
                  <span className="text-[8px] font-mono font-black text-red-800 dark:text-red-300 bg-red-100 dark:bg-red-950/80 border border-red-300 dark:border-red-500/40 px-1.5 py-0.5 rounded">
                    {((expenseTotal / incomeTotal) * 100).toFixed(1)}%
                  </span>
                )}
              </div>
              <h3 className="text-lg font-black font-mono text-red-700 dark:text-red-400 mt-1">₹{expenseTotal.toLocaleString()}</h3>
              <div className="mt-1.5 pt-1 border-t border-slate-200 dark:border-white/5 space-y-0.5 text-[8px] font-mono text-slate-600 dark:text-slate-400">
                <div className="flex items-center justify-between">
                  <span>% of Income:</span>
                  <span className="font-bold text-red-700 dark:text-red-400">
                    {incomeTotal > 0 ? `${((expenseTotal / incomeTotal) * 100).toFixed(1)}%` : "0%"}
                  </span>
                </div>
                <div className="text-[7.5px] truncate">
                  {getContextLabel()}
                </div>
              </div>
            </div>

            {/* Net Savings / Rollover Card */}
            <div
              onClick={() => handleCardFilter(null, null, "All")}
              className={`p-3.5 rounded-xl cursor-pointer min-w-0 mini-3d-card relative group transition-all active:scale-[0.98] ${
                !activeFilter.type && !activeFilter.category
                  ? "mini-3d-card-active-savings"
                  : ""
              }`}
              title={`Net Savings (${getContextLabel()}): ₹${currentPeriodBalance.toLocaleString()} (${incomeTotal > 0 ? ((currentPeriodBalance / incomeTotal) * 100).toFixed(1) : 0}% of Income) | Total Savings Pool: ₹${newSavingBalance.toLocaleString()}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[9px] uppercase tracking-widest text-indigo-700 dark:text-indigo-400 font-bold flex items-center gap-1">
                  <Wallet size={10} />
                  <span>Net Savings</span>
                </span>
                <div className="flex items-center gap-1">
                  {incomeTotal > 0 && (
                    <span className={`text-[8px] font-mono font-black px-1.5 py-0.5 rounded ${
                      currentPeriodBalance >= 0
                        ? "text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-500/40"
                        : "text-red-800 dark:text-red-300 bg-red-100 dark:bg-red-950/80 border border-red-300 dark:border-red-500/40"
                    }`}>
                      {currentPeriodBalance >= 0 ? "+" : ""}{((currentPeriodBalance / incomeTotal) * 100).toFixed(1)}%
                    </span>
                  )}
                  {previousBalance !== 0 && (
                    <span className="text-[7.5px] font-mono font-bold text-indigo-800 dark:text-indigo-300 bg-indigo-100 dark:bg-indigo-950/80 border border-indigo-300 dark:border-indigo-500/30 px-1 py-0.5 rounded" title="Includes previous savings rollover">
                      Roll
                    </span>
                  )}
                </div>
              </div>
              <h3 className={`text-lg font-black font-mono mt-1 ${currentPeriodBalance >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>
                {currentPeriodBalance >= 0 ? "+" : ""}₹{currentPeriodBalance.toLocaleString()}
              </h3>
              <div className="mt-1.5 pt-1 border-t border-slate-200 dark:border-white/5 space-y-0.5 text-[8px] font-mono">
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                  <span>Total Savings Pool:</span>
                  <span className={`font-bold ${newSavingBalance >= 0 ? "text-slate-900 dark:text-slate-100" : "text-red-700 dark:text-red-400"}`}>
                    ₹{newSavingBalance.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[7.5px] text-slate-500 dark:text-slate-400">
                  <span>{incomeTotal > 0 ? `${((currentPeriodBalance / incomeTotal) * 100).toFixed(1)}% Saved` : "0% Saved"}</span>
                  <span className="truncate ml-1">Prev: {previousBalance >= 0 ? "+" : ""}₹{previousBalance.toLocaleString()}</span>
                </div>
              </div>
            </div>

            {/* Dynamic Category Spend Cards with Income % Badges & Budget Status */}
            {categoryTotals.map((item) => {
              const theme = getCategoryTheme(item.category, item.isOverBudget, item.isNearBudget);
              return (
                <div
                  key={item.category}
                  onClick={() => handleCardFilter(null, item.category, item.category)}
                  className={`p-3.5 rounded-xl cursor-pointer min-w-0 mini-3d-card transition-all active:scale-[0.98] ${
                    item.isOverBudget ? theme.cardBg : ""
                  } ${
                    activeFilter.category === item.category
                      ? "mini-3d-card-active-category ring-2 ring-indigo-500"
                      : ""
                  }`}
                  title={`${item.category}: Expense ₹${item.total.toLocaleString()}${item.received > 0 ? ` · Received ₹${item.received.toLocaleString()}` : ""} | Budget: ₹${item.budget.toLocaleString()} ${item.isOverBudget ? `(+${item.overflowPercentage.toFixed(0)}% Over Budget Limit)` : ""}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[9px] uppercase tracking-widest text-slate-700 dark:text-slate-400 font-bold truncate pr-1">{item.category}</span>
                    <span
                      className={`text-[8px] font-mono font-bold px-1.5 py-0.5 rounded border whitespace-nowrap ${
                        item.isOverBudget
                          ? "text-red-800 dark:text-red-300 bg-red-100 dark:bg-red-950/80 border-red-300 dark:border-red-500/40 font-black"
                          : `${theme.bg} ${theme.border} ${theme.text}`
                      }`}
                      title={`${item.category}: ${item.incomeShare > 0 ? `${item.incomeShare.toFixed(1)}% of Income` : `${item.percentage.toFixed(1)}% of Expenses`}${item.isOverBudget ? ` (+${item.overflowPercentage.toFixed(0)}% over budget)` : ""}`}
                    >
                      {item.incomeShare > 0 ? `${item.incomeShare.toFixed(1)}%` : `${item.percentage.toFixed(1)}%`}
                    </span>
                  </div>

                  <h3 className={`text-lg font-black font-mono mt-1 ${item.isOverBudget ? "text-red-700 dark:text-red-400" : "mini-3d-card-value text-slate-900 dark:text-slate-100"}`}>
                    ₹{item.total.toLocaleString()}
                  </h3>
                  {item.received > 0 && (
                    <p className="text-[8px] font-mono font-bold text-emerald-400 mt-0.5 truncate" title={`Received ₹${item.received.toLocaleString()} · Expense ₹${item.total.toLocaleString()}`}>
                      Received +₹{item.received.toLocaleString()}
                    </p>
                  )}

                  {/* Structured 2-line detail for mobile & desktop */}
                  <div className="mt-1.5 pt-1 border-t border-slate-200 dark:border-white/5 space-y-0.5 text-[8px] font-mono">
                    <div className="flex items-center justify-between">
                      {item.isOverBudget ? (
                        <span className="text-red-700 dark:text-red-400 font-bold truncate">
                          +₹{item.overAmount.toLocaleString()} over limit
                        </span>
                      ) : item.budget > 0 ? (
                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold truncate">
                          ₹{item.remainingBudget.toLocaleString()} left
                        </span>
                      ) : (
                        <span className="text-slate-600 dark:text-slate-400 truncate">
                          {item.percentage.toFixed(0)}% of Expenses
                        </span>
                      )}

                      {item.budget > 0 && (
                        <span className="text-slate-500 dark:text-slate-400 font-medium text-[7.5px] ml-1 whitespace-nowrap">
                          (Lim: ₹{item.budget.toLocaleString()})
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[7.5px]">
                      <span className="text-slate-600 dark:text-slate-400">
                        {item.incomeShare > 0 ? `${item.incomeShare.toFixed(1)}% of Income` : `${item.percentage.toFixed(1)}% of Expenses`}
                      </span>
                      {item.isOverBudget && (
                        <span className="text-red-700 dark:text-red-400 font-bold whitespace-nowrap ml-1">
                          +{item.overflowPercentage.toFixed(0)}% Over
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

          </div>

          {/* ── 🏛️ WEALTH, INVESTMENTS & PROVIDENT FUND (PF) HUB ── */}
          {modules.wealth && (
            <div className="glass-card card-glow-teal p-5 rounded-2xl border border-teal-200 dark:border-teal-500/20 mb-8 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-white/5 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-teal-500/10 border border-teal-500/20 text-teal-600 dark:text-teal-400">
                  <Landmark size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <span>Wealth, SIP & Provident Fund Hub</span>
                    <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-500/20 text-teal-800 dark:text-teal-300 border border-teal-300 dark:border-teal-500/30">
                      Total: ₹{totalNetWorth.toLocaleString()}
                    </span>
                  </h3>
                  <p className="text-[10px] text-slate-600 dark:text-slate-400">
                    Click a card to check its amount from one month to another. PF shows your share plus the company share, then the sum.
                  </p>
                </div>
              </div>

              {/* Configure PF & Salary Deductions Button */}
              <button
                type="button"
                onClick={() => setShowPfModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-500/10 hover:bg-teal-100 dark:hover:bg-teal-500/20 border border-teal-200 dark:border-teal-500/30 text-teal-800 dark:text-teal-300 text-xs font-bold transition-all cursor-pointer shadow-sm"
              >
                <SlidersHorizontal size={13} />
                <span>Configure PF & Insurance</span>
              </button>
            </div>

            {/* 4 Wealth Pillars Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
              {/* Cumulative Net Savings */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => openWealthDetail("savings")}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openWealthDetail("savings"); } }}
                className={`p-3.5 rounded-xl bg-purple-50 dark:bg-purple-950/20 border flex flex-col justify-between cursor-pointer ${openWealthCard === "savings" ? "border-purple-400 ring-2 ring-purple-400/60" : "border-purple-200 dark:border-purple-500/20"}`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold uppercase tracking-widest text-purple-800 dark:text-purple-400 flex items-center gap-1">
                      <Wallet size={11} />
                      <span>Net Savings</span>
                    </span>
                    <span className="text-[8px] font-mono font-bold text-purple-800 dark:text-purple-300 bg-purple-100 dark:bg-purple-900/40 border border-purple-200 dark:border-purple-800 px-1.5 py-0.5 rounded">
                      {incomeTotal > 0 ? `${currentPeriodBalance >= 0 ? "+" : ""}${((currentPeriodBalance / incomeTotal) * 100).toFixed(1)}% Saved` : getContextLabel()}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2 mt-1">
                    <h3 className={`text-xl font-black font-mono ${currentPeriodBalance >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>
                      {currentPeriodBalance >= 0 ? "+" : ""}₹{currentPeriodBalance.toLocaleString()}
                    </h3>
                    <span className="text-[10px] font-mono text-slate-600 dark:text-slate-400 font-semibold">
                      (Total Pool: ₹{newSavingBalance.toLocaleString()})
                    </span>
                  </div>
                </div>
                <p className="text-[8px] font-mono text-slate-600 dark:text-slate-400 mt-2 truncate">
                  Prev: {previousBalance >= 0 ? "+" : ""}₹{previousBalance.toLocaleString()} | Saved: {incomeTotal > 0 ? `${((currentPeriodBalance / incomeTotal) * 100).toFixed(1)}%` : "0%"} ({getContextLabel()})
                </p>
              </div>

              {/* SIP & Mutual Funds */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => openWealthDetail("sip")}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openWealthDetail("sip"); } }}
                className={`p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border flex flex-col justify-between cursor-pointer ${openWealthCard === "sip" ? "border-emerald-400 ring-2 ring-emerald-400/60" : "border-emerald-200 dark:border-emerald-500/20"}`}
              >
                <div>
                  <span className="text-[9px] font-bold uppercase tracking-widest text-emerald-800 dark:text-emerald-400 flex items-center gap-1">
                    <TrendingUp size={11} />
                    <span>SIP & Mutual Funds</span>
                  </span>
                  <h3 className="text-xl font-black font-mono text-slate-900 dark:text-slate-100 mt-1">
                    ₹{lifetimeSIP.toLocaleString()}
                  </h3>
                </div>
                <p className="text-[8px] font-mono text-slate-600 dark:text-slate-400 mt-2">
                  {currentMonthSIP > 0 ? `+₹${currentMonthSIP.toLocaleString()} logged in ${getContextLabel()}` : "Monthly wealth creation"}
                </p>
              </div>

              {/* Provident Fund (PF / EPF) - Dynamic & Opt-In */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => openWealthDetail("pf")}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openWealthDetail("pf"); } }}
                className={`p-3.5 rounded-xl border flex flex-col justify-between transition-all cursor-pointer ${
                pfSettings.enabled
                  ? "bg-indigo-50 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-500/20"
                  : "bg-slate-50 dark:bg-white/[0.02] border-slate-200 dark:border-white/5 opacity-80"
              } ${openWealthCard === "pf" ? "ring-2 ring-indigo-400/70" : ""}`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold uppercase tracking-widest text-indigo-800 dark:text-indigo-400 flex items-center gap-1">
                      <Building size={11} />
                      <span>Provident Fund (PF)</span>
                    </span>
                    {pfSettings.enabled ? (
                      <span className="text-[8px] font-mono font-bold text-indigo-800 dark:text-indigo-400 bg-indigo-100 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/20 px-1.5 py-0.5 rounded">
                        ₹{monthlyTotalPF.toLocaleString()}/mo
                      </span>
                    ) : (
                      <span className="text-[8px] font-mono text-slate-600 dark:text-slate-400 bg-slate-200/60 dark:bg-white/5 px-1.5 py-0.5 rounded">
                        Optional
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl font-black font-mono text-slate-900 dark:text-slate-100 mt-1">
                    {pfSettings.enabled ? `₹${totalAccumulatedPF.toLocaleString()}` : "Not Active"}
                  </h3>
                </div>
                <p className="text-[8px] font-mono text-slate-600 dark:text-slate-400 mt-2">
                  {pfSettings.enabled ? (
                    `₹${pfAccumulation.currentEmployee.toLocaleString()} + ₹${pfAccumulation.currentEmployer.toLocaleString()} = ₹${monthlyTotalPF.toLocaleString()}/mo · ${activePfMonths} mos`
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setShowPfModal(true); }}
                      className="text-teal-700 dark:text-teal-400 hover:underline cursor-pointer font-bold"
                    >
                      + Turn on PF tracking
                    </button>
                  )}
                </p>
              </div>

              {/* Health Insurance Deduction */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => openWealthDetail("health")}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openWealthDetail("health"); } }}
                className={`p-3.5 rounded-xl border flex flex-col justify-between transition-all cursor-pointer ${
                pfSettings.enabled && healthAccumulation.total > 0
                  ? "bg-cyan-50 dark:bg-cyan-950/20 border-cyan-200 dark:border-cyan-500/20"
                  : "bg-slate-50 dark:bg-white/[0.02] border-slate-200 dark:border-white/5 opacity-80"
              } ${openWealthCard === "health" ? "ring-2 ring-cyan-400/70" : ""}`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold uppercase tracking-widest text-cyan-800 dark:text-cyan-400 flex items-center gap-1">
                      <Shield size={11} />
                      <span>Health Insurance</span>
                    </span>
                    {pfSettings.enabled && (healthDeductionPerMonth > 0 || healthAccumulation.total > 0) ? (
                      <span className="text-[8px] font-mono font-bold text-cyan-800 dark:text-cyan-300 bg-cyan-100 dark:bg-cyan-900/40 border border-cyan-200 dark:border-cyan-800 px-1.5 py-0.5 rounded">
                        ₹{healthDeductionPerMonth.toLocaleString()}/mo
                      </span>
                    ) : (
                      <span className="text-[8px] font-mono text-slate-600 dark:text-slate-400 bg-slate-200/60 dark:bg-white/5 px-1.5 py-0.5 rounded">
                        Optional
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl font-black font-mono text-slate-900 dark:text-slate-100 mt-1">
                    {pfSettings.enabled && healthAccumulation.total > 0
                      ? `₹${healthAccumulation.total.toLocaleString()}`
                      : "Not Active"}
                  </h3>
                </div>
                <p className="text-[8px] font-mono text-slate-600 dark:text-slate-400 mt-2">
                  {pfSettings.enabled && healthAccumulation.months > 0 ? (
                    `₹${healthDeductionPerMonth.toLocaleString()}/mo this month · ${healthAccumulation.months} mos tracked`
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setShowPfModal(true); }}
                      className="text-teal-700 dark:text-teal-400 hover:underline cursor-pointer font-bold"
                    >
                      + Turn on GMC deduction
                    </button>
                  )}
                </p>
              </div>

              {/* Term Insurance */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => openWealthDetail("term")}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openWealthDetail("term"); } }}
                className={`p-3.5 rounded-xl border flex flex-col justify-between transition-all cursor-pointer ${
                termAccumulation.total > 0
                  ? "bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-500/20"
                  : "bg-slate-50 dark:bg-white/[0.02] border-slate-200 dark:border-white/5 opacity-80"
              } ${openWealthCard === "term" ? "ring-2 ring-amber-400/70" : ""}`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold uppercase tracking-widest text-amber-800 dark:text-amber-400 flex items-center gap-1">
                      <Shield size={11} />
                      <span>Term Insurance</span>
                    </span>
                    {termAccumulation.current > 0 ? (
                      <span className="text-[8px] font-mono font-bold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/40 border border-amber-200 dark:border-amber-800 px-1.5 py-0.5 rounded">
                        ₹{termAccumulation.current.toLocaleString()}/mo
                      </span>
                    ) : (
                      <span className="text-[8px] font-mono text-slate-600 dark:text-slate-400 bg-slate-200/60 dark:bg-white/5 px-1.5 py-0.5 rounded">
                        Optional
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl font-black font-mono text-slate-900 dark:text-slate-100 mt-1">
                    {termAccumulation.total > 0 ? `₹${totalTermPremium.toLocaleString()}` : "Not Active"}
                  </h3>
                </div>
                <p className="text-[8px] font-mono text-slate-600 dark:text-slate-400 mt-2">
                  {termAccumulation.months > 0 ? (
                    `₹${termAccumulation.current.toLocaleString()}/mo this month · ${termAccumulation.months} mos of premiums`
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setShowPfModal(true); }}
                      className="text-teal-700 dark:text-teal-400 hover:underline cursor-pointer font-bold"
                    >
                      + Set term premium dates
                    </button>
                  )}
                </p>
              </div>
            </div>

            {openWealthCard && (
              <div ref={wealthDetailRef} className="scroll-mt-24 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-black/20 p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-slate-100">
                      {openWealthCard === "pf" && "Provident Fund details"}
                      {openWealthCard === "health" && "Health insurance details"}
                      {openWealthCard === "term" && "Term insurance details"}
                      {openWealthCard === "sip" && "SIP & mutual fund details"}
                      {openWealthCard === "savings" && "Net savings details"}
                    </h4>
                    <p className="text-[10px] text-slate-500 mt-0.5">Choose a from month and a till month. Each row is one rate, with its monthly sum and the total for those months.</p>
                  </div>
                  <button type="button" onClick={() => setOpenWealthCard(null)} className="p-1.5 rounded-xl text-slate-400 hover:text-slate-200 cursor-pointer" title="Close details">
                    <X size={14} />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 max-w-md">
                  <label className="space-y-1">
                    <span className="text-[8px] uppercase tracking-wider text-slate-500">From</span>
                    <input type="month" value={wealthFrom} onChange={(e) => setWealthFrom(e.target.value)} className="w-full bg-white dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl py-2 px-2 text-xs font-mono font-bold text-slate-900 dark:text-slate-100 outline-none" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[8px] uppercase tracking-wider text-slate-500">Till</span>
                    <input type="month" value={wealthTo} onChange={(e) => setWealthTo(e.target.value)} className="w-full bg-white dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl py-2 px-2 text-xs font-mono font-bold text-slate-900 dark:text-slate-100 outline-none" />
                  </label>
                </div>

                {wealthRangeInvalid ? (
                  <p className="text-xs text-red-400 font-mono">Till is before From. Pick an end month on or after the start month.</p>
                ) : openWealthCard === "pf" ? (
                  <WealthSliceTable
                    mode="pf"
                    slices={pfSlices}
                    opening={
                      (Number(pfSettings.initialCorpus) || 0) > 0 && wealthFrom <= (pfSettings.pfPeriods[0]?.from || wealthFrom)
                        ? Number(pfSettings.initialCorpus) || 0
                        : 0
                    }
                    empty="No PF deduction in this range. Turn tracking on and set the dates in Configure."
                  />
                ) : openWealthCard === "health" ? (
                  <WealthSliceTable mode="amount" slices={healthSlices} opening={0} empty="No health deduction in this range." />
                ) : openWealthCard === "term" ? (
                  <WealthSliceTable mode="amount" slices={termSlices} opening={0} empty="No term premium in this range. Add the premium dates in Configure." />
                ) : (
                  <LedgerWindowTable
                    card={openWealthCard}
                    expenses={expenses}
                    from={wealthFrom}
                    to={wealthTo}
                    parseTxDate={parseTxDate}
                  />
                )}
              </div>
            )}
          </div>
          )}
          {/* ── Visual Category & Share Allocation Bar & Rolling Savings Info Banner ── */}
          <div className="glass-card p-5 rounded-2xl border border-white/5 mb-8 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                  <PieChart size={14} />
                </span>
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-200 light:text-slate-800">
                    Category Allocation & Spending Breakdown ({getContextLabel()})
                  </h4>
                  <p className="text-[9px] uppercase tracking-wider text-slate-500">
                    Percentage-wise distribution of total ₹{expenseTotal.toLocaleString()} expenses
                  </p>
                </div>
              </div>

              {/* Rolling Savings Balance Info Badge */}
              <div className="flex items-center gap-2 bg-indigo-950/40 light:bg-indigo-50 border border-indigo-500/20 px-3 py-1.5 rounded-xl font-mono text-[10px]">
                <Info size={13} className="text-indigo-400 flex-shrink-0" />
                <span className="text-slate-300 light:text-slate-700">
                  Prev: <strong className={previousBalance >= 0 ? "text-slate-200 light:text-slate-900" : "text-red-400"}>₹{previousBalance.toLocaleString()}</strong> + Curr: <strong className={currentPeriodBalance >= 0 ? "text-emerald-400 light:text-emerald-600" : "text-red-400"}>₹{currentPeriodBalance.toLocaleString()}</strong> = <strong className="text-indigo-400 light:text-indigo-600 font-bold">₹{newSavingBalance.toLocaleString()} (New Saving Balance)</strong>
                </span>
              </div>
            </div>

            {/* Segmented Stacked Progress Bar */}
            {expenseTotal > 0 ? (
              <div className="space-y-3">
                <div className="w-full bg-white/5 light:bg-slate-200 h-3 rounded-full overflow-hidden flex shadow-inner">
                  {categoryTotals.map((item) => {
                    const theme = getCategoryTheme(item.category, item.isOverBudget, item.isNearBudget);
                    if (item.total <= 0) return null;
                    return (
                      <div
                        key={item.category}
                        style={{ width: `${Math.max(item.percentage, 1)}%` }}
                        className={`${theme.bar} h-full transition-all duration-300 relative group cursor-pointer`}
                        title={`${item.category}: ₹${item.total.toLocaleString()} (${item.percentage.toFixed(1)}%) ${item.isOverBudget ? "⚠️ OVER BUDGET" : ""}`}
                        onClick={() => handleCardFilter(null, item.category, item.category)}
                      />
                    );
                  })}
                </div>

                {/* Category Chips with Live % Allocation & Red Alert Badges */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {categoryTotals.map((item) => {
                    const theme = getCategoryTheme(item.category, item.isOverBudget, item.isNearBudget);
                    const isFiltered = activeFilter.category === item.category;
                    return (
                      <button
                        key={item.category}
                        type="button"
                        onClick={() => handleCardFilter(null, item.category, item.category)}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-[10px] font-mono transition-all cursor-pointer ${
                          item.isOverBudget
                            ? "bg-red-500/20 text-red-300 border-red-500/50 shadow-md shadow-red-500/20"
                            : isFiltered
                            ? "bg-indigo-600 text-white border-indigo-400 shadow-lg shadow-indigo-500/20"
                            : `${theme.bg} ${theme.border} hover:border-white/20 text-slate-300 light:text-slate-800`
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${theme.bar}`} />
                        <span className="font-bold font-sans uppercase text-[9px]">{item.category}</span>
                        <span className="font-black text-slate-200 light:text-slate-900">₹{item.total.toLocaleString()}</span>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${item.isOverBudget ? "bg-red-500 text-white" : isFiltered ? "bg-white/20 text-white" : `${theme.bg} ${theme.text}`}`}>
                          {item.isOverBudget ? `⚠️ ${item.incomeShare.toFixed(1)}% Inc` : `${item.incomeShare > 0 ? item.incomeShare.toFixed(1) : item.percentage.toFixed(1)}%`}
                        </span>
                      </button>
                    );
                  })}

                  {activeFilter.category && (
                    <button
                      type="button"
                      onClick={() => setActiveFilter({ type: null, category: null, label: "All" })}
                      className="text-[9px] uppercase tracking-wider font-bold text-slate-500 hover:text-slate-300 light:hover:text-slate-700 underline ml-2 cursor-pointer"
                    >
                      Clear Category Filter
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-500 italic py-2">
                No expenses recorded for {getContextLabel()} to display percentage breakdown.
              </div>
            )}
          </div>


          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Form Column */}
            <div className="lg:col-span-1">
              <div className="glass-card card-glow-purple p-6 rounded-2xl border border-white/5">
                <h3 className="text-xs font-black uppercase tracking-widest text-slate-200 mb-6 flex items-center gap-2">
                  <CreditCard size={14} className="text-purple-400" />
                  <span>Log New Entry</span>
                </h3>

                {error && (
                  <div className="mb-4 p-3 rounded-xl bg-red-950/40 border border-red-500/20 text-red-400 text-xs font-medium">
                    ⚠️ {error}
                  </div>
                )}

                {success && (
                  <div className="mb-4 p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/20 text-emerald-400 text-xs font-medium">
                    ✅ {success}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* Type Selector (Income vs Expense) */}
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold tracking-widest text-purple-400">Transaction Type</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleTypeChange("Expense")}
                        className={`py-2 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer border transition-all ${
                          form.type === "Expense"
                            ? "bg-red-500/10 text-red-400 border-red-500/20"
                            : "bg-white/[0.01] text-slate-500 border-transparent hover:text-slate-300"
                        }`}
                      >
                        Expense
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTypeChange("Income")}
                        className={`py-2 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer border transition-all ${
                          form.type === "Income"
                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                            : "bg-white/[0.01] text-slate-500 border-transparent hover:text-slate-300"
                        }`}
                      >
                        Income
                      </button>
                    </div>
                  </div>

                  {/* Date */}
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold tracking-widest text-purple-400">Date</label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-600">
                        <Calendar size={14} />
                      </span>
                      <input
                        type="date"
                        name="date"
                        value={form.date}
                        onChange={handleInputChange}
                        className="w-full bg-white/[0.02] border border-white/5 focus:border-purple-500/50 rounded-xl py-2 pl-9 pr-4 text-base sm:text-xs text-slate-200 outline-none transition-all"
                        required
                      />
                    </div>
                  </div>

                  {/* Amount */}
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold tracking-widest text-purple-400">Amount (₹)</label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-600">
                        <IndianRupee size={14} />
                      </span>
                      <input
                        type="number"
                        name="amount"
                        value={form.amount}
                        onChange={handleInputChange}
                        placeholder="0.00"
                        min="0.01"
                        step="0.01"
                        className="w-full bg-white/[0.02] border border-white/5 focus:border-purple-500/50 rounded-xl py-2 pl-9 pr-4 text-base sm:text-xs text-slate-200 placeholder-slate-600 outline-none transition-all"
                        required
                      />
                    </div>
                  </div>

                  {/* Category */}
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold tracking-widest text-purple-400">Category / Share</label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-600">
                        <Tag size={14} />
                      </span>
                      <select
                        name="category"
                        value={form.category}
                        onChange={handleInputChange}
                        className="w-full bg-white/[0.02] border border-white/5 focus:border-purple-500/50 rounded-xl py-2 pl-9 pr-4 text-base sm:text-xs text-slate-200 outline-none transition-all cursor-pointer"
                        required
                      >
                        {activeCategories.map((cat) => (
                          <option key={cat} value={cat} className="bg-[#0c0c16]">
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex gap-3 mt-1 px-1">
                      <button
                        type="button"
                        onClick={() => {
                          const newCat = prompt("Enter new category name:");
                          if (newCat && newCat.trim()) {
                            handleAddCustomCategory(newCat.trim());
                          }
                        }}
                        className="text-[9px] text-indigo-400 hover:text-indigo-300 font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                      >
                        + Add Custom
                      </button>
                      {form.category !== "Others" && (
                        <button
                          type="button"
                          onClick={handleDeleteCustomCategory}
                          className="text-[9px] text-red-400 hover:text-red-300 font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                        >
                          - Delete Selected
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Description */}
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold tracking-widest text-purple-400">Description / Note</label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-600">
                        <FileText size={14} />
                      </span>
                      <input
                        type="text"
                        name="description"
                        value={form.description}
                        onChange={handleInputChange}
                        placeholder="e.g. Broadband, Salary deposit"
                        className="w-full bg-white/[0.02] border border-white/5 focus:border-purple-500/50 rounded-xl py-2 pl-9 pr-4 text-base sm:text-xs text-slate-200 placeholder-slate-600 outline-none transition-all"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full mt-4 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 text-white text-[10px] font-bold uppercase tracking-widest py-2.5 rounded-xl cursor-pointer flex items-center justify-center gap-1.5 shadow-lg shadow-purple-500/20 transition-all"
                  >
                    {submitting ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Plus size={12} />
                    )}
                    <span>Save Record</span>
                  </button>
                </form>
              </div>
            </div>

            {/* List Column */}
            <div ref={logsRef} className="lg:col-span-2 scroll-mt-24">
              <div className="glass-card card-glow-indigo p-6 rounded-2xl border border-white/5 h-full flex flex-col min-h-[400px]">
                <h3 className="text-xs font-black uppercase tracking-widest text-slate-200 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <span className="flex items-center gap-2">
                    <Sparkles size={14} className="text-indigo-400 animate-pulse flex-shrink-0" />
                    <span className="leading-normal flex flex-wrap items-center gap-1.5">
                      <span>Logs ({getContextLabel()})</span>
                      {activeFilter.label !== "All" && (
                        <span className="text-[8px] text-indigo-400 bg-indigo-950/60 border border-indigo-500/20 px-2 py-0.5 rounded-full font-mono font-bold uppercase whitespace-nowrap">
                          Filtered: {activeFilter.label}
                        </span>
                      )}
                      <span className="text-[8px] text-emerald-300 bg-emerald-950/40 border border-emerald-500/20 px-2 py-0.5 rounded-full font-mono font-bold whitespace-nowrap">
                        Received +₹{shownIncome.toLocaleString()}
                      </span>
                      <span className="text-[8px] text-red-300 bg-red-950/40 border border-red-500/20 px-2 py-0.5 rounded-full font-mono font-bold whitespace-nowrap">
                        Expense ₹{shownExpense.toLocaleString()}
                      </span>
                      {searchQuery.trim() && (
                        <span className="text-[8px] text-purple-400 bg-purple-950/60 border border-purple-500/20 px-2 py-0.5 rounded-full font-mono font-bold uppercase whitespace-nowrap">
                          Search: &quot;{searchQuery.trim()}&quot;
                        </span>
                      )}
                    </span>
                  </span>

                  <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end flex-wrap">
                    {/* Live Search Input (matches category OR description) */}
                    <div className="relative flex items-center">
                      <Search size={11} className="absolute left-2.5 text-slate-400 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search name / note..."
                        className="bg-white/[0.02] light:bg-white border border-white/5 light:border-slate-200 focus:border-indigo-500/50 rounded-lg py-1 pl-7 pr-6 text-[9px] font-medium text-slate-200 light:text-slate-800 placeholder-slate-500 outline-none w-28 sm:w-36 transition-all"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery("")}
                          className="absolute right-1.5 text-slate-400 hover:text-slate-200 p-0.5 rounded cursor-pointer"
                        >
                          <X size={10} />
                        </button>
                      )}
                    </div>

                    {/* General category dropdown filter */}
                    <select
                      value={activeFilter.category || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) {
                          setActiveFilter({ type: null, category: null, label: "All" });
                        } else {
                          setActiveFilter({
                            type: null,
                            category: val,
                            label: val,
                          });
                        }
                      }}
                      className="bg-white/[0.02] light:bg-white border border-white/5 light:border-slate-200 focus:border-indigo-500/50 rounded-lg py-1 px-2.5 text-[9px] font-bold uppercase tracking-wider text-slate-300 light:text-slate-700 outline-none cursor-pointer font-sans"
                    >
                      <option value="" className="bg-white dark:bg-[#0c0c16] text-slate-800 dark:text-slate-300">ALL CATEGORIES</option>
                      <optgroup label="Expenses" className="bg-white dark:bg-[#0c0c16] text-slate-500">
                        {expenseCategories.map(cat => (
                          <option key={cat} value={cat} className="bg-white dark:bg-[#0c0c16] text-slate-800 dark:text-slate-300">{cat.toUpperCase()}</option>
                        ))}
                      </optgroup>
                      <optgroup label="Income" className="bg-white dark:bg-[#0c0c16] text-slate-500">
                        {incomeCategories.map(cat => (
                          <option key={cat} value={cat} className="bg-white dark:bg-[#0c0c16] text-slate-800 dark:text-slate-300">{cat.toUpperCase()}</option>
                        ))}
                      </optgroup>
                    </select>

                    {(activeFilter.label !== "All" || searchQuery) && (
                      <button
                        onClick={() => {
                          setActiveFilter({ type: null, category: null, label: "All" });
                          setSearchQuery("");
                        }}
                        className="text-[9px] text-slate-500 hover:text-slate-300 light:text-slate-600 light:hover:text-slate-800 underline font-bold uppercase tracking-wider cursor-pointer font-mono whitespace-nowrap"
                      >
                        Reset
                      </button>
                    )}


                    {/* Export Button with Quick Actions & Statement Modal */}
                    <div className="relative" ref={exportDropdownRef}>
                      <button
                        type="button"
                        onClick={() => setShowExportDropdown(!showExportDropdown)}
                        className="flex items-center gap-1.5 bg-indigo-600/10 hover:bg-indigo-600/20 light:bg-indigo-50 light:hover:bg-indigo-100 text-indigo-400 hover:text-indigo-300 light:text-indigo-600 border border-indigo-500/20 hover:border-indigo-500/40 light:border-indigo-200 px-2.5 py-1 rounded-lg text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer shadow-sm"
                        title="Export transactions & person statements"
                      >
                        <Download size={11} className="text-indigo-400 light:text-indigo-600" />
                        <span>Export</span>
                        <ChevronDown size={10} className={`transition-transform duration-200 ${showExportDropdown ? "rotate-180" : ""}`} />
                      </button>

                      {showExportDropdown && (
                        <div className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-64 max-w-[calc(100vw-2.5rem)] rounded-xl border border-white/10 dark:border-white/10 light:border-slate-200 bg-[#0c0c16]/95 light:bg-white backdrop-blur-xl shadow-2xl p-2 z-50 text-xs animate-in fade-in zoom-in-95 duration-150">
                          <div className="px-2.5 py-1.5 border-b border-white/5 light:border-slate-100 mb-1">
                            <p className="text-[10px] font-black uppercase tracking-wider text-slate-300 light:text-slate-800">
                              Export {activeFilter.category || (activeFilter.type ? `${activeFilter.type}s` : "Ledger")}
                            </p>
                            <p className="text-[9px] text-slate-500 light:text-slate-400 font-mono truncate">
                              {displayedExpenses.length} records in {getContextLabel()}
                            </p>
                          </div>

                          <div className="space-y-1">
                            {/* Quick Excel Download for current view */}
                            <button
                              type="button"
                              onClick={() => handleExportExcel("current")}
                              className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider text-slate-200 light:text-slate-700 hover:bg-emerald-500/10 hover:text-emerald-400 light:hover:text-emerald-600 transition-all text-left cursor-pointer group"
                            >
                              <div className="flex items-center gap-2">
                                <FileSpreadsheet size={13} className="text-emerald-400 flex-shrink-0" />
                                <span>Excel (.xlsx) - Current Range</span>
                              </div>
                              <span className="text-[8px] font-mono text-slate-500 group-hover:text-emerald-400">XLSX</span>
                            </button>

                            {/* Quick CSV Download for current view */}
                            <button
                              type="button"
                              onClick={() => handleExportCSV("current")}
                              className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider text-slate-200 light:text-slate-700 hover:bg-blue-500/10 hover:text-blue-400 light:hover:text-blue-600 transition-all text-left cursor-pointer group"
                            >
                              <div className="flex items-center gap-2">
                                <FileText size={13} className="text-blue-400 flex-shrink-0" />
                                <span>CSV (.csv) - Current Range</span>
                              </div>
                              <span className="text-[8px] font-mono text-slate-500 group-hover:text-blue-400">CSV</span>
                            </button>

                            {activeFilter.category && (
                              <>
                                <div className="my-1 border-t border-white/5 light:border-slate-100" />
                                <div className="px-2.5 py-0.5">
                                  <span className="text-[8px] font-black uppercase tracking-widest text-purple-400">
                                    All-Time Records
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleExportExcel("all")}
                                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider text-slate-200 light:text-slate-700 hover:bg-purple-500/10 hover:text-purple-400 light:hover:text-purple-600 transition-all text-left cursor-pointer group"
                                >
                                  <div className="flex items-center gap-2">
                                    <FileSpreadsheet size={13} className="text-purple-400 flex-shrink-0" />
                                    <span>All {activeFilter.category} (Excel)</span>
                                  </div>
                                  <span className="text-[8px] font-mono text-slate-500 group-hover:text-purple-400">
                                    {expenses.filter(e => e.category === activeFilter.category).length} tx
                                  </span>
                                </button>
                              </>
                            )}

                            <div className="my-1 border-t border-white/5 light:border-slate-100" />

                            {/* Detailed Statement & Print Modal */}
                            <button
                              type="button"
                              onClick={() => {
                                setShowExportDropdown(false);
                                setStatementScope("current");
                                setShowStatementModal(true);
                              }}
                              className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider text-indigo-400 hover:bg-indigo-500/10 transition-all text-left cursor-pointer"
                            >
                              <div className="flex items-center gap-2">
                                <Printer size={13} className="text-indigo-400 flex-shrink-0" />
                                <span>Statement & Print / PDF</span>
                              </div>
                            </button>

                            {/* Share Protected Link */}
                            <button
                              type="button"
                              onClick={() => handleOpenShareModal("current")}
                              className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider text-teal-400 hover:bg-teal-500/10 transition-all text-left cursor-pointer"
                            >
                              <div className="flex items-center gap-2">
                                <Share2 size={13} className="text-teal-400 flex-shrink-0" />
                                <span>Share Protected Link</span>
                              </div>
                              <span className="text-[8px] font-mono text-teal-400/80">PIN</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                </h3>

                {loading ? (
                  <div className="flex-grow flex items-center justify-center">
                    <Loader2 size={20} className="text-slate-600 animate-spin" />
                  </div>
                ) : displayedExpenses.length === 0 ? (
                  <div className="flex-grow flex items-center justify-center text-center text-xs text-slate-600 italic">
                    No transactions matching filter "{activeFilter.label}" for {getContextLabel()}.
                  </div>
                ) : (
                  <div className="flex-grow flex flex-col justify-between">
                    <div className="overflow-y-auto max-h-[500px] pr-2 space-y-3">
                      {paginatedExpenses.map((exp) =>
                        editingId === exp._id ? (
                          /* ── INLINE EDIT ROW ── */
                          <div key={exp._id} className="p-4 rounded-xl border border-indigo-500/30 bg-indigo-500/5 space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div>
                                <label className="text-[9px] uppercase tracking-wider text-slate-500 font-mono">Date</label>
                                <input type="date" value={editForm.date} onChange={e => setEditForm({...editForm, date: e.target.value})}
                                  className="w-full mt-0.5 bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500/50" />
                              </div>
                              <div>
                                <label className="text-[9px] uppercase tracking-wider text-slate-500 font-mono">Amount (₹)</label>
                                <input type="number" value={editForm.amount} onChange={e => setEditForm({...editForm, amount: e.target.value})}
                                  className="w-full mt-0.5 bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500/50" />
                              </div>
                            </div>
                            <div>
                              <label className="text-[9px] uppercase tracking-wider text-slate-500 font-mono">Description</label>
                              <input type="text" value={editForm.description} onChange={e => setEditForm({...editForm, description: e.target.value})}
                                className="w-full mt-0.5 bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500/50" />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div>
                                <label className="text-[9px] uppercase tracking-wider text-slate-500 font-mono">Category</label>
                                <select value={editForm.category} onChange={e => setEditForm({...editForm, category: e.target.value})}
                                  className="w-full mt-0.5 bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500/50">
                                  {(editForm.type === "Income"
                                    ? Array.from(new Set([...incomeCategories, ...expenseCategories, editForm.category]))
                                    : Array.from(new Set([...expenseCategories, editForm.category]))
                                  ).filter(Boolean).map(c => <option key={c} value={c}>{c}</option>)}
                                </select>
                              </div>
                              <div>
                                <label className="text-[9px] uppercase tracking-wider text-slate-500 font-mono">Type</label>
                                <select value={editForm.type} onChange={e => setEditForm({...editForm, type: e.target.value})}
                                  className="w-full mt-0.5 bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500/50">
                                  <option value="Expense">Expense</option>
                                  <option value="Income">Income</option>
                                </select>
                              </div>
                            </div>
                            <div className="flex items-center justify-end gap-2 pt-1">
                              <button onClick={() => setEditingId(null)} className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 px-3 py-1.5 rounded-lg hover:bg-white/5 border border-white/10 transition-all cursor-pointer">
                                <X size={12} /> Cancel
                              </button>
                              <button onClick={() => handleEditSave(exp._id)} className="flex items-center gap-1 text-xs text-white bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 rounded-lg transition-all cursor-pointer">
                                <Check size={12} /> Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          /* ── READ VIEW ROW ── */
                          <div
                            key={exp._id}
                            className="flex items-center justify-between p-4 rounded-xl border border-white/5 bg-white/[0.01] hover:bg-white/[0.03] transition-all group"
                          >
                            <div className="flex items-center gap-4 min-w-0 flex-grow">
                              <div className="w-9 h-9 rounded-lg bg-white/[0.02] border border-white/5 flex flex-col items-center justify-center flex-shrink-0">
                                <span className="text-[8px] font-bold text-slate-500 uppercase font-mono">
                                  {new Date(exp.date).toLocaleDateString("en-US", { month: "short" })}
                                </span>
                                <span className="text-[11px] font-black text-slate-300 leading-none">
                                  {new Date(exp.date).toLocaleDateString("en-US", { day: "2-digit" })}
                                </span>
                              </div>
                              <div className="min-w-0 flex-grow">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="text-xs font-bold text-slate-200 break-all pr-2" title={exp.description}>{exp.description}</p>
                                  <span className={`text-[8px] font-bold uppercase tracking-wider px-1 py-0.5 rounded font-mono flex-shrink-0 ${
                                    exp.type === "Income"
                                      ? "bg-emerald-950/20 text-emerald-400 border border-emerald-500/10"
                                      : "bg-red-950/20 text-red-400 border border-red-500/10"
                                  }`}>
                                    {exp.type}
                                  </span>
                                </div>
                                <span className="inline-block text-[9px] uppercase tracking-wider font-bold font-mono text-purple-400 bg-purple-950/20 border border-purple-500/10 px-1.5 py-0.5 rounded-md mt-1">
                                  {exp.category}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className={`text-sm font-black font-mono ${
                                exp.type === "Income" ? "text-emerald-400" : "text-slate-100"
                              }`}>
                                {exp.type === "Income" ? "+" : "-"}₹{exp.amount.toLocaleString()}
                              </span>
                              <button
                                onClick={() => handleEditStart(exp)}
                                className="text-slate-500 hover:text-indigo-400 p-1.5 rounded-lg hover:bg-indigo-500/10 transition-all cursor-pointer"
                                title="Edit Entry"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                onClick={() => handleDelete(exp._id)}
                                className="text-slate-500 hover:text-red-400 p-1.5 rounded-lg hover:bg-red-500/10 transition-all cursor-pointer"
                                title="Delete Ledger Entry"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        )
                      )}

                    </div>

                    {/* Pagination Controls */}
                    {totalPages > 1 && (
                      <div className="flex items-center justify-between border-t border-white/5 pt-4 mt-6 font-sans text-xs">
                        <button
                          onClick={() => {
                            setCurrentPage((p) => Math.max(1, p - 1));
                            if (logsRef.current) {
                              logsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
                            }
                          }}
                          disabled={currentPage === 1}
                          className="px-3.5 py-2 rounded-xl bg-white/[0.02] hover:bg-white/[0.08] border border-white/5 text-slate-400 hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed transition-all font-bold uppercase tracking-wider text-[10px] cursor-pointer"
                        >
                          Previous
                        </button>
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest font-mono">
                          Page {currentPage} of {totalPages}
                        </span>
                        <button
                          onClick={() => {
                            setCurrentPage((p) => Math.min(totalPages, p + 1));
                            if (logsRef.current) {
                              logsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
                            }
                          }}
                          disabled={currentPage === totalPages}
                          className="px-3.5 py-2 rounded-xl bg-white/[0.02] hover:bg-white/[0.08] border border-white/5 text-slate-400 hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed transition-all font-bold uppercase tracking-wider text-[10px] cursor-pointer"
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>

        {/* ── DETAILED STATEMENT & PRINT / PDF MODAL ── */}

        {showStatementModal && (() => {
          const stmtData = getExportData(statementScope, statementType, statementMonth);
          const fmtCurrency = (val: number, withPlus: boolean = false) => {
            const num = Number(val) || 0;
            if (num < 0) return `-₹${Math.abs(num).toLocaleString()}`;
            if (withPlus && num > 0) return `+₹${num.toLocaleString()}`;
            return `₹${num.toLocaleString()}`;
          };
          return (
            <div className="statement-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto">
              <div className="statement-modal-card relative w-full max-w-4xl bg-[#0c0c16] light:bg-white border border-white/10 light:border-slate-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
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
                          <span>👤 {stmtData.targetName}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Filter Switches: Type, Scope & Month */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Combined (All) vs Expense vs Income */}
                    <div className="flex bg-white/[0.03] light:bg-slate-200 border border-white/5 light:border-slate-300 p-0.5 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setStatementType("All")}
                        className={`px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                          statementType === "All"
                            ? "bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 font-black"
                            : "text-slate-400 hover:text-slate-200 light:text-slate-600"
                        }`}
                      >
                        Combined (All)
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatementType("Expense")}
                        className={`px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                          statementType === "Expense"
                            ? "bg-red-500/20 text-red-400 border border-red-500/30 font-black"
                            : "text-slate-400 hover:text-slate-200 light:text-slate-600"
                        }`}
                      >
                        Expenses
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatementType("Income")}
                        className={`px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                          statementType === "Income"
                            ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-black"
                            : "text-slate-400 hover:text-slate-200 light:text-slate-600"
                        }`}
                      >
                        Income
                      </button>
                    </div>

                    {/* Scope Switcher: Range vs All-Time */}
                    <div className="flex bg-white/[0.03] light:bg-slate-200 border border-white/5 light:border-slate-300 p-0.5 rounded-lg">
                      <button
                        type="button"
                        onClick={() => {
                          setStatementScope("current");
                          setStatementMonth("all");
                        }}
                        className={`px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                          statementScope === "current"
                            ? "bg-indigo-500/20 text-indigo-400 border border-indigo-500/30"
                            : "text-slate-400 hover:text-slate-200 light:text-slate-600"
                        }`}
                      >
                        Current Range
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStatementScope("all");
                          setStatementMonth("all");
                        }}
                        className={`px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                          statementScope === "all"
                            ? "bg-indigo-500/20 text-indigo-400 border border-indigo-500/30"
                            : "text-slate-400 hover:text-slate-200 light:text-slate-600"
                        }`}
                      >
                        All-Time Records
                      </button>
                    </div>

                    {/* Month Filter Selector (Combined vs Specific Month) */}
                    {stmtData.allMonthsOptions.length > 0 && (
                      <div className="flex items-center gap-1 bg-white/[0.03] light:bg-slate-200 border border-white/5 light:border-slate-300 p-0.5 rounded-lg">
                        <Calendar size={12} className="text-indigo-400 ml-1.5 flex-shrink-0" />
                        <select
                          value={statementMonth}
                          onChange={(e) => setStatementMonth(e.target.value)}
                          className="bg-transparent text-slate-300 light:text-slate-800 font-bold uppercase tracking-wider px-2 py-1 rounded cursor-pointer outline-none text-[9px] font-mono"
                          title="Filter or Combine statement by Month"
                        >
                          <option value="all" className="bg-[#0c0c16] text-slate-200 font-bold">
                            ALL MONTHS (COMBINED)
                          </option>
                          {stmtData.allMonthsOptions.map((opt) => (
                            <option key={opt.key} value={opt.key} className="bg-[#0c0c16] text-slate-200 font-mono">
                              {opt.label.toUpperCase()} ({opt.count} TXNS)
                            </option>
                          ))}
                        </select>
                        {statementMonth !== "all" && (
                          <button
                            type="button"
                            onClick={() => setStatementMonth("all")}
                            className="px-1.5 py-0.5 text-[8px] font-black bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 rounded cursor-pointer transition-all uppercase mr-0.5"
                            title="Reset to All Months Combined"
                          >
                            All
                          </button>
                        )}
                      </div>
                    )}

                    {/* Clear All Filters Button */}
                    {(statementMonth !== "all" || statementType !== "All") && (
                      <button
                        type="button"
                        onClick={() => {
                          setStatementMonth("all");
                          setStatementType("All");
                        }}
                        className="flex items-center gap-1.5 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 light:text-amber-800 border border-amber-500/40 transition-all cursor-pointer shadow-sm animate-pulse"
                        title="Clear all active statement filters"
                      >
                        <RotateCcw size={11} />
                        <span>Clear Filters</span>
                      </button>
                    )}

                    {/* Share Link button in modal top header */}
                    <button
                      type="button"
                      onClick={() => handleOpenShareModal()}
                      className="flex items-center gap-1.5 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider rounded-lg bg-teal-500/15 hover:bg-teal-500/25 text-teal-300 border border-teal-500/30 transition-all cursor-pointer shadow-sm"
                      title="Create a password-protected shareable link for this report"
                    >
                      <Share2 size={12} />
                      <span>Share Link</span>
                    </button>

                    <button
                      onClick={() => {
                        setShowStatementModal(false);
                        setStatementMonth("all");
                      }}
                      className="p-1.5 text-slate-400 hover:text-slate-200 rounded-lg hover:bg-white/5 transition-all cursor-pointer"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                {/* Printable Statement Document Content */}
                <div className="overflow-y-auto p-6 space-y-6 flex-grow" id="printable-statement">
                  {/* Statement Paper Header */}
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-6 border-b border-white/10 light:border-slate-200">
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-mono uppercase tracking-widest text-indigo-400 font-bold">
                        Personal Labs • Transaction Ledger Statement
                      </span>
                      <h2 className="text-xl font-black uppercase tracking-wider text-slate-100 light:text-slate-900 mt-1">
                        {stmtData.targetName}
                      </h2>
                      <p className="text-xs text-slate-400 light:text-slate-500 pt-0.5">
                        Period: <strong className="text-slate-200 light:text-slate-700">{stmtData.periodLabel}</strong>
                      </p>
                    </div>

                    <div className="text-left sm:text-right font-mono text-xs text-slate-400 space-y-0.5">
                      <p className="text-[9px] uppercase tracking-wider text-slate-500">Generated On</p>
                      <p className="text-slate-200 light:text-slate-800 font-bold">{new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}</p>
                      <p className="text-[10px] text-slate-500">{new Date().toLocaleTimeString()}</p>
                    </div>
                  </div>

                  {/* Summary KPI Cards in Statement */}
                  <div className="statement-kpi-grid grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="statement-kpi-card p-3 rounded-xl bg-white/[0.02] light:bg-slate-50 border border-white/5 light:border-slate-200">
                      <span className="text-[9px] uppercase tracking-wider text-slate-500 font-bold">Opening Balance</span>
                      <p className={`text-base font-black font-mono mt-1 ${stmtData.openingBalance >= 0 ? "text-slate-200 light:text-slate-800" : "text-red-400 light:text-red-600"}`}>
                        {fmtCurrency(stmtData.openingBalance)}
                      </p>
                    </div>
                    <div className="statement-kpi-card p-3 rounded-xl bg-emerald-950/10 light:bg-emerald-50 border border-emerald-500/10 light:border-emerald-200">
                      <span className="text-[9px] uppercase tracking-wider text-emerald-400 light:text-emerald-700 font-bold">Total Income</span>
                      <p className="text-base font-black font-mono text-emerald-400 light:text-emerald-700 mt-1">{fmtCurrency(stmtData.totalIncome, true)}</p>
                    </div>
                    <div className="statement-kpi-card p-3 rounded-xl bg-red-950/10 light:bg-red-50 border border-red-500/10 light:border-red-200">
                      <span className="text-[9px] uppercase tracking-wider text-red-400 light:text-red-700 font-bold">Total Expenses</span>
                      <p className="text-base font-black font-mono text-red-400 light:text-red-700 mt-1">{fmtCurrency(stmtData.totalExpense)}</p>
                    </div>
                    <div className="statement-kpi-card p-3 rounded-xl bg-purple-950/10 light:bg-purple-50 border border-purple-500/10 light:border-purple-200">
                      <span className="text-[9px] uppercase tracking-wider text-purple-400 light:text-purple-700 font-bold">Period Net</span>
                      <p className={`text-base font-black font-mono mt-1 ${stmtData.netBalance >= 0 ? "text-purple-400 light:text-purple-700" : "text-red-400 light:text-red-700"}`}>
                        {fmtCurrency(stmtData.netBalance, true)}
                      </p>
                    </div>
                    <div className="statement-kpi-card p-3 rounded-xl bg-indigo-950/10 light:bg-indigo-50 border border-indigo-500/10 light:border-indigo-200 col-span-2 sm:col-span-1">
                      <span className="text-[9px] uppercase tracking-wider text-indigo-400 light:text-indigo-700 font-bold">Total Savings Pool</span>
                      <p className={`text-base font-black font-mono mt-1 ${stmtData.cumulativeBalance >= 0 ? "text-emerald-400 light:text-emerald-700" : "text-red-400 light:text-red-700"}`}>
                        {fmtCurrency(stmtData.cumulativeBalance)}
                      </p>
                    </div>
                  </div>

                  {/* Savings Rollover Formula Banner */}
                  <div className="statement-formula-banner p-2.5 rounded-xl bg-indigo-500/5 light:bg-indigo-50/60 border border-indigo-500/15 flex flex-wrap items-center justify-between gap-2 text-[9.5px] font-mono">
                    <span className="text-slate-400 light:text-slate-600 font-bold uppercase tracking-wider">
                      Savings Rollover Formula:
                    </span>
                    <span className="text-slate-200 light:text-slate-800">
                      Opening ({fmtCurrency(stmtData.openingBalance)}) + Period Net ({fmtCurrency(stmtData.netBalance, true)}) = <strong className="text-indigo-400 light:text-indigo-700 font-bold">{fmtCurrency(stmtData.cumulativeBalance)} (Total Savings Pool)</strong>
                    </span>
                  </div>

                  {/* ── 📅 MONTH-WISE BREAKDOWN & YEARLY TOTALS IN REPORT TOP ── */}
                  {stmtData.yearlyBreakdown && stmtData.yearlyBreakdown.length > 0 && (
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
                            onClick={() => setStatementMonth("all")}
                            className={`px-2 py-0.5 rounded-md border transition-all cursor-pointer ${
                              statementMonth === "all"
                                ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/40 font-bold"
                                : "bg-white/[0.02] text-slate-400 border-white/10 hover:text-slate-200"
                            }`}
                          >
                            Combined (All Months)
                          </button>
                          {statementMonth !== "all" && (
                            <span className="px-2 py-0.5 rounded-md bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 font-bold">
                              Filtered: {stmtData.allMonthsOptions.find(o => o.key === statementMonth)?.label || statementMonth}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Year Breakdown Cards / Grid (Side-by-side in print and desktop) */}
                      <div className={`grid gap-3 ${stmtData.yearlyBreakdown.length > 1 ? "grid-cols-1 md:grid-cols-2 statement-year-grid" : "grid-cols-1"}`}>
                        {stmtData.yearlyBreakdown.map((yg) => (
                          <div key={yg.year} className="table-print-wrapper rounded-xl border border-white/10 light:border-slate-200 overflow-hidden flex flex-col justify-between">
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
                                  {yg.months.map((m) => {
                                    const isSelected = statementMonth === m.monthKey;
                                    return (
                                      <tr
                                        key={m.monthKey}
                                        onClick={() => {
                                          setStatementMonth(statementMonth === m.monthKey ? "all" : m.monthKey);
                                          setTimeout(() => {
                                            const el = document.getElementById("statement-detailed-transaction-logs");
                                            if (el) {
                                              el.scrollIntoView({ behavior: "smooth", block: "start" });
                                            }
                                          }, 60);
                                        }}
                                        className={`cursor-pointer transition-all hover:bg-white/[0.04] light:hover:bg-slate-100 group ${
                                          isSelected ? "bg-indigo-500/20 light:bg-indigo-100/70 font-bold border-l-2 border-indigo-400" : ""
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
                                        <td className="py-0.5 px-2 text-right text-emerald-400 light:text-emerald-700 font-bold whitespace-nowrap">
                                          {m.income > 0 ? `+₹${m.income.toLocaleString()}` : "₹0"}
                                        </td>
                                        <td className="py-0.5 px-2 text-right text-slate-100 light:text-slate-900 font-bold whitespace-nowrap">
                                          ₹{m.expense.toLocaleString()}
                                        </td>
                                        <td className={`py-0.5 px-2 text-right font-bold whitespace-nowrap ${
                                          m.net >= 0 ? "text-emerald-400 light:text-emerald-700" : "text-red-400 light:text-red-700"
                                        }`}>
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
                                <span className={yg.net >= 0 ? "text-emerald-400 light:text-emerald-700" : "text-red-400 light:text-red-700"}>
                                  {fmtCurrency(yg.net, true)}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Combined All-Time Total strip */}
                      {stmtData.yearlyBreakdown.length > 1 && (
                        <div className="py-1.5 px-3 rounded-lg bg-white/[0.04] light:bg-slate-100 border border-white/10 light:border-slate-300 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono font-black">
                          <span className="uppercase tracking-wider text-slate-200 light:text-slate-800 text-[9px]">
                            Combined All-Time Total ({stmtData.yearlyBreakdown.reduce((acc, y) => acc + y.months.length, 0)} Months Recorded)
                          </span>
                          <div className="flex items-center gap-3">
                            <span className="text-emerald-400 light:text-emerald-700">
                              Received: +₹{stmtData.yearlyBreakdown.reduce((acc, y) => acc + y.totalIncome, 0).toLocaleString()}
                            </span>
                            <span className="text-slate-200 light:text-slate-900">
                              Expenses: ₹{stmtData.yearlyBreakdown.reduce((acc, y) => acc + y.totalExpense, 0).toLocaleString()}
                            </span>
                            <span className={
                              (stmtData.yearlyBreakdown.reduce((acc, y) => acc + y.totalIncome, 0) - stmtData.yearlyBreakdown.reduce((acc, y) => acc + y.totalExpense, 0)) >= 0
                                ? "text-emerald-400 light:text-emerald-700"
                                : "text-red-400 light:text-red-700"
                            }>
                              Net: {fmtCurrency(stmtData.yearlyBreakdown.reduce((acc, y) => acc + y.totalIncome, 0) - stmtData.yearlyBreakdown.reduce((acc, y) => acc + y.totalExpense, 0), true)}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Category Spend Breakdown in Statement */}
                  {stmtData.categoryBreakdown && stmtData.categoryBreakdown.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-400 light:text-slate-600">
                        Category Received & Expense Breakdown
                      </h4>
                      <div className="table-print-wrapper overflow-x-auto rounded-xl border border-white/10 light:border-slate-200">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-white/[0.03] light:bg-slate-100 border-b border-white/10 light:border-slate-200 text-[9px] uppercase tracking-wider text-slate-400 light:text-slate-600 font-mono">
                              <th className="py-2 px-3">Category</th>
                              <th className="py-2 px-3 text-right">Received (₹)</th>
                              <th className="py-2 px-3 text-right">Expense (₹)</th>
                              <th className="py-2 px-3 text-right">Net (₹)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5 light:divide-slate-200 font-mono">
                            {stmtData.categoryBreakdown.map((cat) => (
                              <tr key={cat.category} className="hover:bg-white/[0.02] light:hover:bg-slate-50">
                                <td className="py-2 px-3 text-slate-200 light:text-slate-900 font-semibold">{cat.category}</td>
                                <td className="py-2 px-3 text-right text-emerald-400 light:text-emerald-700 font-bold">
                                  {(cat.received || 0) > 0 ? `+₹${(cat.received || 0).toLocaleString()}` : "₹0"}
                                </td>
                                <td className="py-2 px-3 text-right text-slate-100 light:text-slate-900 font-bold">₹{cat.total.toLocaleString()}</td>
                                <td className={`py-2 px-3 text-right font-bold ${(cat.net ?? (cat.received || 0) - cat.total) >= 0 ? "text-emerald-400 light:text-emerald-700" : "text-red-400 light:text-red-700"}`}>
                                  {fmtCurrency(cat.net ?? (cat.received || 0) - cat.total, true)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="bg-white/[0.03] light:bg-slate-100 border-t border-white/10 light:border-slate-200 font-mono font-black">
                              <td className="py-2 px-3 text-slate-200 light:text-slate-900">Total</td>
                              <td className="py-2 px-3 text-right text-emerald-400 light:text-emerald-700">+₹{stmtData.totalIncome.toLocaleString()}</td>
                              <td className="py-2 px-3 text-right text-slate-100 light:text-slate-900">₹{stmtData.totalExpense.toLocaleString()}</td>
                              <td className={`py-2 px-3 text-right ${stmtData.netBalance >= 0 ? "text-emerald-400 light:text-emerald-700" : "text-red-400 light:text-red-700"}`}>
                                {fmtCurrency(stmtData.netBalance, true)}
                              </td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Detailed Table */}
                  <div id="statement-detailed-transaction-logs" className="statement-detailed-section space-y-2 scroll-mt-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-400 light:text-slate-600">
                          Detailed Transaction Logs ({stmtData.transactions.length} Records)
                        </h4>
                        {statementMonth !== "all" && (
                          <span className="px-2 py-0.5 text-[8.5px] font-mono font-bold rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                            Month: {stmtData.allMonthsOptions?.find((o) => o.key === statementMonth)?.label || statementMonth}
                          </span>
                        )}
                        {statementType !== "All" && (
                          <span className="px-2 py-0.5 text-[8.5px] font-mono font-bold rounded-md bg-purple-500/20 text-purple-300 border border-purple-500/30">
                            Type: {statementType}
                          </span>
                        )}
                      </div>

                      {(statementMonth !== "all" || statementType !== "All") && (
                        <button
                          type="button"
                          onClick={() => {
                            setStatementMonth("all");
                            setStatementType("All");
                          }}
                          className="no-print inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 light:text-amber-800 border border-amber-500/30 text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer shadow-sm"
                          title="Reset all filters to show complete transaction records"
                        >
                          <RotateCcw size={10} />
                          <span>Clear Filters ({stmtData.transactions.length} Records)</span>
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
                        {stmtData.transactions.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-slate-500 italic">
                              No records found for the selected scope.
                            </td>
                          </tr>
                        ) : (
                          stmtData.transactions.map((t) => {
                            const d = new Date(t.date);
                            const dateDisplay = d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
                            return (
                              <tr key={t._id} className="hover:bg-white/[0.02] light:hover:bg-slate-50 transition-all font-mono">
                                <td className="py-2.5 px-3 text-slate-300 light:text-slate-700 whitespace-nowrap">{dateDisplay}</td>
                                <td className="py-2.5 px-3 text-slate-200 light:text-slate-900 font-sans font-medium">{t.description}</td>
                                <td className="py-2.5 px-3 text-purple-400 light:text-purple-700 font-semibold">{t.category}</td>
                                <td className="py-2.5 px-3">
                                  <span className={`text-[8px] uppercase tracking-wider px-1.5 py-0.5 rounded font-bold ${
                                    t.type === "Income"
                                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 print-income-tag"
                                      : "bg-red-500/10 text-red-400 border border-red-500/20 print-expense-tag"
                                  }`}>
                                    {t.type}
                                  </span>
                                </td>
                                <td className={`py-2.5 px-3 text-right font-bold whitespace-nowrap ${
                                  t.type === "Income" ? "text-emerald-400 light:text-emerald-600" : "text-slate-100 light:text-slate-900"
                                }`}>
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
                                Grand Total ({stmtData.transactions.length} Records)
                              </span>
                              <span className="text-[9px] text-slate-400 font-normal font-mono">
                                Income: <strong className="text-emerald-400 light:text-emerald-700">+{fmtCurrency(stmtData.totalIncome)}</strong> | Expenses: <strong className="text-red-400 light:text-red-700">-{fmtCurrency(stmtData.totalExpense)}</strong>
                              </span>
                            </div>
                          </td>
                          <td className={`py-3 px-3 text-right text-sm ${stmtData.netBalance >= 0 ? "text-emerald-400 light:text-emerald-700" : "text-red-400 light:text-red-700"}`}>
                            {fmtCurrency(stmtData.netBalance, true)}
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
                      onClick={() => handleExportExcel(statementScope, statementType, statementMonth)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-all"
                    >
                      <FileSpreadsheet size={13} />
                      <span>Download Excel</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExportCSV(statementScope, statementType, statementMonth)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 border border-blue-500/20 text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-all"
                    >
                      <FileText size={13} />
                      <span>Download CSV</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenShareModal()}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 text-teal-300 border border-teal-500/30 text-[10px] font-black uppercase tracking-wider cursor-pointer shadow-sm transition-all"
                      title="Generate a password-protected web link"
                    >
                      <Share2 size={13} />
                      <span>Share Protected Link</span>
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
        })()}

        {/* ── 🏷️ CATEGORY BUDGETS CONFIGURATION MODAL (Red Alert Management) ── */}
        {showBudgetModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
            <div className="glass-card bg-white dark:bg-[#0a0a14] border border-slate-200 dark:border-indigo-500/30 rounded-3xl max-w-xl w-full max-h-[88vh] shadow-2xl shadow-indigo-950/20 dark:shadow-indigo-950/60 flex flex-col overflow-hidden">
              {/* Fixed Header */}
              <div className="flex items-center justify-between p-6 pb-4 border-b border-slate-200 dark:border-white/10 flex-shrink-0">
                <div className="flex items-center gap-2.5">
                  <span className="p-2 rounded-xl bg-indigo-100 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/20 text-indigo-600 dark:text-indigo-400">
                    <SlidersHorizontal size={18} />
                  </span>
                  <div>
                    <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <span>Monthly Category Budgets</span>
                      <span className="text-[9px] font-mono font-bold text-red-700 dark:text-red-400 bg-red-100 dark:bg-red-950/80 border border-red-300 dark:border-red-500/40 px-2 py-0.5 rounded-full uppercase">
                        Red Alert Limit
                      </span>
                    </h3>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-wider mt-0.5">
                      Set max monthly spend. Exceeding triggers Crimson Red alerts across UI.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBudgetModal(false)}
                  className="p-1.5 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-all cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Scrollable Form Body */}
              <form onSubmit={handleSaveBudgets} className="flex flex-col flex-grow overflow-hidden">
                <div className="p-6 overflow-y-auto flex-grow max-h-[60vh] space-y-4 budget-modal-scrollbar">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {expenseCategories.map((cat) => {
                      const currentSpend = categoryTotals.find(c => c.category === cat)?.total || 0;
                      const val = budgetForm[cat] ?? (categoryBudgets[cat] ? String(categoryBudgets[cat]) : "");
                      const numVal = parseFloat(val) || 0;
                      const isOver = numVal > 0 && currentSpend > numVal;
                      const budgetPct = numVal > 0 ? ((currentSpend / numVal) * 100).toFixed(0) : "0";

                      return (
                        <div
                          key={cat}
                          className={`p-3 rounded-2xl border transition-all ${
                            isOver
                              ? "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-500/40"
                              : "bg-slate-50 dark:bg-white/[0.02] border-slate-200 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/15"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                              {cat}
                            </span>
                            <span className="text-[9px] font-mono text-slate-500 dark:text-slate-400">
                              Spend: <strong className={isOver ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400"}>₹{currentSpend.toLocaleString()}</strong>
                            </span>
                          </div>

                          <div className="relative flex items-center">
                            <span className="absolute left-3 text-xs font-mono font-bold text-slate-400">₹</span>
                            <input
                              type="number"
                              min="0"
                              step="100"
                              placeholder="e.g. 15000"
                              value={val}
                              onChange={(e) => setBudgetForm(prev => ({ ...prev, [cat]: e.target.value }))}
                              className="w-full bg-white dark:bg-black/40 border border-slate-200 dark:border-white/10 focus:border-indigo-500 rounded-xl py-2 pl-7 pr-3 text-base sm:text-xs font-mono font-bold text-slate-900 dark:text-slate-100 outline-none transition-all placeholder:text-slate-400"
                            />
                          </div>

                          {numVal > 0 && (
                            <div className="mt-1.5 flex items-center justify-between text-[8px] font-mono">
                              <span className="text-slate-500">Limit: ₹{numVal.toLocaleString()}</span>
                              {isOver ? (
                                <span className="text-red-600 dark:text-red-400 font-bold">⚠️ {budgetPct}% (+₹{(currentSpend - numVal).toLocaleString()} OVER)</span>
                              ) : (
                                <span className="text-emerald-600 dark:text-emerald-400">{budgetPct}% (₹{(numVal - currentSpend).toLocaleString()} left)</span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Fixed Footer */}
                <div className="flex flex-col sm:flex-row items-center justify-between p-4 px-6 border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950/60 flex-shrink-0 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const defaultBudgets: { [key: string]: string } = isRajat
                        ? { "Home": "25000", "Ajit": "15000", "Delhi Room": "12000", "Swarna": "8000", "SIP": "5000", "Health Insurance": "505", "Term Insurance": "1500", "Travel": "5000", "Others": "8000" }
                        : { "Others": "10000" };
                      setBudgetForm(defaultBudgets);
                    }}
                    className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 underline cursor-pointer"
                  >
                    Reset Recommended Defaults
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowBudgetModal(false)}
                      className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-white/5 hover:bg-slate-300 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
                    >
                      Save Budgets
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── 🏛️ PROVIDENT FUND (PF) & WEALTH SETTINGS MODAL ── */}
        {showPfModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fadeIn overflow-y-auto">
            <div className="glass-card bg-white dark:bg-[#0a0a14] border border-teal-200 dark:border-teal-500/30 rounded-3xl max-w-2xl w-full max-h-[90dvh] sm:max-h-[88vh] shadow-2xl shadow-teal-950/20 dark:shadow-teal-950/60 flex flex-col overflow-hidden">
              {/* Fixed Header */}
              <div className="flex items-center justify-between p-4 sm:p-6 pb-3 sm:pb-4 border-b border-slate-200 dark:border-white/10 flex-shrink-0">
                <div className="flex items-center gap-2.5">
                  <span className="p-2 rounded-xl bg-teal-100 dark:bg-teal-500/10 border border-teal-200 dark:border-teal-500/20 text-teal-700 dark:text-teal-400">
                    <Landmark size={18} />
                  </span>
                  <div>
                    <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <span>Wealth & Salary Deductions Hub</span>
                      <span className="text-[9px] font-mono font-bold text-teal-800 dark:text-teal-300 bg-teal-100 dark:bg-teal-950/80 border border-teal-300 dark:border-teal-500/40 px-2 py-0.5 rounded-full uppercase">
                        Dynamic / Optional
                      </span>
                    </h3>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-wider mt-0.5">
                      Set dated rates for PF, health, and term insurance
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPfModal(false)}
                  className="p-1.5 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-all cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Scrollable Form Body */}
              <form onSubmit={handleSavePfSettings} className="flex flex-col flex-grow overflow-hidden">
                <div className="p-4 sm:p-6 overflow-y-auto flex-grow max-h-[62vh] space-y-4 custom-modal-scrollbar overscroll-contain">
                  {/* Opt-in Active Toggle */}
                  <div className="p-3.5 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-500/30 flex items-center justify-between">
                    <div>
                      <h5 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        <span>Enable PF & Corporate Deductions</span>
                      </h5>
                      <p className="text-[9px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {pfForm.enabled ? "Active — tracking locked EPF retirement & corporate benefits" : "Disabled — will not calculate PF for your account"}
                      </p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pfForm.enabled}
                        onChange={(e) => setPfForm(prev => ({ ...prev, enabled: e.target.checked }))}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-300 dark:bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-teal-600"></div>
                    </label>
                  </div>

                  {pfForm.enabled ? (
                    <div className="space-y-3.5 animate-fadeIn">
                      <PfPeriodEditor
                        rows={pfForm.pfPeriods}
                        onChange={(pfPeriods) => setPfForm((prev) => ({ ...prev, pfPeriods }))}
                      />
                      <AmountPeriodEditor
                        title="Health insurance"
                        badge="Salary deduction"
                        hint="Add a row when the office deduction changes. The previous row closes the month before. Change From and To if the new rate started in a different month."
                        rows={pfForm.healthPeriods}
                        onChange={(healthPeriods) => setPfForm((prev) => ({ ...prev, healthPeriods }))}
                      />
                      <AmountPeriodEditor
                        title="Term insurance"
                        badge="Premium"
                        hint="Set the first year, for example ₹952, then add a row for the next year at ₹1,050. The first row closes the month before the new one. Edit the dates if your policy year starts somewhere else."
                        rows={pfForm.termPeriods}
                        onChange={(termPeriods) => setPfForm((prev) => ({ ...prev, termPeriods }))}
                      />

                      {/* Initial Corpus */}
                      <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 space-y-1.5">
                        <label className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-300 flex items-center justify-between">
                          <span>Prior Existing PF Corpus (Opening Balance)</span>
                          <span className="text-[9px] font-mono text-slate-500 dark:text-slate-400 font-bold">Optional</span>
                        </label>
                        <div className="relative flex items-center">
                          <span className="absolute left-3 text-sm sm:text-xs font-mono font-bold text-slate-400">₹</span>
                          <input
                            type="number"
                            min="0"
                            inputMode="numeric"
                            placeholder="0"
                            value={pfForm.initialCorpus}
                            onChange={(e) => setPfForm(prev => ({ ...prev, initialCorpus: Number(e.target.value) || 0 }))}
                            className="w-full bg-white dark:bg-black/40 border border-slate-200 dark:border-white/10 focus:border-teal-500 rounded-xl py-2.5 sm:py-2 pl-7 pr-3 text-base sm:text-xs font-mono font-bold text-slate-900 dark:text-slate-100 outline-none transition-all"
                          />
                        </div>
                      </div>

                      {/* Live Calculation Preview Card */}
                      {(() => {
                        const now = new Date();
                        const pfNow = accumulatePf(pfForm.pfPeriods, now.getFullYear(), now.getMonth());
                        const healthNow = accumulateAmounts(pfForm.healthPeriods, now.getFullYear(), now.getMonth());
                        const termNow = accumulateAmounts(pfForm.termPeriods, now.getFullYear(), now.getMonth());
                        const initial = Number(pfForm.initialCorpus) || 0;
                        const totalCorpus = initial + pfNow.total;

                        return (
                          <div className="p-3.5 rounded-2xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-500/20 font-mono space-y-1.5">
                            <div className="flex items-center justify-between text-[10px]">
                              <span className="text-slate-600 dark:text-slate-400">PF this month (You + company):</span>
                              <strong className="text-teal-700 dark:text-teal-400">₹{pfNow.current.toLocaleString()}</strong>
                            </div>
                            <div className="flex items-center justify-between text-[10px]">
                              <span className="text-slate-600 dark:text-slate-400">Health this month:</span>
                              <strong className="text-cyan-700 dark:text-cyan-400">₹{healthNow.current.toLocaleString()}</strong>
                            </div>
                            <div className="flex items-center justify-between text-[10px]">
                              <span className="text-slate-600 dark:text-slate-400">Term premium this month:</span>
                              <strong className="text-amber-700 dark:text-amber-400">₹{termNow.current.toLocaleString()}</strong>
                            </div>
                            <div className="flex items-center justify-between text-xs pt-1 border-t border-teal-200 dark:border-teal-500/20">
                              <span className="text-slate-800 dark:text-slate-300 font-sans font-bold uppercase text-[10px]">PF corpus through this month:</span>
                              <strong className="text-emerald-700 dark:text-emerald-400 font-black">₹{totalCorpus.toLocaleString()}</strong>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 text-center text-xs text-slate-500 font-mono">
                      PF Tracking is currently turned off for this account. Your liquid savings and monthly budget ledger will not calculate any PF deductions.
                    </div>
                  )}
                </div>

                {/* Fixed Footer */}
                <div className="flex items-center justify-end p-4 px-6 border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950/60 flex-shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() => setShowPfModal(false)}
                    className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-white/5 hover:bg-slate-300 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-teal-600/30 transition-all cursor-pointer"
                  >
                    Save Settings
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        {/* ── 🔒 PASSWORD-PROTECTED SHARE REPORT MODAL ── */}
        {showShareModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
            <div className="glass-card bg-[#0d0d1a] border border-teal-500/30 rounded-3xl max-w-md w-full shadow-2xl p-6 space-y-5 text-slate-100">
              {/* Header */}
              <div className="flex items-start justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-400">
                    <Share2 size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black uppercase tracking-wider text-slate-100">
                      Share Protected Report
                    </h3>
                    <p className="text-[10px] text-slate-400">
                      Generate a secure web link accessible only with a password
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowShareModal(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-white/5 transition-all cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              {!shareResult ? (
                <form onSubmit={handleCreateShareLink} className="space-y-4">
                  <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/5 space-y-1">
                    <span className="text-[9px] font-mono uppercase tracking-wider text-slate-400 block">
                      Report Scope
                    </span>
                    <p className="text-xs font-bold text-slate-200">
                      {statementScope === "all" ? "All-Time Statement" : "Current Filter Range"}
                      {statementMonth !== "all" && ` • Month ${statementMonth}`}
                      {statementType !== "All" && ` • ${statementType} Only`}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-300 flex items-center justify-between">
                      <span>Set Access Password</span>
                      <span className="text-[9px] text-teal-400 font-normal">Recipient must enter this</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={sharePassword}
                        onChange={(e) => setSharePassword(e.target.value)}
                        placeholder="e.g. 849201 or mySecretPass"
                        required
                        className="w-full bg-black/40 border border-white/10 focus:border-teal-500/60 rounded-xl py-2.5 px-3.5 text-sm font-mono text-slate-100 placeholder-slate-600 outline-none transition-all pr-24"
                      />
                      <button
                        type="button"
                        onClick={() => setSharePassword(Math.floor(100000 + Math.random() * 900000).toString())}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] font-mono font-bold px-2 py-1 rounded bg-teal-500/20 text-teal-300 hover:bg-teal-500/30 transition-all cursor-pointer"
                        title="Generate random 6-digit PIN"
                      >
                        Randomize
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-300">
                      Link Expiration
                    </label>
                    <select
                      value={shareExpiresIn}
                      onChange={(e) => setShareExpiresIn(e.target.value)}
                      className="w-full bg-black/40 border border-white/10 focus:border-teal-500/60 rounded-xl py-2 px-3 text-xs font-mono text-slate-200 outline-none cursor-pointer"
                    >
                      <option value="30">Expires in 30 Days (Recommended)</option>
                      <option value="7">Expires in 7 Days</option>
                      <option value="never">Never Expires (Permanent)</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={shareLoading || !sharePassword}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-500 hover:to-indigo-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-lg shadow-teal-600/25 flex items-center justify-center gap-2"
                  >
                    {shareLoading ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Generating Secure Link...</span>
                      </>
                    ) : (
                      <>
                        <Lock size={13} />
                        <span>Generate Protected Link</span>
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <div className="space-y-4 animate-fadeIn">
                  <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2.5 text-emerald-300 text-xs">
                    <CheckCircle2 size={18} className="flex-shrink-0 text-emerald-400" />
                    <span>Report link generated and locked with password!</span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                      Shareable Web Link
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={shareResult.url}
                        className="w-full bg-black/50 border border-white/10 rounded-xl py-2 px-3 text-xs font-mono text-teal-300 select-all outline-none truncate"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(shareResult.url);
                          setCopiedLink(true);
                          setTimeout(() => setCopiedLink(false), 2500);
                        }}
                        className="flex items-center gap-1 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold transition-all cursor-pointer flex-shrink-0"
                      >
                        {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                        <span>{copiedLink ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-black/40 border border-white/10 flex items-center justify-between">
                    <div>
                      <span className="text-[9px] font-mono uppercase tracking-wider text-slate-400 block">
                        Passcode / Password
                      </span>
                      <span className="text-base font-black font-mono tracking-widest text-white">
                        {shareResult.password}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const message = `Here is your Financial Statement Report:\n🔗 Link: ${shareResult.url}\n🔑 Password: ${shareResult.password}`;
                        navigator.clipboard.writeText(message);
                        setCopiedMessage(true);
                        setTimeout(() => setCopiedMessage(false), 2500);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer"
                    >
                      {copiedMessage ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                      <span>{copiedMessage ? "Copied!" : "Copy Full Message"}</span>
                    </button>
                  </div>

                  <div className="pt-2 flex items-center justify-between gap-2 border-t border-white/5">
                    <a
                      href={shareResult.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1.5 text-xs text-teal-400 hover:text-teal-300 font-bold transition-colors"
                    >
                      <span>Open Link in New Tab</span>
                      <ExternalLink size={12} />
                    </a>
                    <button
                      type="button"
                      onClick={() => setShowShareModal(false)}
                      className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-slate-300 cursor-pointer transition-all"
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <footer className="relative z-10 w-full border-t border-white/5 py-4 text-center">
        <p className="text-[10px] uppercase tracking-widest text-slate-600">Personal Labs. Transaction ledger Console</p>
      </footer>
    </div>
  );
}
