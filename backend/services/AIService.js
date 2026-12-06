import Groq from "groq-sdk";
import OpenAI from "openai";

const CONTENT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    caption: {
      type: "string",
      description: "Optimized social media caption for the selected platform.",
    },
    hashtags: {
      type: "array",
      description: "Platform-appropriate hashtags. Every item must start with #.",
      items: {
        type: "string",
      },
    },
    callToAction: {
      type: "string",
      description: "Clear call-to-action for the selected platform.",
    },
    productDescription: {
      type: "string",
      description: "A factual product description using only the customer-supplied product data.",
    },
    campaignIdea: {
      type: "string",
      description: "A campaign idea specific to the selected product and audience.",
    },
    visualSuggestion: {
      type: "string",
      description: "A visual direction that uses the customer-supplied product image and variants.",
    },
  },
  required: ["caption", "hashtags", "callToAction", "productDescription", "campaignIdea", "visualSuggestion"],
};

class AIService {
  constructor() {
    this.groqClient = null;
    this.openaiClient = null;
  }

  async generateContent(prompt) {
    if (!process.env.GROQ_API_KEY) {
      const error = new Error("GROQ_API_KEY is not configured.");
      error.statusCode = 500;
      throw error;
    }

    try {
      const completion = await this.createGroqCompletion(
        prompt,
        process.env.GROQ_MODEL || "openai/gpt-oss-20b"
      );
      const rawContent = completion.choices?.[0]?.message?.content;

      if (!rawContent) {
        const error = new Error("Groq returned an empty response.");
        error.statusCode = 502;
        throw error;
      }

      return this.normalizeContent(JSON.parse(this.extractJson(rawContent)));
    } catch (error) {
      if (error instanceof SyntaxError) {
        const parseError = new Error("Groq returned invalid JSON.");
        parseError.statusCode = 502;
        throw parseError;
      }

      const apiError = new Error(
        error?.error?.message || error?.message || "Groq API request failed."
      );

      apiError.statusCode = error?.status || error?.statusCode || 502;
      throw apiError;
    }
  }

  async generateImage(prompt, options = {}) {
    const provider = String(process.env.IMAGE_PROVIDER || "pollinations").toLowerCase();

    if (provider === "openai") {
      return this.generateOpenAIImage(prompt, options);
    }

    if (provider === "gemini") {
      return this.generateGeminiImage(prompt, options);
    }

    return this.generatePollinationsImage(prompt, options);
  }

  async generatePollinationsImage(prompt, options = {}) {
    const outputFormat = options.outputFormat || process.env.POLLINATIONS_IMAGE_FORMAT || "jpeg";
    const { width, height } = this.getPollinationsDimensions(options.size);
    const model = process.env.POLLINATIONS_IMAGE_MODEL || "flux";
    const seed = Math.floor(Math.random() * 2147483647);
    const params = new URLSearchParams({
      model,
      width: String(width),
      height: String(height),
      seed: String(seed),
    });

    if (process.env.POLLINATIONS_API_KEY) {
      params.set("key", process.env.POLLINATIONS_API_KEY);
      params.set("private", "true");
      params.set("nologo", "true");
      params.set("enhance", "true");
    }

    const baseUrl = process.env.POLLINATIONS_BASE_URL || "https://gen.pollinations.ai";
    return {
      imageBase64: null,
      imageUrl: `${baseUrl.replace(/\/$/, "")}/image/${encodeURIComponent(prompt)}?${params.toString()}`,
      outputFormat,
    };
  }

  async generateGeminiImage(prompt, options = {}) {
    if (!process.env.GEMINI_API_KEY) {
      const error = new Error("GEMINI_API_KEY is not configured.");
      error.statusCode = 500;
      throw error;
    }

    const outputFormat = options.outputFormat || process.env.GEMINI_IMAGE_FORMAT || "jpeg";
    const mimeType = `image/${outputFormat}`;

    try {
      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY,
        },
        body: JSON.stringify({
          model: process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image",
          input: prompt,
          response_format: {
            type: "image",
            mime_type: mimeType,
            aspect_ratio: options.aspectRatio || process.env.GEMINI_IMAGE_ASPECT_RATIO || "1:1",
            image_size: options.imageSize || process.env.GEMINI_IMAGE_SIZE || "1K",
          },
        }),
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        const error = new Error(payload?.error?.message || "Gemini image generation failed.");
        error.statusCode = response.status || 502;
        throw error;
      }

      const imageBase64 =
        payload?.output_image?.data ||
        payload?.interaction?.output_image?.data ||
        this.findImageData(payload);

      if (!imageBase64) {
        const error = new Error("Gemini returned an empty image response.");
        error.statusCode = 502;
        throw error;
      }

