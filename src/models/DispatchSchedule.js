import mongoose from "mongoose";

const DispatchScheduleSchema = new mongoose.Schema(
  {
    singletonKey: {
      type: String,
      default: "DEFAULT_SCHEDULE",
      unique: true,
    },
    isEnabled: {
      type: Boolean,
      default: true,
    },
    dispatchTime: {
      type: String,
      default: "18:00", // 24-hour format HH:mm in IST (e.g., 18:00 = 6:00 PM)
      trim: true,
    },
    timezone: {
      type: String,
      default: "Asia/Kolkata",
    },
    activeDays: {
      type: [String],
      default: ["MON", "TUE", "WED", "THU", "FRI", "SAT"], // Mon to Sat standard plant operations
    },
    shiftMilestone: {
      type: String,
      enum: ["TIME_BASED", "POST_SHIFT_A", "POST_SHIFT_B", "POST_SHIFT_C"],
      default: "TIME_BASED",
    },
    autoAttachPdf: {
      type: Boolean,
      default: true,
    },
    autoAttachExcel: {
      type: Boolean,
      default: true,
    },
    enableWhatsappCron: {
      type: Boolean,
      default: true,
    },
    enableEmailCron: {
      type: Boolean,
      default: true,
    },
    monthlyEnabled: {
      type: Boolean,
      default: true,
    },
    monthlyDayOfMonth: {
      type: Number,
      default: 1, // 1st of every month
      min: 1,
      max: 28,
    },
    monthlyDispatchTime: {
      type: String,
      default: "09:00", // 09:00 IST on 1st of month
      trim: true,
    },
    lastMonthlyRunMonth: {
      type: String,
      default: null, // "YYYY-MM"
    },
    lastMonthlyRunAt: {
      type: Date,
      default: null,
    },
    lastMonthlyRunStatus: {
      type: String,
      enum: ["SUCCESS", "PARTIAL", "FAILED", "SKIPPED", "RUNNING", "IDLE"],
      default: "IDLE",
    },
    nextMonthlyRunAt: {
      type: Date,
      default: null,
    },
    lastRunDate: {
      type: String,
      default: null, // "YYYY-MM-DD" of last successful run
    },
    lastRunAt: {
      type: Date,
      default: null,
    },
    lastRunStatus: {
      type: String,
      enum: ["SUCCESS", "PARTIAL", "FAILED", "SKIPPED", "RUNNING", "IDLE"],
      default: "IDLE",
    },
    manualDispatchLocks: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    lastRunSummary: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    nextRunAt: {
      type: Date,
      default: null,
    },
    updatedBy: {
      type: String,
      default: "Super Administrator",
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.models.DispatchSchedule || mongoose.model("DispatchSchedule", DispatchScheduleSchema);
