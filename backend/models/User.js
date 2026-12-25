import mongoose from "mongoose";
import { hashPassword, isArgon2Hash, verifyPassword } from "../utils/passwordHash.js";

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
      unique: true,
      lowercase: true,
      trim: true,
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
