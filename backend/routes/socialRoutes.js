import express from "express";
import {
  connectPlatform,
  disconnectAccount,
  getAccounts,
  handlePlatformCallback,
  publishNow,
  refreshAccount,
  schedulePost,
} from "../controllers/socialController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/social/:platform/callback", handlePlatformCallback);

router.use(protect);

router.get("/social/accounts", getAccounts);
router.get("/social/:platform/connect", connectPlatform);
router.delete("/social/:accountId", disconnectAccount);
router.post("/social/:accountId/refresh", refreshAccount);
router.post("/social/publish", publishNow);
router.post("/social/schedule", schedulePost);

export default router;
