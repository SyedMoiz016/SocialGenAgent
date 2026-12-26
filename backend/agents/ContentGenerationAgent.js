import BaseAgent from "./BaseAgent.js";
import GroqService from "../services/GroqService.js";
import Content from "../models/Content.js";
import { CAMPAIGN_TYPES } from "../constants/campaignTypes.js";

const PLATFORM_RULES = {
  Instagram: { tone: "Engaging and visual. Emojis are allowed.", hashtags: "Generate 8 to 12 relevant hashtags.", length: "100 to 250 words." },
  Facebook: { tone: "Conversational and community-focused.", hashtags: "Generate 5 to 8 relevant hashtags.", length: "Medium length." },
  LinkedIn: { tone: "Professional and business-oriented. Use minimal emojis.", hashtags: "Generate 3 to 5 relevant hashtags.", length: "100 to 300 words." },
  Twitter: { tone: "Very short and impactful with minimal emojis.", hashtags: "Generate 2 to 5 relevant hashtags.", length: "The caption must be under 280 characters." },
};

const VALID_GENDERS = ["Male", "Female", "All"];
const VALID_AGE_GROUPS = new Set(["10-20", "20-30", "30-50"]);

class ContentGenerationAgent extends BaseAgent {
  constructor(aiService = GroqService) {
    super("ContentGenerationAgent");
    this.aiService = aiService;
  }

  async execute(input) {
    const normalizedInput = this.validateAndNormalizeInput(input);
    const generatedContent = await this.aiService.generateContent(this.buildPrompt(normalizedInput));
    this.validateAIResponse(generatedContent);

    const content = await Content.create({
      ...normalizedInput.persisted,
      caption: generatedContent.caption,
      hashtags: generatedContent.hashtags,
      callToAction: generatedContent.callToAction,
      productDescription: generatedContent.productDescription,
      campaignIdea: generatedContent.campaignIdea,
      visualSuggestion: generatedContent.visualSuggestion,
      campaignHeadline: generatedContent.campaignHeadline,
      audienceMessage: generatedContent.audienceMessage,
      marketingStrategy: generatedContent.marketingStrategy,
      suggestedPost: generatedContent.suggestedPost,
      generatedBy: this.agentName,
    });

    return {
      id: content._id,
      productName: content.productName,
      description: content.description,
      category: content.category,
      productImage: content.productImage,
      audience: content.audience,
      audienceAgeMin: content.audienceAgeMin,
      audienceAgeMax: content.audienceAgeMax,
      gender: content.gender,
      interests: content.interests,
      colors: content.colors,
      sizes: content.sizes,
      objective: content.objective,
      tone: content.tone,
      platform: content.platform,
      caption: content.caption,
      hashtags: content.hashtags,
      callToAction: content.callToAction,
      productDescription: content.productDescription,
      campaignIdea: content.campaignIdea,
      visualSuggestion: content.visualSuggestion,
      campaignHeadline: content.campaignHeadline,
      audienceMessage: content.audienceMessage,
      marketingStrategy: content.marketingStrategy,
      suggestedPost: content.suggestedPost,
      generatedBy: content.generatedBy,
      createdAt: content.createdAt,
    };
  }

  validateAndNormalizeInput(input = {}) {
    const productName = String(input.productName || "").trim();
    const description = String(input.description || "").trim();
    const category = "Shoes";
    const productImage = String(input.productImage || "").trim();
    const ageMin = Number(input.audienceAgeMin);
    const ageMax = Number(input.audienceAgeMax);
    const gender = VALID_GENDERS.includes(input.gender) ? input.gender : "All";
    const platform = this.normalizePlatform(input.platform);

    if (!productName || !description) throw this.fail("Product name and product description are required.");
    if (!VALID_AGE_GROUPS.has(`${ageMin}-${ageMax}`)) {
      throw this.fail("Select one of the allowed age groups: 10-20, 20-30, or 30-50.");
    }
    if (!PLATFORM_RULES[platform]) throw this.fail("Invalid platform. Allowed platforms: Instagram, Facebook, LinkedIn, X.");
    if (productImage && !/^https?:\/\//i.test(productImage) && !/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(productImage)) {
      throw this.fail("Product image must be an HTTPS URL or an uploaded image.");
    }
    if (productImage.length > 7000000) throw this.fail("Product image is too large. Use an image smaller than 5 MB.");

    const interests = this.normalizeList(input.interests);
    const colors = this.normalizeList(input.colors);
    const sizes = this.normalizeList(input.sizes);
    const objective = String(input.objective || "Product Awareness").trim();
    if (!CAMPAIGN_TYPES.includes(objective)) {
      throw this.fail(`Invalid campaign type. Allowed values: ${CAMPAIGN_TYPES.join(", ")}.`);
    }
    const tone = String(input.tone || "Professional").trim();
    const additionalInstructions = String(input.additionalInstructions || "").trim();
    const audience = `Ages ${ageMin}-${ageMax}; gender: ${gender}; interests: ${interests.length ? interests.join(", ") : "not provided"}`;

    return {
      productName,
      description,
      category,
      productImage,
      ageMin,
      ageMax,
      gender,
      interests,
      colors,
      sizes,
      objective,
      tone,
      additionalInstructions,
      platform,
      persisted: {
        userId: input.userId,
        productName,
        description,
        category,
        productImage,
        audience,
        audienceAgeMin: ageMin,
        audienceAgeMax: ageMax,
        gender,
        interests,
        colors,
        sizes,
        objective,
        tone,
        additionalInstructions,
        contentType: String(input.contentType || "Social Media Post"),
        platform,
      },
    };
  }

