import mongoose from "mongoose";

const OvertimeLogSchema = new mongoose.Schema(
  {
    date: {
      type: String, // YYYY-MM-DD
      required: true,
      index: true,
    },
    shift: {
      type: String,
      enum: ["SHIFT_1", "GENERAL", "SHIFT_2", "SHIFT_3"],
      default: "GENERAL",
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      required: true,
      index: true,
    },
    departmentName: {
      type: String,
      required: true,
      trim: true,
    },
    departmentCode: {
      type: String,
      default: "",
    },
    // BAL 3-Hour OT headcount (first)
    threeHourCount: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    // BAL 2-Hour OT headcount (second)
    twoHourCount: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    // BAL subtotal (3h + 2h)
    balTotalCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    // Contract Labour 3-Hour OT headcount (first)
    contractThreeHourCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    // Contract Labour 2-Hour OT headcount (second)
    contractTwoHourCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    // Contract Labour subtotal (3h + 2h)
    contractTotalCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    // Combined Grand Total (BAL + Contract Labour)
    totalCount: {
      type: Number,
      default: 0,
    },
    loggedBy: {
      type: String,
      default: "Supervisor",
    },
    loggedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    notes: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

OvertimeLogSchema.pre("save", function () {
  const bal3 = Math.max(0, Number(this.threeHourCount) || 0);
  const bal2 = Math.max(0, Number(this.twoHourCount) || 0);
  const con3 = Math.max(0, Number(this.contractThreeHourCount) || 0);
  const con2 = Math.max(0, Number(this.contractTwoHourCount) || 0);
  this.balTotalCount = bal3 + bal2;
  this.contractTotalCount = con3 + con2;
  this.totalCount = this.balTotalCount + this.contractTotalCount;
});

OvertimeLogSchema.index({ date: -1, shift: 1, department: 1 });
OvertimeLogSchema.index({ date: -1, departmentName: 1 });

export default mongoose.models.OvertimeLog || mongoose.model("OvertimeLog", OvertimeLogSchema);
