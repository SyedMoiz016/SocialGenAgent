import express from "express";
import { runSchedulerTick, testSchedulerAuth } from "../controllers/schedulerController.js";
import { cronAuth } from "../middleware/cronAuthMiddleware.js";

const router = express.Router();

// Keep cron authentication scoped to the two cron endpoints. A router-level
// `use(cronAuth)` here would run for every `/api/*` request because this router
// is mounted at `/api`.
router.post("/cron/publish-scheduled-posts", cronAuth, runSchedulerTick);
router.post("/cron/test-auth", cronAuth, testSchedulerAuth);

export default router;
