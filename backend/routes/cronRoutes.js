import express from "express";
import { runSchedulerTick, testSchedulerAuth } from "../controllers/schedulerController.js";
import { cronAuth } from "../middleware/cronAuthMiddleware.js";

const router = express.Router();

router.use(cronAuth);
router.post("/cron/publish-scheduled-posts", runSchedulerTick);
router.post("/cron/test-auth", testSchedulerAuth);

export default router;
