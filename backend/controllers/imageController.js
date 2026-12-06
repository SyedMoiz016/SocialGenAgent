import AgentManager from "../agents/AgentManager.js";
import ImageGenerationAgent from "../agents/ImageGenerationAgent.js";
import GeneratedImage from "../models/GeneratedImage.js";

const agentManager = new AgentManager();
agentManager.registerAgent("imageGeneration", new ImageGenerationAgent());

export async function generateImage(req, res, next) {
  try {
    const generatedImage = await agentManager.executeAgent("imageGeneration", { ...req.body, userId: req.user._id });

    res.status(201).json({
      success: true,
      data: generatedImage,
    });
  } catch (error) {
    next(error);
  }
}

export async function getImageHistory(req, res, next) {
  try {
    const images = await GeneratedImage.find({ $or: [{ userId: req.user._id }, { userId: null }] }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: images.length,
      data: images,
    });
  } catch (error) {
    next(error);
  }
}
