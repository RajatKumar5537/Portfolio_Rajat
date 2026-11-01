import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import dbConnect from "@/lib/mongodb";
import SharedReport from "@/lib/models/SharedReport";
import User from "@/lib/models/User";
import bcrypt from "bcryptjs";
import crypto from "crypto";

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { password, reportData, scope, statementType, statementMonth, expiresInDays, title } = body;

    if (!password || typeof password !== "string" || password.trim().length < 3) {
      return NextResponse.json(
        { error: "Password must be at least 3 characters long." },
        { status: 400 }
      );
    }

    if (!reportData || !reportData.transactions) {
      return NextResponse.json(
        { error: "Invalid report data provided." },
        { status: 400 }
      );
    }

    await dbConnect();

    const userEmail = session.user.email?.toLowerCase() || "";
    let userId = (session.user as any).id;
    if (!userId && userEmail) {
      const u = await User.findOne({ email: userEmail });
      if (u) userId = u._id;
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password.trim(), salt);

    const shareId = `rep_${crypto.randomBytes(8).toString("hex")}`;

    let expiresAt: Date | null = null;
    const days = parseInt(expiresInDays, 10);
    if (!isNaN(days) && days > 0) {
      expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    }

    const newReport = await SharedReport.create({
      shareId,
      userId,
      userEmail,
      targetName: reportData.targetName || session.user.name || "System User",
      title: title || `${reportData.targetName || "Personal"} - Financial Statement`,
      scope: scope || "current",
      statementType: statementType || "All",
      statementMonth: statementMonth || "all",
      passwordHash,
      snapshotData: reportData,
      expiresAt,
    });

    return NextResponse.json({
      success: true,
      shareId: newReport.shareId,
      expiresAt: newReport.expiresAt,
      sharePath: `/reports/shared/${newReport.shareId}`,
    });
  } catch (error: any) {
    console.error("POST /api/reports/share Error:", error);
    return NextResponse.json(
      { error: "Failed to generate share link" },
      { status: 500 }
    );
  }
}
