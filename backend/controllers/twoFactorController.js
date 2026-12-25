import User from "../models/User.js";
import { createToken, serializeUser } from "../services/authTokenService.js";
import {
  clearChallengePassword,
  consumeSecurityOtpChallenge,
  createSecurityOtpChallenge,
  getSecurityOtpChallengeStatus,
  maskEmail,
  resendSecurityOtpChallenge,
} from "../services/securityOtpService.js";

function validationError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export async function getTwoFactorStatus(req, res, next) {
  try {
    res.status(200).json({
      success: true,
      twoFactorEnabled: Boolean(req.user.twoFactorEnabled),
      email: maskEmail(req.user.email),
    });
  } catch (error) {
    next(error);
  }
}

export async function startTwoFactorAction(req, res, next) {
  try {
    const { action, currentPassword } = req.body;
    if (!['enable', 'disable'].includes(action) || !currentPassword) {
      throw validationError("Choose a valid two-step verification action and enter your current password.");
    }

    const user = await User.findById(req.user._id).select("+password");
    if (!user || !(await user.comparePassword(currentPassword))) {
      throw validationError("Current password is incorrect.", 401);
    }

    if (action === "enable" && user.twoFactorEnabled) {
      throw validationError("Two-step verification is already enabled.");
    }
    if (action === "disable" && !user.twoFactorEnabled) {
      throw validationError("Two-step verification is already disabled.");
    }

    const challenge = await createSecurityOtpChallenge({
      user,
      purpose: action === "enable" ? "enable_2fa" : "disable_2fa",
      req,
    });

    res.status(202).json({
      success: true,
      requiresOtp: true,
      message: "Enter the verification code sent to your email.",
      ...challenge,
    });
  } catch (error) {
    next(error);
  }
}

export async function resendTwoFactorCode(req, res, next) {
  try {
    const result = await resendSecurityOtpChallenge({
      challengeId: String(req.body.challengeId || ""),
      req,
      expectedUserId: req.user?._id,
    });
    res.status(200).json({ success: true, message: "Verification email request accepted. Please check your inbox for the new code.", ...result });
  } catch (error) {
    next(error);
  }
}

export async function getTwoFactorChallengeStatus(req, res, next) {
  try {
    const result = await getSecurityOtpChallengeStatus(String(req.params.challengeId || ""));
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
}

export async function verifyTwoFactorCode(req, res, next) {
  try {
    const { challenge, user } = await consumeSecurityOtpChallenge({
      challengeId: String(req.body.challengeId || ""),
      otp: req.body.otp,
      expectedUserId: req.user?._id,
    });

    if (challenge.purpose === "login") {
      if (user.isEmailVerified === false) throw validationError("Please verify your email before logging in.", 403);
      return res.status(200).json({
        success: true,
        message: "Login successful.",
        token: createToken(user),
        user: serializeUser(user),
      });
    }

    if (challenge.purpose === "enable_2fa" || challenge.purpose === "disable_2fa") {
      user.twoFactorEnabled = challenge.purpose === "enable_2fa";
      await user.save();
      return res.status(200).json({
        success: true,
        twoFactorEnabled: user.twoFactorEnabled,
        message: user.twoFactorEnabled ? "Two-step verification enabled successfully." : "Two-step verification disabled successfully.",
      });
    }

    if (challenge.purpose === "change_password") {
      if (!challenge.newPasswordHash) throw validationError("The password change request is invalid. Please try again.", 400);
      user.password = challenge.newPasswordHash;
      user.authVersion = (user.authVersion || 0) + 1;
      user.passwordChangedAt = new Date();
      await user.save();
      await clearChallengePassword(challenge.challengeId);
      return res.status(200).json({
        success: true,
        passwordChanged: true,
        message: "Password changed successfully. Please log in again.",
      });
    }

    throw validationError("Invalid security verification purpose.");
  } catch (error) {
    next(error);
  }
}
