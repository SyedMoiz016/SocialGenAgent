import mongoose from "mongoose";

const contentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true, default: null },
    productName: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    category: { type: String, enum: ["Shoes"], default: "Shoes" },
    productImage: { type: String, default: "" },
    audience: { type: String, required: true, trim: true },
    audienceAgeMin: { type: Number, enum: [10, 20, 30], required: true },
    audienceAgeMax: { type: Number, enum: [20, 30, 50], required: true },
    gender: { type: String, enum: ["Male", "Female", "All"], default: "All" },
    interests: { type: [String], default: [] },
    colors: { type: [String], default: [] },
    sizes: { type: [String], default: [] },
    objective: { type: String, default: "Product awareness", trim: true },
    tone: { type: String, default: "Professional", trim: true },
    additionalInstructions: { type: String, default: "", trim: true },
    contentType: { type: String, default: "Social Media Post", trim: true },
    platform: { type: String, required: true, enum: ["Instagram", "Facebook", "LinkedIn", "Twitter"] },
    caption: { type: String, required: true, trim: true },
    hashtags: { type: [String], required: true, default: [] },
    callToAction: { type: String, required: true, trim: true },
    productDescription: { type: String, default: "", trim: true },
    campaignIdea: { type: String, default: "", trim: true },
    visualSuggestion: { type: String, default: "", trim: true },
    campaignHeadline: { type: String, default: "", trim: true },
    audienceMessage: { type: String, default: "", trim: true },
    marketingStrategy: { type: String, default: "", trim: true },
    suggestedPost: { type: String, default: "", trim: true },
    generatedBy: { type: String, default: "ContentGenerationAgent" },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

export default mongoose.model("Content", contentSchema);
