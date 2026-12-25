import express from "express";
import { changePassword, getMe, login, requestPasswordReset, resetPassword, updateProfile } from "../controllers/authController.js";
import { getVerificationStatus, register, resendOtp, verifyEmail } from "../controllers/emailVerificationController.js";
import { getTwoFactorChallengeStatus, getTwoFactorStatus, resendTwoFactorCode, startTwoFactorAction, verifyTwoFactorCode } from "../controllers/twoFactorController.js";
import { protect } from "../middleware/authMiddleware.js";
import { loginRateLimit } from "../middleware/loginRateLimit.js";

const router = express.Router();

router.post("/auth/register", register);
router.post("/auth/signup", register);
router.post("/auth/login", loginRateLimit, login);
router.post("/auth/verify-email", verifyEmail);
router.post("/auth/resend-otp", resendOtp);
router.get("/auth/verification/:verificationId", getVerificationStatus);
router.post("/auth/2fa/login/verify", verifyTwoFactorCode);
router.post("/auth/2fa/login/resend", resendTwoFactorCode);
router.get("/auth/2fa/login/:challengeId", getTwoFactorChallengeStatus);
router.post("/auth/password-reset/request", requestPasswordReset);
router.post("/auth/password-reset/confirm", resetPassword);
router.get("/auth/me", protect, getMe);
router.put("/auth/profile", protect, updateProfile);
router.put("/auth/password", protect, changePassword);
router.get("/auth/2fa/status", protect, getTwoFactorStatus);
router.post("/auth/2fa/start", protect, startTwoFactorAction);
router.post("/auth/2fa/resend", protect, resendTwoFactorCode);
router.post("/auth/2fa/verify", protect, verifyTwoFactorCode);

export default router;
