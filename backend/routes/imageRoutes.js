import express from "express";
import { generateImage, getImageHistory } from "../controllers/imageController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.post("/agents/image/generate", generateImage);
router.get("/images/history", getImageHistory);

export default router;
