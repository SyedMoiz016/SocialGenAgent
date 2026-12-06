import mongoose from "mongoose";
import Campaign from "../models/Campaign.js";

const STATUSES = ["Draft", "Active", "Scheduled", "Completed"];

function validateId(id) {
  if (!mongoose.isValidObjectId(id)) {
    const error = new Error("Invalid campaign id.");
    error.statusCode = 400;
    throw error;
  }
}

function normalizePayload(body = {}) {
  const payload = {
    name: String(body.name || "").trim(),
    description: String(body.description || "").trim(),
    audience: String(body.audience || "").trim(),
    status: body.status || "Draft",
    progress: body.progress === undefined ? 0 : Number(body.progress),
  };

  if (!payload.name) {
    const error = new Error("Campaign name is required.");
    error.statusCode = 400;
    throw error;
  }

  if (!STATUSES.includes(payload.status)) {
    const error = new Error(`Invalid campaign status. Allowed values: ${STATUSES.join(", ")}.`);
    error.statusCode = 400;
    throw error;
  }

  if (!Number.isFinite(payload.progress) || payload.progress < 0 || payload.progress > 100) {
    const error = new Error("Campaign progress must be between 0 and 100.");
    error.statusCode = 400;
    throw error;
  }

  const parseAge = (value) => value === null || value === undefined || value === "" ? null : Number(value);
  const audienceAgeMin = parseAge(body.audienceAgeMin);
  const audienceAgeMax = parseAge(body.audienceAgeMax);
  if ((audienceAgeMin !== null && (!Number.isInteger(audienceAgeMin) || audienceAgeMin < 0 || audienceAgeMin > 120)) || (audienceAgeMax !== null && (!Number.isInteger(audienceAgeMax) || audienceAgeMax < 0 || audienceAgeMax > 120))) {
    const error = new Error("Campaign audience ages must be whole numbers from 0 to 120.");
    error.statusCode = 400;
    throw error;
  }
  const platforms = Array.isArray(body.platforms) ? [...new Set(body.platforms.map(String).filter(Boolean))] : [];
  const interests = Array.isArray(body.interests) ? [...new Set(body.interests.map(String).filter(Boolean))] : [];
  const hashtags = Array.isArray(body.hashtags) ? [...new Set(body.hashtags.map(String).filter(Boolean))] : [];
  return {
    ...payload,
    productName: String(body.productName || "").trim(),
    productDescription: String(body.productDescription || "").trim(),
    productCategory: "Shoes",
    productImage: String(body.productImage || "").trim(),
    audienceAgeMin,
    audienceAgeMax,
    gender: ["Male", "Female", "All"].includes(body.gender) ? body.gender : "All",
    interests,
    colors: Array.isArray(body.colors) ? [...new Set(body.colors.map(String).filter(Boolean))] : [],
    sizes: Array.isArray(body.sizes) ? [...new Set(body.sizes.map(String).filter(Boolean))] : [],
    objective: String(body.objective || "").trim(),
    platforms,
    caption: String(body.caption || "").trim(),
    hashtags,
    callToAction: String(body.callToAction || "").trim(),
    generatedImageUrl: String(body.generatedImageUrl || "").trim(),
  };
}

export async function listCampaigns(req, res, next) {
  try {
    const search = String(req.query.search || "").trim();
    const filter = { userId: req.user._id };

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { productName: { $regex: search, $options: "i" } },
        { audience: { $regex: search, $options: "i" } },
        { status: { $regex: search, $options: "i" } },
      ];
    }

    const campaigns = await Campaign.find(filter).sort({ updatedAt: -1 });
    res.status(200).json({ success: true, count: campaigns.length, data: campaigns });
  } catch (error) {
    next(error);
  }
}

export async function createCampaign(req, res, next) {
  try {
    const payload = normalizePayload(req.body);
    const campaign = await Campaign.create({
      ...payload,
      userId: req.user._id,
    });

    res.status(201).json({ success: true, message: "Campaign created successfully.", data: campaign });
  } catch (error) {
    next(error);
  }
}

export async function updateCampaign(req, res, next) {
  try {
    validateId(req.params.id);
    const payload = normalizePayload(req.body);
    const campaign = await Campaign.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      payload,
      { new: true, runValidators: true }
    );

    if (!campaign) {
      const error = new Error("Campaign not found.");
      error.statusCode = 404;
      throw error;
    }

    res.status(200).json({ success: true, message: "Campaign updated successfully.", data: campaign });
  } catch (error) {
    next(error);
  }
}

export async function deleteCampaign(req, res, next) {
  try {
    validateId(req.params.id);
    const campaign = await Campaign.findOneAndDelete({ _id: req.params.id, userId: req.user._id });

    if (!campaign) {
      const error = new Error("Campaign not found.");
      error.statusCode = 404;
      throw error;
    }

    res.status(200).json({ success: true, message: "Campaign deleted successfully.", data: campaign });
  } catch (error) {
    next(error);
  }
}
