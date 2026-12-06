import express from "express";
import { getMe, login, signup, updateProfile } from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/auth/signup", signup);
router.post("/auth/login", login);
router.get("/auth/me", protect, getMe);
router.put("/auth/profile", protect, updateProfile);

export default router;
