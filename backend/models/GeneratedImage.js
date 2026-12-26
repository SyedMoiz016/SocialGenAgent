import mongoose from "mongoose";

const allowedPlatforms = ["Instagram", "Facebook", "LinkedIn", "X", "Twitter"];

const generatedImageSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true,
      default: null,
    },
    productName: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    category: { type: String, enum: ["Shoes"], default: "Shoes" },
    gender: { type: String, default: "All", trim: true },
    colors: { type: [String], default: [] },
    sizes: { type: [String], default: [] },
    productImage: { type: String, default: "" },
    objective: {
      type: String,
      default: "Product Awareness",
      trim: true,
    },
    audience: {
      type: String,
      required: true,
      trim: true,
    },
    platform: {
      type: String,
      enum: allowedPlatforms,
      required: true,
    },
    prompt: {
      type: String,
      required: true,
      trim: true,
    },
    imageUrl: {
      type: String,
      required: true,
    },
    size: {
      type: String,
      default: "1024x1024",
    },
    quality: {
      type: String,
      default: "high",
    },
    outputFormat: {
      type: String,
      default: "png",
    },
    generatedBy: {
      type: String,
      default: "ImageGenerationAgent",
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model("GeneratedImage", generatedImageSchema);
