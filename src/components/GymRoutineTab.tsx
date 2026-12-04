"use client";

import React, { useState, useEffect } from "react";
import {
  Dumbbell,
  Plus,
  Trash2,
  Share2,
  Copy,
  Check,
  ExternalLink,
  Pencil,
  Sparkles,
  Eye,
  Lock,
  Globe,
  Loader2,
  Calendar,
  User,
  MessageCircle,
  X,
  Building2,
  Users,
  FileDown,
  QrCode,
} from "lucide-react";
import QrCodeModal from "@/components/QrCodeModal";

export interface RoutineExercise {
  name: string;
  sets: string;
  reps: string;
  notes: string;
}

export interface RoutineDay {
  weekLabel?: string;
  dayLabel: string;
  focusTitle: string;
  exercises: RoutineExercise[];
}

export interface GymRoutineItem {
  _id: string;
  shareId: string;
  trainerName: string;
  gymName?: string;
  memberName?: string;
  title: string;
  goal?: string;
  guideNotes?: string;
  days: RoutineDay[];
  isPublic: boolean;
  viewCount?: number;
  updatedAt?: string;
}

interface GymRosterGroup {
  _id: string;
  gymName: string;
  members: string[];
}

interface GymRoutineTabProps {
  routines: GymRoutineItem[];
  setRoutines: React.Dispatch<React.SetStateAction<GymRoutineItem[]>>;
  defaultTrainerName: string;
  presetExercises: string[];
}

const DAY_CHIPS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const GOAL_OPTIONS = [
  "General Fitness",
  "Muscle Gain",
  "Fat Loss",
  "Strength",
  "Beginner",
  "Athletic Conditioning",
];

