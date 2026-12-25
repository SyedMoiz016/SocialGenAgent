import crypto from "node:crypto";
import User from "../models/User.js";
import PasswordResetToken from "../models/PasswordResetToken.js";
import { sendPasswordResetEmail } from "../services/emailService.js";
import { createSecurityOtpChallenge } from "../services/securityOtpService.js";
import { createToken, serializeUser } from "../services/authTokenService.js";
import { hashPassword, needsArgon2Migration } from "../utils/passwordHash.js";
import { validatePasswordPair } from "../utils/passwordPolicy.js";
import { normalizeEmail } from "../utils/emailValidation.js";
import { register as registerWithEmailVerification } from "./emailVerificationController.js";

export async function signup(req, res, next) {
  return registerWithEmailVerification(req, res, next);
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

    if (String(password) === String(currentPassword)) {
      const error = new Error("New password must be different from the current password.");
      error.statusCode = 400;
      throw error;
    }

    const passwordResult = validatePasswordPair(password, confirmPassword, [user.fullName, user.email]);
    if (!passwordResult.valid) {
      const error = new Error(passwordResult.errors.join(" "));
      error.statusCode = 400;
      throw error;
    }

    if (user.twoFactorEnabled) {
      const result = await createSecurityOtpChallenge({
        user,
        purpose: "change_password",
        newPassword: password,
        req,
      });
      return res.status(202).json({
        success: true,
        requiresTwoFactor: true,
        message: "Enter the verification code sent to your email to complete the password change.",
        ...result,
      });
    }

    user.password = password;
    user.authVersion = (user.authVersion || 0) + 1;
    user.passwordChangedAt = new Date();
    await user.save();
    res.status(200).json({ success: true, passwordChanged: true, message: "Password changed successfully. Please log in again." });
  } catch (error) {
    next(error);
  }
}

export async function requestPasswordReset(req, res, next) {
  try {
    const email = normalizeEmail(req.body.email);
    if (!email) {
      const error = new Error("Email address is required.");
      error.statusCode = 400;
      throw error;
    }

    const user = await User.findOne({ emailNormalized: email });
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
    user.authVersion = (user.authVersion || 0) + 1;
    user.passwordChangedAt = new Date();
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

    const user = await User.findOne({ emailNormalized: normalizeEmail(email) }).select("+password");
    if (!user || !(await user.comparePassword(password))) {
      const error = new Error("Invalid email or password.");
      error.statusCode = 401;
      throw error;
    }

    if (user.isEmailVerified === false) {
      const error = new Error("Please verify your email before logging in.");
      error.statusCode = 403;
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

    if (user.twoFactorEnabled) {
      const challenge = await createSecurityOtpChallenge({ user, purpose: "login", req });
      return res.status(202).json({
        success: true,
        requiresTwoFactor: true,
        message: "Enter the verification code sent to your email to finish signing in.",
        ...challenge,
      });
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
