import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import SharedReport from "@/lib/models/SharedReport";
import bcrypt from "bcryptjs";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: shareId } = await params;
    if (!shareId) {
      return NextResponse.json({ error: "Share ID is required" }, { status: 400 });
    }

    const body = await req.json();
    const { password } = body;

    if (!password || typeof password !== "string") {
      return NextResponse.json(
        { error: "Password is required to view this report." },
        { status: 400 }
      );
    }

    await dbConnect();
    const report = await SharedReport.findOne({ shareId });

    if (!report) {
      return NextResponse.json(
        { error: "Report not found or the link is invalid." },
        { status: 404 }
      );
    }

    if (report.expiresAt && new Date(report.expiresAt) < new Date()) {
      return NextResponse.json(
        { error: "This report link has expired." },
        { status: 410 }
      );
    }

    const isMatch = await bcrypt.compare(password.trim(), report.passwordHash);
    if (!isMatch) {
      return NextResponse.json(
        { error: "Incorrect password. Please check with the owner." },
        { status: 401 }
      );
    }

    // Update view statistics
    report.viewCount = (report.viewCount || 0) + 1;
    report.lastViewedAt = new Date();
    await report.save();

    return NextResponse.json({
      success: true,
      reportData: report.snapshotData,
      title: report.title,
      targetName: report.targetName,
      generatedAt: report.createdAt,
      expiresAt: report.expiresAt,
    });
  } catch (error: any) {
    console.error("POST /api/reports/shared/[id]/verify Error:", error);
    return NextResponse.json(
      { error: "Failed to verify password" },
      { status: 500 }
    );
  }
}
