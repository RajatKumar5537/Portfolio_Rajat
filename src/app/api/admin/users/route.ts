import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import dbConnect from "@/lib/mongodb";
import User from "@/lib/models/User";
import { isAdminEmail } from "@/lib/admin";

export const dynamic = "force-dynamic";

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
      .select("name email role securityPin createdAt lastSeen statusMessage")
      .sort({ createdAt: -1 })
      .lean();

    const sanitized = users.map((u) => ({
      id: u._id.toString(),
      name: u.name,
      email: u.email,
      role: u.role || (isAdminEmail(u.email) ? "admin" : "user"),
      hasSecurityPin: Boolean(u.securityPin),
      createdAt: u.createdAt,
      lastSeen: u.lastSeen,
      statusMessage: u.statusMessage || "Active",
    }));

    return NextResponse.json({ users: sanitized });
  } catch (error: any) {
    console.error("Admin Fetch Users Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch users list" },
      { status: 500 }
    );
  }
}
