import mongoose from "mongoose";

const CounterLogSchema = new mongoose.Schema(
  {
    date: {
      type: String, // YYYY-MM-DD
      required: true,
      index: true,
    },
    shift: {
      type: String,
      enum: ["SHIFT_1", "GENERAL", "SHIFT_1_GEN", "SHIFT_2", "SHIFT_3", "VIP"],
      required: true,
      index: true,
    },
    mealType: {
      type: String,
      enum: ["BREAKFAST", "LUNCH", "SNACKS", "DINNER"],
      required: true,
      index: true,
    },
    // 2-Stage Lifecycle Status: PENDING (not open), OPEN (service active), CLOSED (service finished & reconciled)
    status: {
      type: String,
      enum: ["PENDING", "OPEN", "CLOSED"],
      default: "PENDING",
      index: true,
    },
    openedAt: {
      type: Date,
      default: null,
    },
    closedAt: {
      type: Date,
      default: null,
    },
    // Backward-compatibility readiness flag
    isReady: {
      type: Boolean,
      default: false,
    },
    // Opening & Closing Live Photo Proof
    openingPhoto: {
      type: String,
      default: "",
    },
    closingPhoto: {
      type: String,
      default: "",
    },
    photos: [
      {
        url: { type: String, required: true },
        subShift: { type: String, default: "STANDARD" },
        caption: { type: String, default: "" },
        capturedAt: { type: Date, default: Date.now },
      },
    ],
    // Plate counts: Total Prepared, Remaining Leftover, and Consumed
    totalPlates: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    remainingPlates: {
      type: Number,
      min: 0,
      default: 0,
    },
    consumedPlates: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    balancePlates: {
      type: Number,
      default: 0,
    },
    subShiftBreakdown: {
      shift1Count: { type: Number, default: 0 },
      generalCount: { type: Number, default: 0 },
    },
    loggedBy: {
      type: String,
      default: "Operator 1",
    },
    notes: {
      type: String,
      default: "",
    },
    openingNotes: {
      type: String,
      default: "",
    },
    closingNotes: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

CounterLogSchema.pre("save", function () {
  if (this.status === "CLOSED") {
    this.consumedPlates = Math.max(0, this.totalPlates - this.remainingPlates);
    this.balancePlates = this.remainingPlates;
    this.isReady = true;
  } else if (this.status === "OPEN") {
    this.isReady = true;
    this.balancePlates = Math.max(0, this.totalPlates - this.consumedPlates);
  }
});

CounterLogSchema.index({ date: -1, shift: 1, mealType: 1 });

if (mongoose.models && mongoose.models.CounterLog) {
  delete mongoose.models.CounterLog;
}

export default mongoose.model("CounterLog", CounterLogSchema);
