import mongoose, { Schema, model, models } from "mongoose";

const SharedReportSchema = new Schema(
  {
    shareId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    userEmail: {
      type: String,
      required: true,
    },
    targetName: {
      type: String,
      required: true,
    },
    title: {
      type: String,
      default: "Transaction Statement & Financial Report",
    },
    scope: {
      type: String,
      enum: ["current", "all"],
      default: "current",
    },
    statementType: {
      type: String,
      enum: ["All", "Income", "Expense"],
      default: "All",
    },
    statementMonth: {
      type: String,
      default: "all",
    },
    passwordHash: {
      type: String,
      required: true,
    },
    snapshotData: {
      type: Schema.Types.Mixed,
      required: true,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    viewCount: {
      type: Number,
      default: 0,
    },
    lastViewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

if (models.SharedReport) {
  delete models.SharedReport;
}

const SharedReport = model("SharedReport", SharedReportSchema);

export default SharedReport;