      return {
        imageBase64,
        imageUrl: `data:image/${outputFormat};base64,${imageBase64}`,
        outputFormat,
      };
    } catch (error) {
      const apiError = new Error(error?.message || "Gemini image generation failed.");
      apiError.statusCode = error?.status || error?.statusCode || 502;
      throw apiError;
    }
  }

  async generateOpenAIImage(prompt, options = {}) {
    if (!process.env.OPENAI_API_KEY) {
      const error = new Error("OPENAI_API_KEY is not configured.");
      error.statusCode = 500;
      throw error;
    }

    const outputFormat = options.outputFormat || process.env.OPENAI_IMAGE_FORMAT || "png";

    const result = await this.getOpenAIClient().images.generate({
      model: process.env.OPENAI_IMAGE_MODEL || "gpt-image-1",
      prompt,
      size: options.size || process.env.OPENAI_IMAGE_SIZE || "1024x1024",
      quality: options.quality || process.env.OPENAI_IMAGE_QUALITY || "high",
      output_format: outputFormat,
    });

    const imageBase64 = result.data?.[0]?.b64_json;

    if (!imageBase64) {
      const error = new Error("OpenAI returned an empty image response.");
      error.statusCode = 502;
      throw error;
    }

    return {
      imageBase64,
      imageUrl: `data:image/${outputFormat};base64,${imageBase64}`,
      outputFormat,
    };
  }

  async createGroqCompletion(prompt, preferredModel) {
    const fallbackModels = [
      "openai/gpt-oss-20b",
      "openai/gpt-oss-120b",
      "groq/compound-mini",
    ];

    const models = [preferredModel, ...fallbackModels].filter(
      (model, index, list) => model && list.indexOf(model) === index
    );

    let lastError;

    for (const model of models) {
      try {
        return await this.getGroqClient().chat.completions.create({
          model,
          temperature: 0.7,
          max_completion_tokens: 1200,
          reasoning_effort: "low",
          messages: [
            {
              role: "system",
              content:
                "You are a social media marketing content generator. Return only valid JSON matching the requested schema.",
            },
            {
              role: "user",
              content: prompt,
            },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "social_media_content",
              strict: true,
              schema: CONTENT_SCHEMA,
            },
          },
        });
      } catch (error) {
        lastError = error;

        const message = String(error?.message || "");
        if (!message.includes("model_not_found") && !message.includes("does not exist")) {
          break;
        }
      }
    }

    throw lastError;
  }

  getGroqClient() {
    if (!this.groqClient) {
      this.groqClient = new Groq({
        apiKey: process.env.GROQ_API_KEY,
        timeout: Number(process.env.GROQ_TIMEOUT_MS) || 20000,
        maxRetries: Number(process.env.GROQ_MAX_RETRIES) || 1,
      });
    }

    return this.groqClient;
  }

  getOpenAIClient() {
    if (!this.openaiClient) {
      this.openaiClient = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
      });
    }

    return this.openaiClient;
  }

  extractJson(rawContent) {
    return rawContent.replace(/```json/gi, "").replace(/```/g, "").trim();
  }

  normalizeContent(content) {
    return {
      caption: String(content.caption || "").trim(),
      hashtags: Array.isArray(content.hashtags)
        ? content.hashtags.map((tag) => String(tag).trim()).filter(Boolean)
        : [],
      callToAction: String(content.callToAction || "").trim(),
      productDescription: String(content.productDescription || "").trim(),
      campaignIdea: String(content.campaignIdea || "").trim(),
      visualSuggestion: String(content.visualSuggestion || "").trim(),
    };
  }

  findImageData(value) {
    if (!value || typeof value !== "object") return null;

    if (value.type === "image" && typeof value.data === "string") {
      return value.data;
    }

    if (value.inlineData?.data) {
      return value.inlineData.data;
    }

    for (const child of Object.values(value)) {
      if (Array.isArray(child)) {
        for (const item of child) {
          const found = this.findImageData(item);
          if (found) return found;
        }
      } else if (child && typeof child === "object") {
        const found = this.findImageData(child);
        if (found) return found;
      }
    }

    return null;
  }

  getPollinationsDimensions(size = process.env.POLLINATIONS_IMAGE_SIZE || "1024x1024") {
    if (size === "1K") {
      return { width: 1024, height: 1024 };
    }

    const [width, height] = String(size)
      .toLowerCase()
      .split("x")
      .map((value) => Number.parseInt(value, 10));

    if (!Number.isFinite(width) || !Number.isFinite(height)) {
      return { width: 1024, height: 1024 };
    }

    return { width, height };
  }
}

export { CONTENT_SCHEMA };
export default new AIService();
