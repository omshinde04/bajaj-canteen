import mongoose from "mongoose";

const PushSubscriptionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    userId: {
      type: String,
      required: true,
      index: true,
    },
    employeeId: {
      type: String,
      default: "",
    },
    userName: {
      type: String,
      default: "",
    },
    roleCode: {
      type: String,
      required: true,
      index: true,
    },
    departmentId: {
      type: String,
      default: "",
    },
    endpoint: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    keys: {
      p256dh: {
        type: String,
        required: true,
      },
      auth: {
        type: String,
        required: true,
      },
    },
    platform: {
      type: String,
      enum: ["ios", "android", "desktop", "unknown"],
      default: "unknown",
    },
    userAgent: {
      type: String,
      default: "",
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    lastSuccessAt: {
      type: Date,
      default: Date.now,
    },
    failureCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

PushSubscriptionSchema.index({ roleCode: 1, isActive: 1 });
PushSubscriptionSchema.index({ userId: 1, isActive: 1 });

export default mongoose.models.PushSubscription ||
  mongoose.model("PushSubscription", PushSubscriptionSchema);
