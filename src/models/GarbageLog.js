import mongoose from "mongoose";

function roundKg(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100) / 100;
}

const GarbagePhotoSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    sizeKb: { type: Number, default: 0 },
    savedPercent: { type: Number, default: 0 },
    filename: { type: String, default: "" },
    caption: { type: String, default: "" },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const GarbageLogSchema = new mongoose.Schema(
  {
    date: {
      type: String, // YYYY-MM-DD (IST)
      required: true,
      index: true,
    },
    foodWasteKg: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    dryWasteKg: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    wetWasteKg: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    totalWasteKg: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    photos: {
      type: [GarbagePhotoSchema],
      default: [],
    },
    remarks: {
      type: String,
      default: "",
      trim: true,
    },
    loggedBy: {
      type: String,
      default: "Operator",
      trim: true,
    },
    loggedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

GarbageLogSchema.pre("save", function () {
  this.foodWasteKg = roundKg(this.foodWasteKg);
  this.dryWasteKg = roundKg(this.dryWasteKg);
  this.wetWasteKg = roundKg(this.wetWasteKg);
  this.totalWasteKg = roundKg(this.foodWasteKg + this.dryWasteKg + this.wetWasteKg);
});

GarbageLogSchema.index({ date: -1, createdAt: -1 });

export default mongoose.models.GarbageLog || mongoose.model("GarbageLog", GarbageLogSchema);
