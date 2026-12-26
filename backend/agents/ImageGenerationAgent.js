import BaseAgent from "./BaseAgent.js";
import GeneratedImage from "../models/GeneratedImage.js";
import AIService from "../services/AIService.js";
import { CAMPAIGN_TYPES } from "../constants/campaignTypes.js";

const PLATFORM_ALIASES = {
  Twitter: "X",
};

const VALID_PLATFORMS = ["Instagram", "Facebook", "LinkedIn", "X"];

class ImageGenerationAgent extends BaseAgent {
  constructor(aiService = AIService) {
    super("ImageGenerationAgent");
    this.aiService = aiService;
  }

  async execute(input) {
    const normalizedInput = this.validateInput(input);
    const prompt = this.buildPrompt(normalizedInput);

    const image = await this.aiService.generateImage(prompt, {
      size: normalizedInput.size,
      quality: normalizedInput.quality,
      outputFormat: normalizedInput.outputFormat,
    });

    const savedImage = await GeneratedImage.create({
      ...normalizedInput,
      prompt,
      imageUrl: image.imageUrl,
      outputFormat: image.outputFormat,
    });

    return {
      id: savedImage._id,
      productName: savedImage.productName,
      description: savedImage.description,
      audience: savedImage.audience,
      platform: savedImage.platform,
      prompt: savedImage.prompt,
      imageUrl: savedImage.imageUrl,
      size: savedImage.size,
      quality: savedImage.quality,
      outputFormat: savedImage.outputFormat,
      generatedBy: savedImage.generatedBy,
      createdAt: savedImage.createdAt,
      productImage: savedImage.productImage,
    };
  }

  validateInput(input) {
    const productName = String(input.productName || "").trim();
    const description = String(input.description || "").trim();
    const audience = String(input.audience || "").trim();
    const platform = PLATFORM_ALIASES[input.platform] || input.platform;

    if (!productName || !description || !audience || !platform) {
      const error = new Error("productName, description, audience, and platform are required.");
      error.statusCode = 400;
      throw error;
    }

    if (!VALID_PLATFORMS.includes(platform)) {
      const error = new Error("Invalid platform. Use Instagram, Facebook, LinkedIn, or X.");
      error.statusCode = 400;
      throw error;
    }

    const objective = String(input.objective || "Product Awareness").trim();
    if (!CAMPAIGN_TYPES.includes(objective)) {
      const error = new Error(`Invalid campaign type. Allowed values: ${CAMPAIGN_TYPES.join(", ")}.`);
      error.statusCode = 400;
      throw error;
    }

    return {
      productName,
      description,
      audience,
      userId: input.userId || null,
      category: "Shoes",
      gender: String(input.gender || "All").trim(),
      colors: Array.isArray(input.colors) ? input.colors.map(String).filter(Boolean) : [],
      sizes: Array.isArray(input.sizes) ? input.sizes.map(String).filter(Boolean) : [],
      productImage: String(input.productImage || "").trim(),
      platform,
      contentType: String(input.contentType || "Advertisement").trim(),
      tone: String(input.tone || "Professional").trim(),
      objective,
      size: input.size || process.env.POLLINATIONS_IMAGE_SIZE || "1024x1024",
      quality: input.quality || "high",
      outputFormat: input.outputFormat || process.env.POLLINATIONS_IMAGE_FORMAT || "jpeg",
    };
  }

  buildPrompt(input) {
    return [
      "Create a premium, high-quality advertising image for the customer's own shoes.",
      `Brand/Product: ${input.productName}.`,
      `Campaign description: ${input.description}.`,
      "Product category: Shoes.",
      `A customer product image was ${input.productImage ? "provided" : "not provided"}; preserve it as the reference when the configured image provider supports image references.`,
      `Target audience: ${input.audience}.`,
      `Gender: ${input.gender || "All"}.`,
      `Product colors supplied by the customer: ${input.colors.length ? input.colors.join(", ") : "not provided"}.`,
      `Product sizes supplied by the customer: ${input.sizes.length ? input.sizes.join(", ") : "not provided"}.`,
      `Platform: ${input.platform}.`,
      `Tone: ${input.tone}.`,
      `Content type: ${input.contentType}.`,
      `Campaign type: ${input.objective}.`,
      `Campaign-type visual direction: ${input.objective === "Winter Sale" ? "Use a winter-themed visual mood with cool seasonal atmosphere, without inventing discounts, prices, or offers." : input.objective === "Summer Sale" ? "Use a summer-themed visual mood with bright seasonal atmosphere, without inventing discounts, prices, or offers." : "Use a visual direction appropriate to the selected campaign type."}`,
      "Visual direction: polished commercial ad, realistic product-marketing composition, premium lighting, professional depth, clean layout, modern gradients, crisp details, strong focal point, high-end SaaS/marketing aesthetic.",
      "Do not invent product features, colors, sizes, prices, discounts, or specifications. Do not include social media logos, watermarks, UI screenshots, misspelled text, or cluttered typography.",
      "If text is needed, keep it minimal and generic, such as a short ad headline with clean readable lettering.",
    ].join(" ");
  }
}

export default ImageGenerationAgent;
