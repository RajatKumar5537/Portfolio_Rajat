import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import SharedReport from "@/lib/models/SharedReport";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: shareId } = await params;
    if (!shareId) {
      return NextResponse.json({ error: "Share ID is required" }, { status: 400 });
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

    // Only return safe public metadata
    return NextResponse.json({
      success: true,
      shareId: report.shareId,
      title: report.title,
      targetName: report.targetName,
      periodLabel: report.snapshotData?.periodLabel || "Statement",
      generatedAt: report.createdAt,
      expiresAt: report.expiresAt,
      hasPassword: true,
    });
  } catch (error: any) {
    console.error("GET /api/reports/shared/[id] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch report info" },
      { status: 500 }
    );
  }
}
