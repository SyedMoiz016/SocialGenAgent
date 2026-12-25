import express from "express";
import { changePassword, getMe, login, requestPasswordReset, resetPassword, updateProfile } from "../controllers/authController.js";
import { getVerificationStatus, register, resendOtp, verifyEmail } from "../controllers/emailVerificationController.js";
import { protect } from "../middleware/authMiddleware.js";
import { loginRateLimit } from "../middleware/loginRateLimit.js";

const router = express.Router();

router.post("/auth/register", register);
router.post("/auth/signup", register);
router.post("/auth/login", loginRateLimit, login);
router.post("/auth/verify-email", verifyEmail);
router.post("/auth/resend-otp", resendOtp);
router.get("/auth/verification/:verificationId", getVerificationStatus);
router.post("/auth/password-reset/request", requestPasswordReset);
router.post("/auth/password-reset/confirm", resetPassword);
router.get("/auth/me", protect, getMe);
router.put("/auth/profile", protect, updateProfile);
router.put("/auth/password", protect, changePassword);

export default router;