const SAMPLE_UPPER_LOWER_DAYS: RoutineDay[] = [
  {
    dayLabel: "Mon",
    focusTitle: "Upper body",
    exercises: [
      { name: "Flat angle chest press", sets: "1 set", reps: "10-12", notes: "" },
      { name: "Inclined press", sets: "1 set", reps: "10-12", notes: "" },
      { name: "Shoulder press", sets: "2 sets", reps: "10-12", notes: "" },
      { name: "Pec fly", sets: "1 set", reps: "12-15", notes: "" },
      { name: "Rowing", sets: "2 sets", reps: "10-12", notes: "" },
      { name: "Wide grip lat pull", sets: "2 sets", reps: "10-12", notes: "" },
      { name: "Prone high row / Reverse pec fly", sets: "1 set", reps: "12-15", notes: "" },
      { name: "Preacher curl", sets: "2 sets", reps: "10-12", notes: "" },
      { name: "Triceps Extension", sets: "2 sets", reps: "10-12", notes: "" },
    ],
  },
  {
    dayLabel: "Tue",
    focusTitle: "Lower body",
    exercises: [
      { name: "Squat", sets: "2 sets", reps: "8-12", notes: "" },
      { name: "Leg press", sets: "1 set", reps: "10-12", notes: "" },
      { name: "Leg extension", sets: "2 sets", reps: "12-15", notes: "" },
      { name: "Calf raise", sets: "3 sets", reps: "15-20", notes: "" },
      { name: "Hip thrust", sets: "2 sets", reps: "10-12", notes: "" },
      { name: "Leg curl", sets: "3 sets", reps: "12-15", notes: "" },
    ],
  },
  {
    dayLabel: "Thu",
    focusTitle: "Upper body",
    exercises: [
      { name: "Flat angle chest press", sets: "2 sets", reps: "10-12", notes: "" },
      { name: "Inclined press", sets: "1 set", reps: "10-12", notes: "" },
      { name: "Shoulder press", sets: "1 set", reps: "10-12", notes: "" },
      { name: "Pec fly", sets: "1 set", reps: "12-15", notes: "" },
      { name: "Rowing", sets: "2 sets", reps: "10-12", notes: "" },
      { name: "Wide grip lat pull", sets: "2 sets", reps: "10-12", notes: "" },
      { name: "Prone high row", sets: "1 set", reps: "12-15", notes: "" },
      { name: "Preacher curl", sets: "2 sets", reps: "10-12", notes: "" },
      { name: "Triceps Extension", sets: "2 sets", reps: "10-12", notes: "" },
    ],
  },
  {
    dayLabel: "Fri",
    focusTitle: "Lower body",
    exercises: [
      { name: "Squat", sets: "2 sets", reps: "8-12", notes: "" },
      { name: "Leg press", sets: "2 sets", reps: "10-12", notes: "" },
      { name: "Leg extension", sets: "1 set", reps: "12-15", notes: "" },
      { name: "Calf raise", sets: "3 sets", reps: "15-20", notes: "" },
      { name: "Hip thrust", sets: "2 sets", reps: "10-12", notes: "" },
      { name: "Leg curl", sets: "3 sets", reps: "12-15", notes: "" },
    ],
  },
];

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function exportRoutineToPdf(routine: GymRoutineItem, overrideMemberName?: string) {
  const memberToPrint =
    overrideMemberName !== undefined ? overrideMemberName : routine.memberName || "";
  const weekGroups: Array<{ weekLabel: string; items: Array<{ day: RoutineDay; idx: number }> }> = [];
  routine.days.forEach((day, idx) => {
    const wl = (day.weekLabel || "Week 1").trim() || "Week 1";
    let group = weekGroups.find((g) => g.weekLabel === wl);
    if (!group) {
      group = { weekLabel: wl, items: [] };
      weekGroups.push(group);
    }
    group.items.push({ day, idx });
  });
  const hasMultipleWeeks = weekGroups.length > 1;

  const cardsHtml = weekGroups
    .map(
      (group) => `
      ${hasMultipleWeeks ? `<div class="week-heading">${escapeHtml(group.weekLabel)}</div>` : ""}
      <div class="grid">
      ${group.items
        .map(
          ({ day, idx }) => `
      <div class="day-card" id="pdf-day-${idx}">
        <div class="day-header">
          <span class="day-badge">${escapeHtml(day.dayLabel)}</span>
          <span class="day-title">${escapeHtml(day.focusTitle)}</span>
          <span class="day-count">${day.exercises.length} exercises</span>
        </div>
        <div class="ex-list">
          ${day.exercises
            .map(
              (ex, exIdx) => `
            <div class="ex-row">
              <div class="ex-left">
                <span class="ex-idx">${String(exIdx + 1).padStart(2, "0")}</span>
                <div>
                  <div class="ex-name">${escapeHtml(ex.name)}</div>
                  ${ex.notes ? `<div class="ex-notes">${escapeHtml(ex.notes)}</div>` : ""}
                </div>
              </div>
              ${
                ex.sets || ex.reps
                  ? `<span class="ex-pill">${escapeHtml(
                      [ex.sets, ex.reps ? `${ex.reps} reps` : ""].filter(Boolean).join(" × ")
                    )}</span>`
                  : ""
              }
            </div>
          `
            )
            .join("")}
        </div>
      </div>
    `
        )
        .join("")}
      </div>
    `
    )
    .join("");

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(routine.title)} - Gym Routine</title>
  <style>
    * { box-sizing: border-box; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; }
    body { margin: 24px; color: #0f172a; background: #fff; }
    .header { border: 1px solid #cbd5e1; border-radius: 14px; padding: 18px 20px; margin-bottom: 18px; }
    .badges { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
    .badge { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; padding: 4px 10px; border-radius: 6px; border: 1px solid #99f6e4; background: #f0fdfa; color: #0f766e; }
    .badge-gym { border-color: #fde68a; background: #fffbeb; color: #92400e; }
    .badge-goal { border-color: #c7d2fe; background: #eef2ff; color: #3730a3; }
    h1 { margin: 0 0 8px 0; font-size: 22px; font-weight: 900; }
    .meta { display: flex; gap: 18px; flex-wrap: wrap; font-size: 12px; color: #475569; }
    .meta strong { color: #0f172a; }
    .notes { margin-top: 10px; padding: 8px 12px; border-radius: 8px; background: #f0fdfa; border: 1px solid #99f6e4; font-size: 11px; color: #134e4a; }
    .jump-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 10px; padding-top: 10px; border-top: 1px solid #e2e8f0; }
    .jump-label { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b; }
    .jump-link { font-size: 11px; font-weight: 700; padding: 3px 9px; border-radius: 6px; background: #f0fdfa; border: 1px solid #99f6e4; color: #0f766e; text-decoration: none; }
    .week-heading { font-size: 13px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.08em; color: #0f766e; margin: 14px 0 8px 0; padding-bottom: 4px; border-bottom: 2px solid #99f6e4; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-bottom: 8px; }
    .day-card { border: 1px solid #cbd5e1; border-radius: 12px; overflow: hidden; break-inside: avoid; }
    .day-header { display: flex; align-items: center; gap: 8px; padding: 10px 14px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; }
    .day-badge { font-size: 11px; font-weight: 900; text-transform: uppercase; padding: 3px 8px; border-radius: 6px; background: #0d9488; color: #fff; }
    .day-title { font-size: 14px; font-weight: 800; flex: 1; }
    .day-count { font-size: 11px; color: #64748b; }
    .ex-list { padding: 10px; display: flex; flex-direction: column; gap: 6px; }
    .ex-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 10px; border: 1px solid #e2e8f0; border-radius: 8px; }
    .ex-left { display: flex; align-items: center; gap: 8px; }
    .ex-idx { font-size: 10px; font-weight: 800; width: 22px; height: 22px; display: inline-flex; align-items: center; justify-content: center; border-radius: 6px; background: #f1f5f9; color: #334155; }
    .ex-name { font-size: 12px; font-weight: 700; }
    .ex-notes { font-size: 10px; color: #64748b; }
    .ex-pill { font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 6px; background: #f0fdfa; border: 1px solid #99f6e4; color: #0f766e; white-space: nowrap; }
    @media print { body { margin: 12px; } }
  </style>
</head>
<body>
  <div class="header">
    <div class="badges">
      <span class="badge">Gym Routine &amp; Guide</span>
      ${routine.gymName ? `<span class="badge badge-gym">${escapeHtml(routine.gymName)}</span>` : ""}
      ${routine.goal ? `<span class="badge badge-goal">${escapeHtml(routine.goal)}</span>` : ""}
    </div>
    <h1>${escapeHtml(routine.title)}</h1>
    <div class="meta">
      <span>Trainer: <strong>${escapeHtml(routine.trainerName)}</strong></span>
      ${memberToPrint ? `<span>Member: <strong>${escapeHtml(memberToPrint)}</strong></span>` : ""}
      <span>Schedule: <strong>${routine.days.length} Days / Week</strong></span>
    </div>
    ${
      routine.guideNotes
        ? `<div class="notes"><strong>Trainer's Guide:</strong> ${escapeHtml(routine.guideNotes)}</div>`
        : ""
    }
  <div class="jump-bar">
      <span class="jump-label">Jump to Day:</span>
      ${routine.days
        .map(
          (d, idx) =>
            `<a class="jump-link" href="#pdf-day-${idx}">${
              hasMultipleWeeks ? `${escapeHtml(d.weekLabel || "Week 1")} • ` : ""
            }${escapeHtml(d.dayLabel)} (${escapeHtml(d.focusTitle)})</a>`
        )
        .join("")}
    </div>
  </div>
  <div>${cardsHtml}</div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;

  const win = window.open("", "_blank", "width=960,height=800");
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  }
}

export default function GymRoutineTab({
  routines,
  setRoutines,
  defaultTrainerName,
  presetExercises,
}: GymRoutineTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [gymName, setGymName] = useState("");
  const [isCustomGym, setIsCustomGym] = useState(false);
  const [memberName, setMemberName] = useState("");
  const [isCustomMember, setIsCustomMember] = useState(false);
  const [trainerName, setTrainerName] = useState(defaultTrainerName || "Gym Trainer");
  const [goal, setGoal] = useState("General Fitness");
  const [isCustomGoal, setIsCustomGoal] = useState(false);
  const [customGoalInput, setCustomGoalInput] = useState("");
  const [guideNotes, setGuideNotes] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [activeWeek, setActiveWeek] = useState("Week 1");
  const [days, setDays] = useState<RoutineDay[]>([
    {
      weekLabel: "Week 1",
      dayLabel: "Mon",
      focusTitle: "Upper body",
      exercises: [{ name: "", sets: "2 sets", reps: "10-12", notes: "" }],
    },
  ]);

  // Gym & Member Directory State
  const [gyms, setGyms] = useState<GymRosterGroup[]>([]);
  const [showRosterPanel, setShowRosterPanel] = useState(false);
  const [newGymInput, setNewGymInput] = useState("");
  const [newMembersInput, setNewMembersInput] = useState("");
  const [savingRoster, setSavingRoster] = useState(false);

  // Per-card quick member override for PDF export
  const [pdfMemberOverride, setPdfMemberOverride] = useState<Record<string, string>>({});

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [qrRoutine, setQrRoutine] = useState<GymRoutineItem | null>(null);
  const [customExerciseRows, setCustomExerciseRows] = useState<Record<string, boolean>>({});

  useEffect(() => {
    async function loadRoster() {
      try {
        const res = await fetch("/api/tracking/gym-roster");
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.gyms)) {
            setGyms(data.gyms);
          }
        }
      } catch (err) {
        console.error("Failed to load gym roster:", err);
      }
    }
    loadRoster();
  }, []);

  const selectedGymObj = gyms.find(
    (g) => g.gymName.toLowerCase() === gymName.trim().toLowerCase()
  );
  const availableMembersForGym = selectedGymObj?.members || [];

  const handleSaveRoster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGymInput.trim()) return;
    setSavingRoster(true);
    try {
      const res = await fetch("/api/tracking/gym-roster", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gymName: newGymInput.trim(),
          memberName: newMembersInput.trim(),
        }),
      });
      if (res.ok) {
        const savedGym: GymRosterGroup = await res.json();
        setGyms((prev) => {
          const exists = prev.some((g) => g._id === savedGym._id);
          if (exists) {
            return prev.map((g) => (g._id === savedGym._id ? savedGym : g));
          }
          return [...prev, savedGym].sort((a, b) => a.gymName.localeCompare(b.gymName));
        });
        if (!gymName) setGymName(savedGym.gymName);
        setNewMembersInput("");
        setSuccess(`Updated ${savedGym.gymName} member directory.`);
      }
    } catch (err) {
      console.error("Error saving gym roster:", err);
    } finally {
      setSavingRoster(false);
    }
  };

  const handleRemoveRosterMember = async (gymId: string, member: string) => {
    try {
      const res = await fetch(
        `/api/tracking/gym-roster?id=${gymId}&member=${encodeURIComponent(member)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        const updated: GymRosterGroup = await res.json();
        setGyms((prev) => prev.map((g) => (g._id === gymId ? updated : g)));
      }
    } catch (err) {
      console.error("Error removing member:", err);
    }
  };

  const handleDeleteGym = async (gymId: string) => {
    try {
      const res = await fetch(`/api/tracking/gym-roster?id=${gymId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setGyms((prev) => prev.filter((g) => g._id !== gymId));
      }
    } catch (err) {
      console.error("Error deleting gym:", err);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setGymName("");
    setIsCustomGym(false);
    setMemberName("");
    setIsCustomMember(false);
    setTrainerName(defaultTrainerName || "Gym Trainer");
    setGoal("General Fitness");
    setIsCustomGoal(false);
    setCustomGoalInput("");
    setGuideNotes("");
    setIsPublic(true);
    setActiveWeek("Week 1");
    setDays([
      {
        weekLabel: "Week 1",
        dayLabel: "Mon",
        focusTitle: "Upper body",
        exercises: [{ name: "", sets: "2 sets", reps: "10-12", notes: "" }],
      },
    ]);
    setError("");
  };

  const handleLoadSample = () => {
    if (!title.trim()) {
      setTitle("4-Day Upper / Lower Split");
    }
    setActiveWeek("Week 1");
    setDays(
      (JSON.parse(JSON.stringify(SAMPLE_UPPER_LOWER_DAYS)) as RoutineDay[]).map((d) => ({
        ...d,
        weekLabel: "Week 1",
      }))
    );
    setGuideNotes(
      "Warm up for 5-10 minutes before starting. Rest 60-90 seconds between sets and focus on controlled form."
    );
    setError("");
    setSuccess("Loaded sample Upper/Lower split! Customize it or add Week 2 / Week 3.");
  };

  const weekList = Array.from(
    new Set(days.map((d) => (d.weekLabel || "Week 1").trim() || "Week 1"))
  );

  const activeWeekDays = days
    .map((day, idx) => ({ day, idx }))
    .filter(({ day }) => ((day.weekLabel || "Week 1").trim() || "Week 1") === activeWeek);

  const handleAddWeek = () => {
    const nextNum = weekList.length + 1;
    let nextWeekLabel = `Week ${nextNum}`;
    let counter = nextNum;
    while (weekList.includes(nextWeekLabel)) {
      counter += 1;
      nextWeekLabel = `Week ${counter}`;
    }
    setDays([
      ...days,
      {
        weekLabel: nextWeekLabel,
        dayLabel: "Mon",
        focusTitle: "Upper body",
        exercises: [{ name: "", sets: "2 sets", reps: "10-12", notes: "" }],
      },
    ]);
    setActiveWeek(nextWeekLabel);
  };

  const handleDuplicateWeek = () => {
    const nextNum = weekList.length + 1;
    let nextWeekLabel = `Week ${nextNum}`;
    let counter = nextNum;
    while (weekList.includes(nextWeekLabel)) {
      counter += 1;
      nextWeekLabel = `Week ${counter}`;
    }
    const clonedDays: RoutineDay[] = activeWeekDays.map(({ day }) => ({
      ...(JSON.parse(JSON.stringify(day)) as RoutineDay),
      weekLabel: nextWeekLabel,
    }));
    setDays([...days, ...clonedDays]);
    setActiveWeek(nextWeekLabel);
    setSuccess(`Copied ${activeWeek} into ${nextWeekLabel}! Adjust sets/reps for progression.`);
  };

  const handleRemoveWeek = (weekToRemove: string) => {
    if (weekList.length <= 1) return;
    const remaining = days.filter(
      (d) => ((d.weekLabel || "Week 1").trim() || "Week 1") !== weekToRemove
    );
    setDays(remaining);
    const remainingWeeks = Array.from(
      new Set(remaining.map((d) => (d.weekLabel || "Week 1").trim() || "Week 1"))
    );
    if (activeWeek === weekToRemove && remainingWeeks.length > 0) {
      setActiveWeek(remainingWeeks[0]);
    }
  };

  const handleAddDay = () => {
    const usedLabels = new Set(activeWeekDays.map(({ day }) => day.dayLabel));
    const nextDay = DAY_CHIPS.find((d) => !usedLabels.has(d));
    if (!nextDay) {
      setError(`All 7 days (Mon-Sun) are already in ${activeWeek}. Click "+ Add Week" for the next week!`);
      return;
    }
    setError("");
    setDays([
      ...days,
      {
        weekLabel: activeWeek,
        dayLabel: nextDay,
        focusTitle: "Full body",
        exercises: [{ name: "", sets: "2 sets", reps: "10-12", notes: "" }],
      },
    ]);
  };

  const handleRemoveDay = (dayIdx: number) => {
    if (activeWeekDays.length <= 1) return;
    setDays(days.filter((_, idx) => idx !== dayIdx));
  };

  const handleUpdateDay = (dayIdx: number, field: "dayLabel" | "focusTitle", value: string) => {
    const next = [...days];
    next[dayIdx] = { ...next[dayIdx], [field]: value };
    setDays(next);
  };

  const handleAddExercise = (dayIdx: number) => {
    const next = [...days];
    next[dayIdx] = {
      ...next[dayIdx],
      exercises: [
        ...next[dayIdx].exercises,
        { name: "", sets: "2 sets", reps: "10-12", notes: "" },
      ],
    };
    setDays(next);
  };

  const handleRemoveExercise = (dayIdx: number, exIdx: number) => {
    const next = [...days];
    next[dayIdx] = {
      ...next[dayIdx],
      exercises: next[dayIdx].exercises.filter((_, idx) => idx !== exIdx),
    };
    setDays(next);
  };

  const handleUpdateExercise = (
    dayIdx: number,
    exIdx: number,
    field: keyof RoutineExercise,
    value: string
  ) => {
    const next = [...days];
    const exList = [...next[dayIdx].exercises];
    exList[exIdx] = { ...exList[exIdx], [field]: value };
    next[dayIdx] = { ...next[dayIdx], exercises: exList };
    setDays(next);
  };

  const handleSaveRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!title.trim()) {
      setError("Please enter a routine title (e.g., 4-Day Upper/Lower Split).");
      return;
    }

    const finalGoal = isCustomGoal ? customGoalInput.trim() || "General Fitness" : goal;

    const cleanedDays = days
      .map((d) => ({
        weekLabel: (d.weekLabel || "Week 1").trim() || "Week 1",
        dayLabel: d.dayLabel.trim(),
        focusTitle: d.focusTitle.trim(),
        exercises: d.exercises
          .map((ex) => ({
            name: ex.name.trim(),
            sets: ex.sets.trim(),
            reps: ex.reps.trim(),
            notes: ex.notes.trim(),
          }))
          .filter((ex) => ex.name.length > 0),
      }))
      .filter((d) => d.dayLabel.length > 0 || d.focusTitle.length > 0);

    if (cleanedDays.length === 0) {
      setError("Please add at least one day with exercises.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        gymName: gymName.trim(),
        memberName: memberName.trim(),
        trainerName: trainerName.trim() || defaultTrainerName || "Gym Trainer",
        goal: finalGoal,
        guideNotes: guideNotes.trim(),
        isPublic,
        days: cleanedDays,
      };

      const url = editingId
        ? `/api/tracking/gym-routines?id=${editingId}`
        : "/api/tracking/gym-routines";
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save gym routine.");
        return;
      }

      if (editingId) {
        setRoutines((prev) => prev.map((r) => (r._id === editingId ? data : r)));
        setSuccess("Gym routine updated! You can export PDF or share the link.");
      } else {
        setRoutines((prev) => [data, ...prev]);
        setSuccess("Gym routine saved! Export as PDF or share the link below.");
      }
      resetForm();
    } catch (err) {
      console.error("Save routine error:", err);
      setError("Network error while saving gym routine.");
    } finally {
      setSaving(false);
    }
  };

  const handleEditRoutine = (routine: GymRoutineItem) => {
    setEditingId(routine._id);
    setTitle(routine.title);
    setGymName(routine.gymName || "");
    setMemberName(routine.memberName || "");
    setTrainerName(routine.trainerName || defaultTrainerName || "Gym Trainer");
    const routineGoal = routine.goal || "General Fitness";
    if (GOAL_OPTIONS.includes(routineGoal)) {
      setGoal(routineGoal);
      setIsCustomGoal(false);
      setCustomGoalInput("");
    } else {
      setGoal("Custom");
      setIsCustomGoal(true);
      setCustomGoalInput(routineGoal);
    }
    setGuideNotes(routine.guideNotes || "");
    setIsPublic(routine.isPublic);
    const loadedDays =
      routine.days && routine.days.length > 0
        ? (JSON.parse(JSON.stringify(routine.days)) as RoutineDay[]).map((d) => ({
            ...d,
            weekLabel: d.weekLabel || "Week 1",
          }))
        : [{ weekLabel: "Week 1", dayLabel: "Mon", focusTitle: "Upper body", exercises: [] }];
    setDays(loadedDays);
    setActiveWeek(loadedDays[0]?.weekLabel || "Week 1");
    setError("");
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteRoutine = async (id: string) => {
    if (!confirm("Delete this gym routine? Any shared link for it will stop working.")) return;
    try {
      const res = await fetch(`/api/tracking/gym-routines?id=${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setRoutines((prev) => prev.filter((r) => r._id !== id));
        if (editingId === id) resetForm();
      }
    } catch (err) {
      console.error("Delete routine error:", err);
    }
  };

  const handleTogglePublic = async (routine: GymRoutineItem) => {
    setTogglingId(routine._id);
    try {
      const res = await fetch(`/api/tracking/gym-routines?id=${routine._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublic: !routine.isPublic }),
      });
      if (res.ok) {
        const updated = await res.json();
        setRoutines((prev) => prev.map((r) => (r._id === routine._id ? updated : r)));
      }
    } catch (err) {
      console.error("Toggle public error:", err);
    } finally {
      setTogglingId(null);
    }
  };

  const getShareUrl = (shareId: string) => {
    if (typeof window === "undefined") return `/gym-guide/${shareId}`;
    return `${window.location.origin}/gym-guide/${shareId}`;
  };

  const handleCopyShareLink = (routine: GymRoutineItem) => {
    const url = getShareUrl(routine.shareId);
    navigator.clipboard.writeText(url);
    setCopiedId(routine._id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleShareWhatsApp = (routine: GymRoutineItem) => {
    const url = getShareUrl(routine.shareId);
    const memberPart = routine.memberName ? ` for ${routine.memberName}` : "";
    const gymPart = routine.gymName ? ` (${routine.gymName})` : "";
    const text = `🏋️ *${routine.title}*${memberPart}${gymPart}\nTrainer: ${routine.trainerName}\n\nView your daily gym routine & exercise schedule here:\n${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-8">
      <datalist id="gym-routine-preset-exercises">
        {presetExercises.map((ex) => (
          <option key={ex} value={ex} />
        ))}
      </datalist>

      {/* Builder Card */}
      <div className="glass-card card-glow-teal p-6 rounded-2xl border border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-6 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-md bg-teal-500/15 light:bg-teal-50 text-teal-400 light:text-teal-700 border border-teal-500/30 light:border-teal-200">
                Trainer Studio
              </span>
              {editingId && (
                <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-md bg-indigo-500/15 light:bg-indigo-50 text-indigo-300 light:text-indigo-700 border border-indigo-500/30 light:border-indigo-200">
                  Editing Routine
                </span>
              )}
            </div>
            <h3 className="text-lg font-black uppercase tracking-wider text-slate-100 light:text-slate-900 mt-1.5">
              {editingId ? "Update Gym Routine & Guide" : "Create Shareable Gym Routine"}
            </h3>
            <p className="text-xs text-slate-400 light:text-slate-600 mt-0.5">
              Create core routines, assign them by Gym &amp; Member, and export zero-load PDFs or share links.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setShowRosterPanel(!showRosterPanel)}
              style={{ color: "#ffffff" }}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 light:bg-slate-900 light:hover:bg-slate-800 border border-white/15 light:border-slate-900 text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-sm"
            >
              <Building2 size={13} />
              <span>Manage Gyms &amp; Members ({gyms.length})</span>
            </button>

            <button
              type="button"
              onClick={handleLoadSample}
              className="px-3.5 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 light:bg-indigo-50 light:hover:bg-indigo-100 text-indigo-300 light:text-indigo-700 border border-indigo-500/30 light:border-indigo-200 text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer inline-flex items-center gap-1.5"
            >
              <Sparkles size={13} />
              <span>Load Sample 4-Day Split</span>
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 border border-white/10 text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer inline-flex items-center gap-1"
              >
                <X size={13} />
                <span>Cancel Edit</span>
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Gym & Member Directory Manager */}
        {showRosterPanel && (
          <div className="mb-6 p-4 rounded-2xl bg-slate-900/40 light:bg-slate-50 border border-white/15 light:border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-200 light:text-slate-800 flex items-center gap-2">
                <Users size={14} className="text-teal-400 light:text-teal-600" />
                <span>Gym &amp; Member Directory</span>
              </h4>
              <button
                type="button"
                onClick={() => setShowRosterPanel(false)}
                className="text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSaveRoster} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={newGymInput}
                onChange={(e) => setNewGymInput(e.target.value)}
                placeholder="Gym Name (e.g. Gold's Gym)"
                className="md:col-span-4 bg-white/[0.03] light:bg-white border border-white/10 light:border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-200 light:text-slate-900 outline-none focus:border-amber-500"
                required
              />
              <input
                type="text"
                value={newMembersInput}
                onChange={(e) => setNewMembersInput(e.target.value)}
                placeholder="Member names (comma-separated: Rahul, Amit, Priya)"
                className="md:col-span-6 bg-white/[0.03] light:bg-white border border-white/10 light:border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-200 light:text-slate-900 outline-none focus:border-amber-500"
              />
              <button
                type="submit"
                disabled={savingRoster}
                style={{ color: "#ffffff" }}
                className="md:col-span-2 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs font-bold uppercase tracking-wider cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                {savingRoster ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                <span>Add</span>
              </button>
            </form>

            {gyms.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                {gyms.map((g) => (
                  <div
                    key={g._id}
                    className="p-3 rounded-xl bg-white/[0.02] light:bg-white border border-white/10 light:border-slate-200 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-slate-200 light:text-slate-900 flex items-center gap-1.5">
                        <Building2 size={12} className="text-amber-400" />
                        {g.gymName} ({g.members.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteGym(g._id)}
                        className="text-slate-500 hover:text-rose-400 cursor-pointer"
                        title="Delete Gym"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {g.members.length === 0 ? (
                        <span className="text-[11px] text-slate-500">No members added yet</span>
                      ) : (
                        g.members.map((m) => (
                          <span
                            key={m}
                            className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-lg bg-white/[0.04] light:bg-slate-100 border border-white/10 light:border-slate-200 text-slate-300 light:text-slate-700"
                          >
                            <span>{m}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveRosterMember(g._id, m)}
                              className="text-slate-500 hover:text-rose-400 cursor-pointer"
                            >
                              <X size={10} />
                            </button>
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-950/40 border border-red-500/25 text-red-400 text-xs font-medium">
            ⚠️ {error}
          </div>
        )}
        {success && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/25 text-emerald-400 text-xs font-medium">
            ✅ {success}
          </div>
        )}

        <form onSubmit={handleSaveRoutine} className="space-y-6">
          {/* Metadata Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] uppercase font-bold tracking-widest text-teal-400">
                Routine Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. 4-Day Upper / Lower Split"
                className="w-full bg-white/[0.02] border border-white/10 focus:border-teal-500/50 rounded-xl py-2.5 px-3.5 text-xs text-slate-200 light:text-slate-900 outline-none transition-all"
                required
              />
            </div>

            {/* GYM Name Dropdown / Custom Input */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[10px] uppercase font-bold tracking-widest text-amber-400">
                  GYM Name (Optional)
                </label>
                {gyms.length > 0 && isCustomGym && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomGym(false);
                      setGymName("");
                    }}
                    className="text-[10px] font-bold text-amber-300 hover:underline cursor-pointer"
                  >
                    Use List
                  </button>
                )}
              </div>
              {gyms.length > 0 && !isCustomGym ? (
                <select
                  value={gymName}
                  onChange={(e) => {
                    if (e.target.value === "__custom__") {
                      setIsCustomGym(true);
                      setGymName("");
                      setMemberName("");
                    } else {
                      setGymName(e.target.value);
                      setMemberName("");
                      setIsCustomMember(false);
                    }
                  }}
                  className="w-full bg-[#0d0d1a] light:bg-white border border-white/10 focus:border-amber-500/50 rounded-xl py-2.5 px-3 text-xs text-slate-200 light:text-slate-900 outline-none transition-all"
                >
                  <option value="">-- Select Gym --</option>
                  {gyms.map((g) => (
                    <option key={g._id} value={g.gymName}>
                      {g.gymName} ({g.members.length} members)
                    </option>
                  ))}
                  <option value="__custom__">+ Custom Gym Name...</option>
                </select>
              ) : (
                <input
                  type="text"
                  value={gymName}
                  onChange={(e) => setGymName(e.target.value)}
                  placeholder="Enter custom gym name"
                  className="w-full bg-white/[0.02] border border-white/10 focus:border-amber-500/50 rounded-xl py-2.5 px-3.5 text-xs text-slate-200 light:text-slate-900 outline-none transition-all"
                />
              )}
            </div>

            {/* GYM Member Dropdown / Custom Input */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[10px] uppercase font-bold tracking-widest text-slate-400">
                  GYM Member Name
                </label>
                {availableMembersForGym.length > 0 && isCustomMember && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomMember(false);
                      setMemberName("");
                    }}
                    className="text-[10px] font-bold text-teal-300 hover:underline cursor-pointer"
                  >
                    Use List
                  </button>
                )}
              </div>
              {availableMembersForGym.length > 0 && !isCustomMember ? (
                <select
                  value={memberName}
                  onChange={(e) => {
                    if (e.target.value === "__custom__") {
                      setIsCustomMember(true);
                      setMemberName("");
                    } else {
                      setMemberName(e.target.value);
                    }
                  }}
                  className="w-full bg-[#0d0d1a] light:bg-white border border-white/10 focus:border-teal-500/50 rounded-xl py-2.5 px-3 text-xs text-slate-200 light:text-slate-900 outline-none transition-all"
                >
                  <option value="">All / General Member</option>
                  {availableMembersForGym.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                  <option value="__custom__">+ Custom Member Name...</option>
                </select>
              ) : (
                <input
                  type="text"
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  placeholder="Type custom member name"
                  className="w-full bg-white/[0.02] border border-white/10 focus:border-teal-500/50 rounded-xl py-2.5 px-3.5 text-xs text-slate-200 light:text-slate-900 outline-none transition-all"
                />
              )}
            </div>

            <div className="space-y-1">
              <label className="text-[10px] uppercase font-bold tracking-widest text-slate-400">
                Trainer Name
              </label>
              <input
                type="text"
                value={trainerName}
                onChange={(e) => setTrainerName(e.target.value)}
                placeholder="Your name"
                className="w-full bg-white/[0.02] border border-white/10 focus:border-teal-500/50 rounded-xl py-2.5 px-3.5 text-xs text-slate-200 light:text-slate-900 outline-none transition-all"
              />
            </div>

            {/* Goal / Level with Custom Option */}
            <div className="space-y-1">
              <label className="text-[10px] uppercase font-bold tracking-widest text-slate-400">
                Goal / Level
              </label>
              <select
                value={isCustomGoal ? "Custom" : goal}
                onChange={(e) => {
                  if (e.target.value === "Custom") {
                    setIsCustomGoal(true);
                  } else {
                    setIsCustomGoal(false);
                    setGoal(e.target.value);
                  }
                }}
                className="w-full bg-[#0d0d1a] light:bg-white border border-white/10 focus:border-teal-500/50 rounded-xl py-2.5 px-3 text-xs text-slate-200 light:text-slate-900 outline-none transition-all"
              >
                {GOAL_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
                <option value="Custom">+ Custom Goal / Level...</option>
              </select>
              {isCustomGoal && (
                <input
                  type="text"
                  value={customGoalInput}
                  onChange={(e) => setCustomGoalInput(e.target.value)}
                  placeholder="Enter custom goal (e.g. Contest Prep)"
                  className="mt-1.5 w-full bg-white/[0.02] border border-indigo-500/40 rounded-xl py-2 px-3 text-xs text-slate-200 light:text-slate-900 outline-none"
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
            <div className="lg:col-span-2 space-y-1">
              <label className="text-[10px] uppercase font-bold tracking-widest text-slate-400">
                Trainer Guide &amp; Instructions (Optional)
              </label>
              <textarea
                rows={2}
                value={guideNotes}
                onChange={(e) => setGuideNotes(e.target.value)}
                placeholder="Warm-up tips, rest time between sets, hydration, or form cues for the member..."
                className="w-full bg-white/[0.02] border border-white/10 focus:border-teal-500/50 rounded-xl py-2 px-3.5 text-xs text-slate-200 light:text-slate-900 outline-none transition-all resize-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] uppercase font-bold tracking-widest text-slate-400">
                Link Visibility
              </label>
              <button
                type="button"
                onClick={() => setIsPublic(!isPublic)}
                className={`w-full py-2.5 px-3.5 rounded-xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                  isPublic
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                    : "bg-slate-500/10 border-white/10 text-slate-400"
                }`}
              >
                <span className="flex items-center gap-2">
                  {isPublic ? <Globe size={14} /> : <Lock size={14} />}
                  {isPublic ? "Public Share Link Active" : "Private (Link Disabled)"}
                </span>
                <span className="text-[10px] uppercase tracking-wider opacity-80">
                  {isPublic ? "ON" : "OFF"}
                </span>
              </button>
            </div>
          </div>

          {/* Multi-Week & Daily Schedule Builder */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-black uppercase tracking-widest text-slate-300 light:text-slate-800 flex items-center gap-2">
                <Calendar size={14} className="text-teal-400 light:text-teal-600" />
                <span>
                  Schedule ({weekList.length} {weekList.length === 1 ? "Week" : "Weeks"} •{" "}
                  {days.length} {days.length === 1 ? "Day" : "Days"})
                </span>
              </h4>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDuplicateWeek}
                  className="px-3 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 light:bg-indigo-50 light:hover:bg-indigo-100 text-indigo-300 light:text-indigo-700 border border-indigo-500/30 light:border-indigo-200 text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Copy size={12} />
                  <span>Copy {activeWeek} to Next</span>
                </button>
                <button
                  type="button"
                  onClick={handleAddWeek}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 light:bg-slate-900 light:hover:bg-slate-800 border border-white/15 light:border-slate-900 text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer inline-flex items-center gap-1.5"
                  style={{ color: "#ffffff" }}
                >
                  <Plus size={12} />
                  <span>Add Week</span>
                </button>
                <button
                  type="button"
                  onClick={handleAddDay}
                  className="px-3 py-1.5 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 light:bg-teal-50 light:hover:bg-teal-100 text-teal-300 light:text-teal-800 border border-teal-500/30 light:border-teal-300 text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Plus size={13} />
                  <span>Add Day ({activeWeek})</span>
                </button>
              </div>
            </div>

            {/* Week Tabs */}
            <div className="flex flex-wrap items-center gap-2 pb-1">
              {weekList.map((wk) => {
                const count = days.filter(
                  (d) => ((d.weekLabel || "Week 1").trim() || "Week 1") === wk
                ).length;
                const isSelected = activeWeek === wk;
                return (
                  <div key={wk} className="inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => setActiveWeek(wk)}
                      style={
                        isSelected
                          ? { backgroundColor: "#0d9488", color: "#ffffff", borderColor: "#0d9488" }
                          : undefined
                      }
                      className={`px-3.5 py-1.5 ${
                        weekList.length > 1 ? "rounded-l-xl" : "rounded-xl"
                      } text-xs font-bold border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                        isSelected
                          ? "shadow-sm"
                          : "bg-white/[0.03] light:bg-white text-slate-300 light:text-slate-700 border-white/10 light:border-slate-300 hover:text-white light:hover:text-slate-950"
                      }`}
                    >
                      <span>{wk}</span>
                      <span className="text-[10px] opacity-80">({count}d)</span>
                    </button>
                    {weekList.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveWeek(wk)}
                        className="px-2 py-1.5 rounded-r-xl border border-l-0 border-white/10 light:border-slate-300 bg-white/[0.02] light:bg-slate-100 text-slate-400 hover:text-rose-400 cursor-pointer"
                        title={`Delete ${wk}`}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeWeekDays.map(({ day, idx: dayIdx }) => (
                <div
                  key={dayIdx}
                  className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-3"
                >
                  {/* Day Header */}
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
                    <div className="flex items-center gap-2 flex-1">
                      <input
                        type="text"
                        value={day.dayLabel}
                        onChange={(e) => handleUpdateDay(dayIdx, "dayLabel", e.target.value)}
                        placeholder="Day (e.g. Mon)"
                        className="w-20 bg-teal-500/10 light:bg-teal-50 border border-teal-500/30 light:border-teal-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-teal-300 light:text-teal-800 outline-none text-center"
                      />
                      <input
                        type="text"
                        value={day.focusTitle}
                        onChange={(e) => handleUpdateDay(dayIdx, "focusTitle", e.target.value)}
                        placeholder="Focus (e.g. Upper body)"
                        className="flex-1 bg-white/[0.03] border border-white/10 focus:border-teal-500/40 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-200 light:text-slate-900 outline-none"
                      />
                    </div>
                    {activeWeekDays.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveDay(dayIdx)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-all cursor-pointer"
                        title="Remove day"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>

                  {/* Quick Day Chips */}
                  <div className="flex flex-wrap gap-1">
                    {DAY_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => handleUpdateDay(dayIdx, "dayLabel", chip)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                          day.dayLabel.toLowerCase() === chip.toLowerCase()
                            ? "bg-teal-500/25 text-teal-300 border border-teal-500/40"
                            : "bg-white/[0.02] text-slate-500 hover:text-slate-300 border border-white/5"
                        }`}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>

                  {/* Exercises List */}
                  <div className="space-y-2">
                    {day.exercises.map((ex, exIdx) => {
                      const rowKey = `${dayIdx}-${exIdx}`;
                      const isNonPreset =
                        Boolean(ex.name.trim()) && !presetExercises.includes(ex.name);
                      const isCustomMode = Boolean(customExerciseRows[rowKey]) || isNonPreset;

                      return (
                        <div
                          key={exIdx}
                          className="grid grid-cols-12 gap-1.5 items-center bg-black/20 light:bg-slate-50 p-2 rounded-xl border border-white/5"
                        >
                            {isCustomMode ? (
                              <div className="col-span-6 flex items-center gap-1">
                                <input
                                  type="text"
                                  value={ex.name}
                                  onChange={(e) =>
                                    handleUpdateExercise(dayIdx, exIdx, "name", e.target.value)
                                  }
                                  placeholder="Enter custom exercise..."
                                  className="w-full bg-transparent border border-teal-500/40 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 light:text-slate-900 outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCustomExerciseRows((prev) => ({
                                      ...prev,
                                      [rowKey]: false,
                                    }));
                                    handleUpdateExercise(dayIdx, exIdx, "name", "");
                                  }}
                                  className="px-1.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-[10px] font-bold text-slate-400 hover:text-teal-300 cursor-pointer flex-shrink-0"
                                  title="Back to exercise dropdown"
                                >
                                  List
                                </button>
                              </div>
                            ) : (
                              <select
                                value={ex.name}
                                onChange={(e) => {
                                  if (e.target.value === "__custom__") {
                                    setCustomExerciseRows((prev) => ({
                                      ...prev,
                                      [rowKey]: true,
                                    }));
                                    handleUpdateExercise(dayIdx, exIdx, "name", "");
                                  } else {
                                    handleUpdateExercise(dayIdx, exIdx, "name", e.target.value);
                                  }
                                }}
                                className="col-span-6 bg-[#0d0d1a] light:bg-white border border-white/10 focus:border-teal-500/40 rounded-lg px-2 py-1.5 text-xs text-slate-200 light:text-slate-900 outline-none"
                              >
                                <option value="">-- Select Exercise --</option>
                                <option value="__custom__">+ Add Custom Exercise...</option>
                                {presetExercises.map((preset) => (
                                  <option key={preset} value={preset}>
                                    {preset}
                                  </option>
                                ))}
                              </select>
                            )}
                            <input
                              type="text"
                              value={ex.sets}
                              onChange={(e) =>
                                handleUpdateExercise(dayIdx, exIdx, "sets", e.target.value)
                              }
                              placeholder="Sets"
                              className="col-span-3 bg-transparent border border-white/10 focus:border-teal-500/40 rounded-lg px-2 py-1.5 text-xs text-slate-200 light:text-slate-900 outline-none text-center"
                            />
                            <input
                              type="text"
                              value={ex.reps}
                              onChange={(e) =>
                                handleUpdateExercise(dayIdx, exIdx, "reps", e.target.value)
                              }
                              placeholder="Reps"
                              className="col-span-2 bg-transparent border border-white/10 focus:border-teal-500/40 rounded-lg px-2 py-1.5 text-xs text-slate-200 light:text-slate-900 outline-none text-center"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveExercise(dayIdx, exIdx)}
                              className="col-span-1 flex items-center justify-center p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                              title="Remove exercise"
                            >
                              <X size={13} />
                            </button>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddExercise(dayIdx)}
                    className="w-full py-1.5 rounded-xl border border-dashed border-white/15 hover:border-teal-500/40 text-[11px] font-bold text-slate-400 hover:text-teal-300 transition-all cursor-pointer flex items-center justify-center gap-1"
                  >
                    <Plus size={12} />
                    <span>Add Exercise</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              style={{ color: "#ffffff" }}
              className="px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-lg shadow-teal-500/20 inline-flex items-center gap-2"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Share2 size={14} />}
              <span>{editingId ? "Save Changes" : "Save & Generate Share Link"}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Saved Routines Library */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black uppercase tracking-widest text-slate-200 light:text-slate-800 flex items-center gap-2">
            <Dumbbell size={16} className="text-teal-400" />
            <span>Saved Gym Guides ({routines.length})</span>
          </h3>
        </div>

        {routines.length === 0 ? (
          <div className="glass-card p-10 rounded-2xl border border-white/5 text-center space-y-2">
            <p className="text-sm font-bold text-slate-300 light:text-slate-700">
              No gym routines created yet
            </p>
            <p className="text-xs text-slate-500">
              Use the studio above or click &ldquo;Load Sample 4-Day Split&rdquo; to create your first shareable routine.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {routines.map((routine) => {
              const matchedGym = gyms.find(
                (g) =>
                  routine.gymName &&
                  g.gymName.toLowerCase() === routine.gymName.toLowerCase()
              );
              const exportMemberList = matchedGym?.members || [];

              return (
                <div
                  key={routine._id}
                  className="glass-card p-5 rounded-2xl border border-white/10 hover:border-teal-500/30 transition-all flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-base font-black text-slate-100 light:text-slate-900">
                            {routine.title}
                          </h4>
                          {routine.gymName && (
                            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-md bg-white/[0.06] light:bg-slate-100 text-slate-200 light:text-slate-800 border border-white/15 light:border-slate-300 inline-flex items-center gap-1">
                              <Building2 size={10} className="text-teal-400 light:text-teal-600" />
                              {routine.gymName}
                            </span>
                          )}
                          {routine.goal && (
                            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-md bg-indigo-500/15 light:bg-indigo-50 text-indigo-300 light:text-indigo-700 border border-indigo-500/30 light:border-indigo-200">
                              {routine.goal}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-slate-400 light:text-slate-600 mt-1.5 flex-wrap">
                          <span className="inline-flex items-center gap-1">
                            <User size={11} className="text-teal-400 light:text-teal-600" />
                            Trainer: <strong className="text-slate-200 light:text-slate-800">{routine.trainerName}</strong>
                          </span>
                          {routine.memberName && (
                            <span className="inline-flex items-center gap-1 text-teal-300 light:text-teal-700 font-semibold">
                              • Member: {routine.memberName}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            • <Eye size={11} /> {routine.viewCount || 0} views
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleTogglePublic(routine)}
                        disabled={togglingId === routine._id}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border cursor-pointer flex items-center gap-1 flex-shrink-0 transition-all ${
                          routine.isPublic
                            ? "bg-emerald-500/15 light:bg-emerald-50 text-emerald-300 light:text-emerald-700 border-emerald-500/30 light:border-emerald-200"
                            : "bg-slate-500/15 light:bg-slate-100 text-slate-400 light:text-slate-600 border-white/10 light:border-slate-300"
                        }`}
                      >
                        {togglingId === routine._id ? (
                          <Loader2 size={10} className="animate-spin" />
                        ) : routine.isPublic ? (
                          <Globe size={10} />
                        ) : (
                          <Lock size={10} />
                        )}
                        <span>{routine.isPublic ? "Public" : "Private"}</span>
                      </button>
                    </div>

                    {/* Days Summary */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {routine.days.map((d, idx) => (
                        <span
                          key={idx}
                          className="text-[11px] px-2.5 py-1 rounded-lg bg-white/[0.03] border border-white/10 text-slate-300 light:text-slate-700"
                        >
                          <strong className="text-teal-400">{d.dayLabel}</strong>: {d.focusTitle} (
                          {d.exercises.length})
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Quick PDF Export for any Member (Zero Server Load) */}
                  <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-white/[0.02] border border-white/10">
                    {exportMemberList.length > 0 && (
                      <select
                        value={
                          pdfMemberOverride[routine._id] !== undefined
                            ? pdfMemberOverride[routine._id]
                            : routine.memberName || ""
                        }
                        onChange={(e) =>
                          setPdfMemberOverride((prev) => ({
                            ...prev,
                            [routine._id]: e.target.value,
                          }))
                        }
                        className="bg-[#0d0d1a] light:bg-white border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-200 light:text-slate-900 outline-none"
                      >
                        <option value="">General / All Members</option>
                        {exportMemberList.map((m) => (
                          <option key={m} value={m}>
                            For: {m}
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        exportRoutineToPdf(
                          routine,
                          pdfMemberOverride[routine._id] !== undefined
                            ? pdfMemberOverride[routine._id]
                            : routine.memberName
                        )
                      }
                      style={{ color: "#ffffff" }}
                      className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-[11px] font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-sm"
                    >
                      <FileDown size={12} />
                      <span>Download PDF (Zero Server Load)</span>
                    </button>
                  </div>

                  {/* Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10 light:border-slate-200">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setQrRoutine(routine)}
                        style={{ color: "#ffffff" }}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 light:bg-slate-900 light:hover:bg-slate-800 border border-white/15 light:border-slate-900 text-[11px] font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-sm"
                      >
                        <QrCode size={12} />
                        <span>Show QR</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyShareLink(routine)}
                        className="px-3 py-1.5 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 light:bg-teal-50 light:hover:bg-teal-100 text-teal-300 light:text-teal-800 border border-teal-500/30 light:border-teal-300 text-[11px] font-bold transition-all cursor-pointer inline-flex items-center gap-1.5"
                      >
                        {copiedId === routine._id ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copiedId === routine._id ? "Copied Link!" : "Copy Share Link"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleShareWhatsApp(routine)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 light:bg-emerald-50 light:hover:bg-emerald-100 text-emerald-300 light:text-emerald-800 border border-emerald-500/30 light:border-emerald-300 text-[11px] font-bold transition-all cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <MessageCircle size={12} />
                        <span>WhatsApp</span>
                      </button>

                      <a
                        href={`/gym-guide/${routine.shareId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] light:bg-slate-100 light:hover:bg-slate-200 text-slate-300 light:text-slate-800 border border-white/10 light:border-slate-300 text-[11px] font-bold transition-all inline-flex items-center gap-1.5"
                      >
                        <ExternalLink size={12} />
                        <span>Preview</span>
                      </a>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleEditRoutine(routine)}
                        className="p-2 rounded-xl bg-white/[0.03] hover:bg-indigo-500/20 text-slate-400 hover:text-indigo-300 border border-white/10 transition-all cursor-pointer"
                        title="Edit routine"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRoutine(routine._id)}
                        className="p-2 rounded-xl bg-white/[0.03] hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 border border-white/10 transition-all cursor-pointer"
                        title="Delete routine"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <QrCodeModal
        isOpen={Boolean(qrRoutine)}
        onClose={() => setQrRoutine(null)}
        url={qrRoutine ? getShareUrl(qrRoutine.shareId) : ""}
        title={qrRoutine?.title || ""}
        subtitle={
          qrRoutine
            ? [
                qrRoutine.gymName,
                qrRoutine.memberName ? `Member: ${qrRoutine.memberName}` : "",
                `Trainer: ${qrRoutine.trainerName}`,
              ]
                .filter(Boolean)
                .join(" • ")
            : ""
        }
      />
    </div>
  );
}
