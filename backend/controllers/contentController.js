import ContentGenerationAgent from "../agents/ContentGenerationAgent.js";
import AgentManager from "../agents/AgentManager.js";
import Content from "../models/Content.js";

const agentManager = new AgentManager();
agentManager.registerAgent("contentGeneration", new ContentGenerationAgent());

export async function generateContent(req, res, next) {
  try {
    const content = await agentManager.executeAgent("contentGeneration", {
      ...req.body,
      userId: req.user._id,
    });

    res.status(201).json({
      success: true,
      message: "Content generated successfully.",
      data: content,
    });
  } catch (error) {
    next(error);
  } 
}

export async function getContentHistory(req, res, next) {
  try {
    const contents = await Content.find({
      $or: [{ userId: req.user._id }, { userId: null }],
    }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: contents.length,
      data: contents,
    });
  } catch (error) {
    next(error);
  }
}

export async function getContentById(req, res, next) {
  try {
    const content = await Content.findOne({
      _id: req.params.id,
      $or: [{ userId: req.user._id }, { userId: null }],
    });

    if (!content) {
      const error = new Error("Content not found.");
      error.statusCode = 404;
      throw error;
    }

    res.status(200).json({
      success: true,
      data: content,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteContent(req, res, next) {
  try {
    const content = await Content.findOneAndDelete({
      _id: req.params.id,
      $or: [{ userId: req.user._id }, { userId: null }],
    });

    if (!content) {
      const error = new Error("Content not found.");
      error.statusCode = 404;
      throw error;
    }

    res.status(200).json({
      success: true,
      message: "Content deleted successfully.",
      data: content,
    });
  } catch (error) {
    next(error);
  }
}
