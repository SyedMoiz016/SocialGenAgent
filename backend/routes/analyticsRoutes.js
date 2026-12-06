import express from "express";
import { getAnalyticsOverview } from "../controllers/analyticsController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);
router.get("/analytics/overview", getAnalyticsOverview);

export default router;
