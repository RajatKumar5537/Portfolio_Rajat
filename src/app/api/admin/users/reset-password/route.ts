import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import dbConnect from "@/lib/mongodb";
import User from "@/lib/models/User";
import { isAdminEmail } from "@/lib/admin";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    const adminEmail = session?.user?.email;

    if (!adminEmail || !isAdminEmail(adminEmail)) {
      return NextResponse.json(
        { error: "Forbidden: Admin authorization required." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { targetUserId, targetEmail, newPassword, newSecurityPin } = body;

    // Note: Email is strictly immutable during password resets; only password (and optional PIN) may be updated.
    if (!newPassword || typeof newPassword !== "string" || newPassword.trim().length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    if (newSecurityPin && !/^\d{4,6}$/.test(String(newSecurityPin).trim())) {
      return NextResponse.json(
        { error: "Security PIN must be a 4-to-6 digit number." },
        { status: 400 }
      );
    }

    if (!targetUserId && !targetEmail) {
      return NextResponse.json(
        { error: "Target user ID or email is required." },
        { status: 400 }
      );
    }

    await dbConnect();

    const query =
      targetUserId && mongoose.Types.ObjectId.isValid(targetUserId)
        ? { _id: new mongoose.Types.ObjectId(targetUserId) }
        : { email: String(targetEmail).toLowerCase().trim() };

    const user = await User.findOne(query);

    if (!user) {
      return NextResponse.json(
        { error: "Target user account not found." },
        { status: 404 }
      );
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword.trim(), 12);
    user.password = hashedPassword;

    // Hash new Security PIN if provided
    if (newSecurityPin && String(newSecurityPin).trim()) {
      const hashedPin = await bcrypt.hash(String(newSecurityPin).trim(), 12);
      user.securityPin = hashedPin;
    }

    await user.save();

    return NextResponse.json({
      success: true,
      message: `Successfully reset credentials for ${user.name} (${user.email}).`,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        hasSecurityPin: Boolean(user.securityPin),
      },
    });
  } catch (error) {
    console.error("Admin Password Reset Error:", error);
    return NextResponse.json(
      { error: "Internal server error resetting password." },
      { status: 500 }
    );
  }
}
