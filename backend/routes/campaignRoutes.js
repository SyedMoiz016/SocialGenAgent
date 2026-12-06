import express from "express";
import {
  createCampaign,
  deleteCampaign,
  listCampaigns,
  updateCampaign,
} from "../controllers/campaignController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);
router.get("/campaigns", listCampaigns);
router.post("/campaigns", createCampaign);
router.patch("/campaigns/:id", updateCampaign);
router.delete("/campaigns/:id", deleteCampaign);

export default router;
