import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import dbConnect from "@/lib/mongodb";
import User from "@/lib/models/User";
import GymRoster from "@/lib/models/GymRoster";
import { isAdminEmail } from "@/lib/admin";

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

export async function GET() {
  try {
    const auth = await getAuthorizedTrainer();
    if (auth.status !== 200 || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    if (!auth.hasPermission) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const gyms = await GymRoster.find({ userId: auth.user._id })
      .sort({ gymName: 1 })
      .lean();

    return NextResponse.json({ gyms });
  } catch (error) {
    console.error("GET /api/tracking/gym-roster Error:", error);
    return NextResponse.json({ error: "Failed to load gym roster" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const auth = await getAuthorizedTrainer();
    if (auth.status !== 200 || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    if (!auth.hasPermission) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const gymName = String(body.gymName || "").trim();
    if (!gymName) {
      return NextResponse.json({ error: "Gym name is required." }, { status: 400 });
    }

    // Support adding either a single memberName or a list/comma-separated members
    const rawMembers: string[] = Array.isArray(body.members)
      ? body.members.map((m: unknown) => String(m).trim()).filter(Boolean)
      : body.memberName
      ? String(body.memberName)
          .split(",")
          .map((m) => m.trim())
          .filter(Boolean)
      : [];

    const existing = await GymRoster.findOne({ userId: auth.user._id, gymName });
    if (existing) {
      const merged = Array.from(new Set([...(existing.members || []), ...rawMembers])).sort(
        (a, b) => a.localeCompare(b)
      );
      existing.members = merged;
      await existing.save();
      return NextResponse.json(existing);
    }

    const created = await GymRoster.create({
      userId: auth.user._id,
      gymName,
      members: Array.from(new Set(rawMembers)).sort((a, b) => a.localeCompare(b)),
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/tracking/gym-roster Error:", error);
    return NextResponse.json({ error: "Failed to save gym roster" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const auth = await getAuthorizedTrainer();
    if (auth.status !== 200 || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    if (!auth.hasPermission) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const member = searchParams.get("member");

    if (!id) {
      return NextResponse.json({ error: "Gym ID is required" }, { status: 400 });
    }

    if (member) {
      const updated = await GymRoster.findOneAndUpdate(
        { _id: id, userId: auth.user._id },
        { $pull: { members: member } },
        { new: true }
      );
      if (!updated) {
        return NextResponse.json({ error: "Gym not found" }, { status: 404 });
      }
      return NextResponse.json(updated);
    }

    const deleted = await GymRoster.findOneAndDelete({ _id: id, userId: auth.user._id });
    if (!deleted) {
      return NextResponse.json({ error: "Gym not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/tracking/gym-roster Error:", error);
    return NextResponse.json({ error: "Failed to delete gym/member" }, { status: 500 });
  }
}
