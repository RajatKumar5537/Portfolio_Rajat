import { Schema, model, models } from "mongoose";

const RoutineExerciseSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    sets: { type: String, trim: true, default: "2 sets" },
    reps: { type: String, trim: true, default: "" },
    notes: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const RoutineDaySchema = new Schema(
  {
    weekLabel: { type: String, trim: true, default: "Week 1" }, // e.g., "Week 1", "Week 2"
    dayLabel: { type: String, required: true, trim: true }, // e.g., "Mon", "Tue", "Thu", "Fri"
    focusTitle: { type: String, required: true, trim: true }, // e.g., "Upper body", "Lower body"
    exercises: { type: [RoutineExerciseSchema], default: [] },
  },
  { _id: false }
);

const GymRoutineSchema = new Schema(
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
    trainerName: {
      type: String,
      required: true,
      trim: true,
    },
    gymName: {
      type: String,
      trim: true,
      default: "",
    },
    memberName: {
      type: String,
      trim: true,
      default: "",
    },
    title: {
      type: String,
      required: [true, "Routine title is required"],
      trim: true,
    },
    goal: {
      type: String,
      trim: true,
      default: "General Fitness",
    },
    guideNotes: {
      type: String,
      trim: true,
      default: "",
    },
    days: {
      type: [RoutineDaySchema],
      default: [],
    },
    isPublic: {
      type: Boolean,
      default: true,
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

if (models.GymRoutine) {
  delete models.GymRoutine;
}

const GymRoutine = model("GymRoutine", GymRoutineSchema);

export default GymRoutine;
