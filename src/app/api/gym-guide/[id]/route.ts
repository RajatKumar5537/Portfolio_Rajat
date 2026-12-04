import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import GymRoutine from "@/lib/models/GymRoutine";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: "Missing routine share ID" }, { status: 400 });
    }

    await dbConnect();

    const routine = (await GymRoutine.findOneAndUpdate(
      { shareId: id, isPublic: true },
      { $inc: { viewCount: 1 }, $set: { lastViewedAt: new Date() } },
      { new: true }
    ).lean()) as {
      shareId: string;
      title: string;
      trainerName: string;
      gymName?: string;
      memberName?: string;
      goal?: string;
      guideNotes?: string;
      days?: unknown[];
      viewCount?: number;
      updatedAt?: Date;
    } | null;

    if (!routine) {
      return NextResponse.json(
        { error: "This gym routine is unavailable, private, or does not exist." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      shareId: routine.shareId,
      title: routine.title,
      trainerName: routine.trainerName,
      gymName: routine.gymName || "",
      memberName: routine.memberName,
      goal: routine.goal,
      guideNotes: routine.guideNotes,
      days: routine.days || [],
      viewCount: routine.viewCount || 1,
      updatedAt: routine.updatedAt,
    });
  } catch (error) {
    console.error("GET /api/gym-guide/[id] Error:", error);
    return NextResponse.json(
      { error: "Failed to load shared gym routine" },
      { status: 500 }
    );
  }
}
