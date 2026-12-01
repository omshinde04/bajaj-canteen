import mongoose from "mongoose";

const CronExecutionLogSchema = new mongoose.Schema(
  {
    triggerType: {
      type: String,
      enum: ["SCHEDULED_CRON", "MANUAL_TRIGGER", "API_DISPATCH"],
      default: "SCHEDULED_CRON",
    },
    reportType: {
      type: String,
      enum: ["DAILY", "MONTHLY"],
      default: "DAILY",
    },
    channels: {
      type: [String],
      default: ["WHATSAPP", "EMAIL"],
    },
    targetDate: {
      type: String,
      required: true, // "YYYY-MM-DD" or "YYYY-MM"
    },
    dispatchedAt: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ["SUCCESS", "PARTIAL", "FAILED"],
      default: "SUCCESS",
    },
    totalRecipients: {
      type: Number,
      default: 0,
    },
    successfulCount: {
      type: Number,
      default: 0,
    },
    failedCount: {
      type: Number,
      default: 0,
    },
    durationMs: {
      type: Number,
      default: 0,
    },
    attachmentsDispatched: {
      type: [String], // e.g. ["PDF", "EXCEL"]
      default: [],
    },
    recipients: [
      {
        recipientId: String,
        name: String,
        channel: String,
        phone: String,
        email: String,
        status: String,
        messageId: String,
        notice: String,
        error: String,
      },
    ],
    details: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

CronExecutionLogSchema.index({ createdAt: -1 });

export default mongoose.models.CronExecutionLog || mongoose.model("CronExecutionLog", CronExecutionLogSchema);