  normalizeList(value) {
    if (!Array.isArray(value)) return [];
    return [...new Set(value.map((item) => String(item || "").trim()).filter(Boolean))];
  }

  normalizePlatform(platform) {
    const value = String(platform || "").trim().toLowerCase();
    if (value === "instagram") return "Instagram";
    if (value === "facebook") return "Facebook";
    if (value === "linkedin") return "LinkedIn";
    if (value === "twitter" || value === "x" || value === "twitter/x") return "Twitter";
    return platform;
  }

  buildPrompt(input) {
    const rules = PLATFORM_RULES[input.platform];
    const suppliedFacts = {
      productName: input.productName,
      productDescription: input.description,
      productCategory: input.category || null,
      productImageProvided: Boolean(input.productImage),
      targetAgeRange: `${input.ageMin}-${input.ageMax}`,
      gender: input.gender,
      customerInterests: input.interests,
      productColors: input.colors,
      productSizes: input.sizes,
    };

    return `
You are the SocialGen AI Shoes Product Marketing Agent.

Create marketing content for the customer's own product using only the supplied facts below. Never invent a color, size, price, discount, material, specification, feature, stock level, availability claim, or product benefit. If a field is empty or not provided, omit it. Do not mention an uploaded image unless the prompt says it was provided. Product colors and sizes are customer-supplied facts, not suggestions.

Customer product facts:
${JSON.stringify(suppliedFacts, null, 2)}

Campaign brief:
- Audience age range: ${input.ageMin}-${input.ageMax}
- Gender: ${input.gender}
- Interests: ${input.interests.length ? input.interests.join(", ") : "Not provided"}
- Platform: ${input.platform}
- Objective: ${input.objective}
- Tone: ${input.tone}
- Additional instructions: ${input.additionalInstructions || "None"}

Campaign-type direction:
- Product Launch: introduce the customer's product clearly and build launch interest.
- New Collection: present the product as part of a new collection without inventing collection details.
- Sales Promotion: focus on the purchase action, but never invent a discount, price, or offer.
- Winter Sale: use winter-appropriate language and visual mood, but never invent winter discounts, prices, or offers.
- Summer Sale: use summer-appropriate language and visual mood, but never invent summer discounts, prices, or offers.
- Product Awareness: build factual awareness of the customer's product without unsupported claims.

Platform guidance:
- Tone: ${rules.tone}
- Hashtags: ${rules.hashtags}
- Caption length: ${rules.length}

Return only valid JSON matching the response schema. Make the audienceMessage and marketingStrategy recommendations, not claims about real customer behavior or sales data. Include supplied colors or sizes only when useful and only exactly as provided.
`;
  }

  validateAIResponse(response) {
    const validString = (value) => typeof value === "string" && value.trim().length > 0;
    const valid = validString(response?.caption)
      && Array.isArray(response?.hashtags)
      && response.hashtags.length > 0
      && validString(response?.callToAction)
      && validString(response?.productDescription)
      && validString(response?.campaignIdea)
      && validString(response?.visualSuggestion)
      && validString(response?.campaignHeadline)
      && validString(response?.audienceMessage)
      && validString(response?.marketingStrategy)
      && validString(response?.suggestedPost);
    if (!valid) throw this.fail("Groq returned an empty or invalid product marketing response.", 502);
  }

  fail(message, statusCode = 400) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
  }
}

export default ContentGenerationAgent;
