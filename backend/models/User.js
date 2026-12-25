import mongoose from "mongoose";
import { hashPassword, isArgon2Hash, verifyPassword } from "../utils/passwordHash.js";
import { normalizeEmail } from "../utils/emailValidation.js";

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    emailNormalized: {
      type: String,
      select: false,
    },
    organization: {
      type: String,
      trim: true,
      default: "SocialGen AI Workspace",
    },
    password: {
      type: String,
      required: true,
      minlength: 8,
      maxlength: 128,
      select: false,
    },
    isEmailVerified: {
      type: Boolean,
      default: true,
    },
    emailVerifiedAt: {
      type: Date,
      default: null,
    },
    twoFactorEnabled: {
      type: Boolean,
      default: false,
    },
    authVersion: {
      type: Number,
      default: 0,
      min: 0,
    },
    passwordChangedAt: {
      type: Date,
      default: null,
    },
    role: {
      type: String,
      default: "Admin",
    },
    profileImage: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

userSchema.index({ emailNormalized: 1 }, { unique: true, name: "user_email_normalized_unique" });
// The database startup audit backfills this field and checks conflicts before
// the unique index is created, so Mongoose must not race that process.
userSchema.set("autoIndex", false);

userSchema.pre("validate", function normalizeUserEmail(next) {
  this.email = normalizeEmail(this.email);
  this.emailNormalized = normalizeEmail(this.email);
  next();
});

userSchema.pre("save", async function hashPasswordBeforeSave(next) {
  if (!this.isModified("password")) return next();

  // Allow migration code to assign an already encoded Argon2id hash without
  // hashing that encoded value again.
  if (!isArgon2Hash(this.password)) {
    this.password = await hashPassword(this.password);
  }
  next();
});

userSchema.methods.comparePassword = function comparePassword(candidatePassword) {
  return verifyPassword(candidatePassword, this.password);
};

const User = mongoose.model("User", userSchema);

export default User;
