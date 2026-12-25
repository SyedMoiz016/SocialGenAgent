import express from "express";
import { changePassword, getMe, login, requestPasswordReset, resetPassword, signup, updateProfile } from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";
import { loginRateLimit } from "../middleware/loginRateLimit.js";

const router = express.Router();

router.post("/auth/signup", signup);
router.post("/auth/login", loginRateLimit, login);
router.post("/auth/password-reset/request", requestPasswordReset);
router.post("/auth/password-reset/confirm", resetPassword);
router.get("/auth/me", protect, getMe);
router.put("/auth/profile", protect, updateProfile);
router.put("/auth/password", protect, changePassword);

export default router;
