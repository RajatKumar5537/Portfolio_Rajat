import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import dbConnect from "@/lib/mongodb";
import User from "@/lib/models/User";
import { isAdminEmail } from "@/lib/admin";

export async function PATCH(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    const adminEmail = session?.user?.email;

    if (!adminEmail || !isAdminEmail(adminEmail)) {
      return NextResponse.json(
        { error: "Forbidden: Admin authorization required." },
        { status: 403 }
      );
    }

    const { userId, canManageGymRoutines } = await req.json();

    if (!userId || typeof canManageGymRoutines !== "boolean") {
      return NextResponse.json(
        { error: "Invalid request: userId and boolean canManageGymRoutines are required." },
        { status: 400 }
      );
    }

    await dbConnect();

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { $set: { canManageGymRoutines } },
      { new: true }
    ).select("name email role canManageGymRoutines");

    if (!updatedUser) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      userId: updatedUser._id.toString(),
      canManageGymRoutines: Boolean(updatedUser.canManageGymRoutines),
    });
  } catch (error) {
    console.error("PATCH /api/admin/users/gym-permission Error:", error);
    return NextResponse.json(
      { error: "Failed to update gym trainer permission." },
      { status: 500 }
    );
  }
}
