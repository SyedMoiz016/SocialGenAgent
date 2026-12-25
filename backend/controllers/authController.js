import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import PasswordResetToken from "../models/PasswordResetToken.js";
import { sendPasswordResetEmail } from "../services/emailService.js";
import { hashPassword, needsArgon2Migration } from "../utils/passwordHash.js";
import { validatePasswordPair } from "../utils/passwordPolicy.js";

function createToken(user) {
  if (!process.env.JWT_SECRET) {
    const error = new Error("JWT_SECRET is not configured.");
    error.statusCode = 500;
    throw error;
  }

  return jwt.sign(
    {
      id: user._id,
      email: user.email,
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "7d",
    }
  );
}

function serializeUser(user) {
  return {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    organization: user.organization,
    role: user.role,
    profileImage: user.profileImage,
  };
}

export async function signup(req, res, next) {
  try {
    const { fullName, email, organization, password, confirmPassword } = req.body;

    if (!fullName || !email || !password) {
      const error = new Error("Full name, email, and password are required.");
      error.statusCode = 400;
      throw error;
    }

    const passwordResult = validatePasswordPair(password, confirmPassword, [fullName, email]);
    if (!passwordResult.valid) {
      const error = new Error(passwordResult.errors.join(" "));
      error.statusCode = 400;
      throw error;
    }

    const existingUser = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existingUser) {
      const error = new Error("An account with this email already exists.");
      error.statusCode = 409;
      throw error;
    }

    const user = await User.create({
      fullName,
      email,
      organization,
      password,
    });

    res.status(201).json({
      success: true,
      message: "Account created successfully.",
      token: createToken(user),
      user: serializeUser(user),
    });
  } catch (error) {
    next(error);
  }
}

export async function changePassword(req, res, next) {
  try {
    const { currentPassword, password, confirmPassword } = req.body;
    if (!currentPassword || !password || !confirmPassword) {
      const error = new Error("Current password, new password, and confirmation are required.");
      error.statusCode = 400;
      throw error;
    }

    const user = await User.findById(req.user._id).select("+password");
    if (!user || !(await user.comparePassword(currentPassword))) {
      const error = new Error("Current password is incorrect.");
      error.statusCode = 401;
      throw error;
    }

    const passwordResult = validatePasswordPair(password, confirmPassword, [user.fullName, user.email]);
    if (!passwordResult.valid) {
      const error = new Error(passwordResult.errors.join(" "));
      error.statusCode = 400;
      throw error;
    }

    user.password = password;
    await user.save();
    res.status(200).json({ success: true, message: "Password changed successfully." });
  } catch (error) {
    next(error);
  }
}

export async function requestPasswordReset(req, res, next) {
  try {
    const email = String(req.body.email || "").toLowerCase().trim();
    if (!email) {
      const error = new Error("Email address is required.");
      error.statusCode = 400;
      throw error;
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(202).json({
        success: true,
        message: "If an account exists for that email, reset instructions will be sent.",
      });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    await PasswordResetToken.deleteMany({ userId: user._id, usedAt: null });
    await PasswordResetToken.create({
      userId: user._id,
      tokenHash,
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    });

    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    const resetUrl = `${process.env.PASSWORD_RESET_URL || `${frontendUrl}/reset-password`}?token=${rawToken}`;
    try {
      await sendPasswordResetEmail({ recipient: user.email, resetUrl });
    } catch (error) {
      await PasswordResetToken.deleteOne({ tokenHash });
      throw error;
    }

    res.status(202).json({
      success: true,
      message: "If an account exists for that email, reset instructions will be sent.",
    });
  } catch (error) {
    next(error);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const { token, password, confirmPassword } = req.body;
    if (!token || !password || !confirmPassword) {
      const error = new Error("Reset token, new password, and confirmation are required.");
      error.statusCode = 400;
      throw error;
    }

    const tokenHash = crypto.createHash("sha256").update(String(token)).digest("hex");
    const resetToken = await PasswordResetToken.findOne({ tokenHash, usedAt: null }).select("+tokenHash");
    if (!resetToken || resetToken.expiresAt <= new Date()) {
      const error = new Error("This reset link is invalid or has expired.");
      error.statusCode = 400;
      throw error;
    }

    const user = await User.findById(resetToken.userId).select("+password");
    if (!user) {
      const error = new Error("This reset link is invalid or has expired.");
      error.statusCode = 400;
      throw error;
    }

    const passwordResult = validatePasswordPair(password, confirmPassword, [user.fullName, user.email]);
    if (!passwordResult.valid) {
      const error = new Error(passwordResult.errors.join(" "));
      error.statusCode = 400;
      throw error;
    }

    user.password = password;
    await user.save();
    resetToken.usedAt = new Date();
    await resetToken.save();

    res.status(200).json({ success: true, message: "Password reset successfully. You can now log in." });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      const error = new Error("Email and password are required.");
      error.statusCode = 400;
      throw error;
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select("+password");
    if (!user || !(await user.comparePassword(password))) {
      const error = new Error("Invalid email or password.");
      error.statusCode = 401;
      throw error;
    }

    // Existing bcrypt users keep working. After a successful login, replace
    // only the verified bcrypt hash with a fresh Argon2id hash. The raw
    // password is never logged, returned, or written to MongoDB.
    if (needsArgon2Migration(user.password)) {
      const migratedHash = await hashPassword(password);
      await User.updateOne({ _id: user._id }, { $set: { password: migratedHash } });
      user.password = migratedHash;
    }

    res.status(200).json({
      success: true,
      message: "Login successful.",
      token: createToken(user),
      user: serializeUser(user),
    });
  } catch (error) {
    next(error);
  }
}

export async function getMe(req, res, next) {
  try {
    res.status(200).json({
      success: true,
      user: serializeUser(req.user),
    });
  } catch (error) {
    next(error);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const { fullName, profileImage } = req.body;

    if (!fullName || !String(fullName).trim()) {
      const error = new Error("Full name is required.");
      error.statusCode = 400;
      throw error;
    }

    if (profileImage && !String(profileImage).startsWith("data:image/")) {
      const error = new Error("Profile image must be a valid image data URL.");
      error.statusCode = 400;
      throw error;
    }

    req.user.fullName = String(fullName).trim();
    req.user.profileImage = profileImage || "";
    await req.user.save();

    res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      user: serializeUser(req.user),
    });
  } catch (error) {
    next(error);
  }
}
