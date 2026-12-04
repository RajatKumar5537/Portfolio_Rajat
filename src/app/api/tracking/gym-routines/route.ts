import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import dbConnect from "@/lib/mongodb";
import User from "@/lib/models/User";
import GymRoutine from "@/lib/models/GymRoutine";
import { isAdminEmail } from "@/lib/admin";
import crypto from "crypto";

export const dynamic = "force-dynamic";

async function getAuthorizedTrainer() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return { status: 401 as const, error: "Unauthorized", user: null, hasPermission: false };
  }

  await dbConnect();
  const user = await User.findOne({ email: session.user.email.toLowerCase().trim() })
    .select("_id name email role canManageGymRoutines")
    .lean();

  if (!user) {
    return { status: 401 as const, error: "User not found", user: null, hasPermission: false };
  }

  const hasPermission =
    isAdminEmail(user.email) ||
    user.role === "admin" ||
    Boolean((user as { canManageGymRoutines?: boolean }).canManageGymRoutines);

  return { status: 200 as const, error: null, user, hasPermission };
}

interface RawExercise {
  name?: string;
  sets?: string;
  reps?: string;
  notes?: string;
}

interface RawDay {
  weekLabel?: string;
  dayLabel?: string;
  focusTitle?: string;
  exercises?: RawExercise[];
}

function sanitizeDays(days: unknown) {
  if (!Array.isArray(days)) return [];
  return (days as RawDay[])
    .map((d) => ({
      weekLabel: String(d?.weekLabel || "Week 1").trim() || "Week 1",
      dayLabel: String(d?.dayLabel || "").trim(),
      focusTitle: String(d?.focusTitle || "").trim(),
      exercises: Array.isArray(d?.exercises)
        ? d.exercises
            .map((ex) => ({
              name: String(ex?.name || "").trim(),
              sets: String(ex?.sets || "").trim(),
              reps: String(ex?.reps || "").trim(),
              notes: String(ex?.notes || "").trim(),
            }))
            .filter((ex) => ex.name.length > 0)
        : [],
    }))
    .filter((d) => d.dayLabel.length > 0 || d.focusTitle.length > 0);
}

export async function GET() {
  try {
    const auth = await getAuthorizedTrainer();
    if (auth.status !== 200 || !auth.user) {
      return NextResponse.json({ hasPermission: false, routines: [] }, { status: auth.status });
    }

    if (!auth.hasPermission) {
      return NextResponse.json({ hasPermission: false, routines: [] });
    }

    const routines = await GymRoutine.find({ userId: auth.user._id })
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean();

    return NextResponse.json({
      hasPermission: true,
      trainerName: auth.user.name,
      routines,
    });
  } catch (error) {
    console.error("GET /api/tracking/gym-routines Error:", error);
    return NextResponse.json({ error: "Failed to fetch gym routines" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const auth = await getAuthorizedTrainer();
    if (auth.status !== 200 || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    if (!auth.hasPermission) {
      return NextResponse.json(
        { error: "Forbidden: Gym Trainer permission required. Contact admin." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const title = String(body.title || "").trim();
    const trainerName = String(body.trainerName || auth.user.name || "Gym Trainer").trim();
    const gymName = String(body.gymName || "").trim();
    const memberName = String(body.memberName || "").trim();
    const goal = String(body.goal || "General Fitness").trim();
    const guideNotes = String(body.guideNotes || "").trim();
    const isPublic = body.isPublic !== undefined ? Boolean(body.isPublic) : true;
    const days = sanitizeDays(body.days);

    if (!title) {
      return NextResponse.json({ error: "Routine title is required." }, { status: 400 });
    }
    if (days.length === 0) {
      return NextResponse.json({ error: "Add at least one training day." }, { status: 400 });
    }

    const shareId = `gym_${crypto.randomBytes(6).toString("hex")}`;

    const created = await GymRoutine.create({
      shareId,
      userId: auth.user._id,
      trainerName,
      gymName,
      memberName,
      title,
      goal,
      guideNotes,
      days,
      isPublic,
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/tracking/gym-routines Error:", error);
    const message = error instanceof Error ? error.message : "Failed to create gym routine";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const auth = await getAuthorizedTrainer();
    if (auth.status !== 200 || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    if (!auth.hasPermission) {
      return NextResponse.json(
        { error: "Forbidden: Gym Trainer permission required." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Routine ID is required." }, { status: 400 });
    }

    const body = await req.json();
    const updateData: Record<string, unknown> = {};

    if (body.title !== undefined) {
      const title = String(body.title).trim();
      if (!title) {
        return NextResponse.json({ error: "Routine title cannot be empty." }, { status: 400 });
      }
      updateData.title = title;
    }
    if (body.trainerName !== undefined) updateData.trainerName = String(body.trainerName).trim();
    if (body.gymName !== undefined) updateData.gymName = String(body.gymName).trim();
    if (body.memberName !== undefined) updateData.memberName = String(body.memberName).trim();
    if (body.goal !== undefined) updateData.goal = String(body.goal).trim();
    if (body.guideNotes !== undefined) updateData.guideNotes = String(body.guideNotes).trim();
    if (body.isPublic !== undefined) updateData.isPublic = Boolean(body.isPublic);
    if (body.days !== undefined) {
      const days = sanitizeDays(body.days);
      if (days.length === 0) {
        return NextResponse.json({ error: "Add at least one training day." }, { status: 400 });
      }
      updateData.days = days;
    }

    const updated = await GymRoutine.findOneAndUpdate(
      { _id: id, userId: auth.user._id },
      { $set: updateData },
      { new: true }
    );

    if (!updated) {
      return NextResponse.json({ error: "Routine not found." }, { status: 404 });
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/tracking/gym-routines Error:", error);
    const message = error instanceof Error ? error.message : "Failed to update gym routine";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const auth = await getAuthorizedTrainer();
    if (auth.status !== 200 || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    if (!auth.hasPermission) {
      return NextResponse.json(
        { error: "Forbidden: Gym Trainer permission required." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Routine ID is required." }, { status: 400 });
    }

    const deleted = await GymRoutine.findOneAndDelete({ _id: id, userId: auth.user._id });
    if (!deleted) {
      return NextResponse.json({ error: "Routine not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/tracking/gym-routines Error:", error);
    const message = error instanceof Error ? error.message : "Failed to delete gym routine";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
