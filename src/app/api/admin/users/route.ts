import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import dbConnect from "@/lib/mongodb";
import User from "@/lib/models/User";
import Expense from "@/lib/models/Expense";
import StudyLog from "@/lib/models/StudyLog";
import FoodLog from "@/lib/models/FoodLog";
import WellnessLog from "@/lib/models/WellnessLog";
import ChatMessage from "@/lib/models/ChatMessage";
import { isAdminEmail } from "@/lib/admin";

export const dynamic = "force-dynamic";

async function getLatestEntryForUser(userId: any) {
  const userIdStr = userId.toString();

  try {
    const [expense, study, food, wellness, chat] = await Promise.all([
      Expense.findOne({ userId })
        .sort({ createdAt: -1, date: -1 })
        .select("date createdAt")
        .lean()
        .catch(() => null),
      StudyLog.findOne({ userId })
        .sort({ createdAt: -1, date: -1 })
        .select("date createdAt topic")
        .lean()
        .catch(() => null),
      FoodLog.findOne({ userId })
        .sort({ createdAt: -1, date: -1 })
        .select("date createdAt foodName")
        .lean()
        .catch(() => null),
      WellnessLog.findOne({ userId })
        .sort({ createdAt: -1, date: -1 })
        .select("date createdAt type exercise sleep")
        .lean()
        .catch(() => null),
      ChatMessage.findOne({ senderId: userIdStr })
        .sort({ createdAt: -1 })
        .select("createdAt")
        .lean()
        .catch(() => null),
    ]);

    const candidates: Array<{ date: Date; type: string; summary: string }> = [];

    if (expense) {
      const d = (expense as any).createdAt || (expense as any).date;
      if (d) candidates.push({ date: new Date(d), type: "Expense", summary: "Expense entry" });
    }

    if (study) {
      const d = (study as any).createdAt || (study as any).date;
      if (d) {
        const topic = (study as any).topic;
        candidates.push({
          date: new Date(d),
          type: "Learning",
          summary: topic ? `Study: ${topic}` : "Study session",
        });
      }
    }

    if (food) {
      const d = (food as any).createdAt || (food as any).date;
      if (d) {
        const foodName = (food as any).foodName;
        candidates.push({
          date: new Date(d),
          type: "Food",
          summary: foodName ? `Meal: ${foodName}` : "Food log",
        });
      }
    }

    if (wellness) {
      const d = (wellness as any).createdAt || (wellness as any).date;
      if (d) {
        const isEx = (wellness as any).type === "exercise";
        const label = isEx
          ? (wellness as any).exercise?.activityName || "Workout"
          : "Sleep record";
        candidates.push({
          date: new Date(d),
          type: "Wellness",
          summary: `Wellness: ${label}`,
        });
      }
    }

    if (chat && (chat as any).createdAt) {
      candidates.push({
        date: new Date((chat as any).createdAt),
        type: "Chat",
        summary: "Sent a message",
      });
    }

    if (candidates.length === 0) {
      return {
        lastEntryDate: null,
        lastEntryType: null,
        lastEntrySummary: null,
      };
    }

    candidates.sort((a, b) => b.date.getTime() - a.date.getTime());
    const top = candidates[0];

    return {
      lastEntryDate: top.date.toISOString(),
      lastEntryType: top.type,
      lastEntrySummary: top.summary,
    };
  } catch (err) {
    console.error("Error fetching latest entry for user:", userIdStr, err);
    return {
      lastEntryDate: null,
      lastEntryType: null,
      lastEntrySummary: null,
    };
  }
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const userEmail = session?.user?.email;

    if (!userEmail || !isAdminEmail(userEmail)) {
      return NextResponse.json(
        { error: "Forbidden: Admin authorization required." },
        { status: 403 }
      );
    }

    await dbConnect();

    const users = await User.find({})
      .select("name email role securityPin canManageGymRoutines createdAt lastSeen statusMessage")
      .sort({ createdAt: -1 })
      .lean();

    const sanitized = await Promise.all(
      users.map(async (u) => {
        const latest = await getLatestEntryForUser(u._id);
        const isUserAdmin = isAdminEmail(u.email) || u.role === "admin";

        return {
          id: u._id.toString(),
          name: u.name,
          email: u.email,
          role: u.role || (isAdminEmail(u.email) ? "admin" : "user"),
          canManageGymRoutines: isUserAdmin || Boolean((u as any).canManageGymRoutines),
          hasSecurityPin: Boolean(u.securityPin),
          createdAt: u.createdAt,
          lastSeen: u.lastSeen,
          statusMessage: u.statusMessage || "Active",
          lastEntryDate: latest.lastEntryDate,
          lastEntryType: latest.lastEntryType,
          lastEntrySummary: latest.lastEntrySummary,
          hasEntries: Boolean(latest.lastEntryDate),
        };
      })
    );

    return NextResponse.json({ users: sanitized });
  } catch (error: any) {
    console.error("Admin Fetch Users Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch users list" },
      { status: 500 }
    );
  }
}
