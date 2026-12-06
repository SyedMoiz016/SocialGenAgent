import express from "express";
import {
  deleteContent,
  generateContent,
  getContentById,
  getContentHistory,
} from "../controllers/contentController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.post("/agents/content/generate", generateContent);
router.get("/content/history", getContentHistory);
router.get("/content/:id", getContentById);
router.delete("/content/:id", deleteContent);

export default router;
