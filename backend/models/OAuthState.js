import mongoose from "mongoose";

const oauthStateSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    platform: {
      type: String,
      required: true,
      enum: ["twitter", "instagram", "facebook", "linkedin"],
    },
    stateHash: {
      type: String,
      required: true,
      unique: true,
    },
    codeVerifier: {
      type: String,
      required: true,
      select: false,
    },
    redirectPath: {
      type: String,
      default: "/settings/social-accounts",
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export default mongoose.model("OAuthState", oauthStateSchema);
