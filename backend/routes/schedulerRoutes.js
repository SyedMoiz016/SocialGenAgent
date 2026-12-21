import express from "express";
import {
  cancelScheduledPost,
  createScheduledPost,
  deleteScheduledPost,
  getSchedulerOverview,
  getSchedulerCampaign,
  getSchedulerRecommendations,
  listScheduledPosts,
  reschedulePost,
  runSchedulerTick,
} from "../controllers/schedulerController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/internal/scheduler/tick", runSchedulerTick);
router.post("/cron/publish-scheduled-posts", runSchedulerTick);
router.use(protect);
router.get("/scheduler/overview", getSchedulerOverview);
router.get("/scheduler/posts", listScheduledPosts);
router.get("/scheduler/recommendations", getSchedulerRecommendations);
router.get("/scheduler/campaigns/:id", getSchedulerCampaign);
router.post("/scheduler/posts", createScheduledPost);
router.patch("/scheduler/posts/:id", reschedulePost);
router.post("/scheduler/posts/:id/cancel", cancelScheduledPost);
router.delete("/scheduler/posts/:id", deleteScheduledPost);

export default router;
