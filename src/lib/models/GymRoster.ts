import { Schema, model, models } from "mongoose";

const GymRosterSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    gymName: {
      type: String,
      required: [true, "Gym name is required"],
      trim: true,
    },
    members: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

GymRosterSchema.index({ userId: 1, gymName: 1 }, { unique: true });

if (models.GymRoster) {
  delete models.GymRoster;
}

const GymRoster = model("GymRoster", GymRosterSchema);

export default GymRoster;
