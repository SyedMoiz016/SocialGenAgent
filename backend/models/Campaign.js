import mongoose from "mongoose";

const campaignSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    productName: { type: String, default: "", trim: true },
    productDescription: { type: String, default: "", trim: true },
    productCategory: { type: String, enum: ["Shoes"], default: "Shoes" },
    productImage: { type: String, default: "" },
    audienceAgeMin: { type: Number, min: 0, max: 120, default: null },
    audienceAgeMax: { type: Number, min: 0, max: 120, default: null },
    gender: { type: String, enum: ["Male", "Female", "All"], default: "All" },
    interests: { type: [String], default: [] },
    colors: { type: [String], default: [] },
    sizes: { type: [String], default: [] },
    objective: { type: String, default: "", trim: true },
    platforms: { type: [String], default: [] },
    caption: { type: String, default: "", trim: true },
    hashtags: { type: [String], default: [] },
    callToAction: { type: String, default: "", trim: true },
    generatedImageUrl: { type: String, default: "", trim: true },
    generatedImages: {
      type: [{ platform: String, imageUrl: String }],
      default: [],
    },
    contentId: { type: mongoose.Schema.Types.ObjectId, ref: "Content", default: null, index: true },
    contentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Content" }],
    productUrl: { type: String, default: "", trim: true },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: 1000,
    },
    audience: {
      type: String,
      default: "",
      trim: true,
      maxlength: 160,
    },
    status: {
      type: String,
      enum: ["Draft", "Active", "Scheduled", "Completed"],
      default: "Draft",
      index: true,
    },
    progress: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    metrics: {
      reach: { type: Number, min: 0, default: 0 },
      impressions: { type: Number, min: 0, default: 0 },
      engagements: { type: Number, min: 0, default: 0 },
    },
    startDate: Date,
    endDate: Date,
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export default mongoose.model("Campaign", campaignSchema);
