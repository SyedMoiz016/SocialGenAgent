const CONTENT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    caption: { type: "string" },
    hashtags: { type: "array", items: { type: "string" } },
    callToAction: { type: "string" },
    productDescription: { type: "string" },
    campaignIdea: { type: "string" },
    visualSuggestion: { type: "string" },
    campaignHeadline: { type: "string" },
    audienceMessage: { type: "string" },
    marketingStrategy: { type: "string" },
    suggestedPost: { type: "string" },
  },
  required: [
    "caption",
    "hashtags",
    "callToAction",
    "productDescription",
    "campaignIdea",
    "visualSuggestion",
    "campaignHeadline",
    "audienceMessage",
    "marketingStrategy",
    "suggestedPost",
  ],
};

const DESCRIPTION_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    shortDescription: { type: "string" },
    detailedDescription: { type: "string" },
    benefits: { type: "array", items: { type: "string" } },
    marketingHeadline: { type: "string" },
    sellingMessage: { type: "string" },
    campaignMessage: { type: "string" },
  },
  required: ["shortDescription", "detailedDescription", "benefits", "marketingHeadline", "sellingMessage", "campaignMessage"],
};

function extractJson(value) {
  return String(value || "").replace(/```json/gi, "").replace(/```/g, "").trim();
}

class GroqService {
  async generateContent(prompt) {
    return this.requestStructured(prompt, CONTENT_SCHEMA, "socialgen_product_content");
  }

  async generateMarketingDescription(prompt) {
    return this.requestStructured(prompt, DESCRIPTION_SCHEMA, "socialgen_product_description");
  }

  async requestStructured(prompt, schema, name) {
    if (!process.env.GROQ_API_KEY) {
      const error = new Error("GROQ_API_KEY is not configured.");
      error.statusCode = 500;
      throw error;
    }

    const maxRetries = Math.max(0, Number(process.env.GROQ_MAX_RETRIES || 1));
    const timeoutMs = Math.max(5000, Number(process.env.GROQ_TIMEOUT_MS || 20000));
    let lastError;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      try {
        return await this.requestOnce({
          prompt,
          timeoutMs,
          responseFormat: {
            type: "json_schema",
            json_schema: { name, strict: true, schema },
          },
        });
      } catch (error) {
        let requestError = error;

        // Some Groq models occasionally fail server-side strict-schema validation
        // even when the prompt and schema are valid. JSON object mode still gives
        // us valid JSON, while the calling agent validates the required fields.
        if (this.isStructuredValidationError(error)) {
          try {
            const keys = Object.keys(schema.properties || {}).join(", ");
            return await this.requestOnce({
              prompt: `${prompt}\n\nReturn exactly one JSON object with these keys: ${keys}. Do not use markdown fences or add any text outside the JSON object.`,
              timeoutMs,
              responseFormat: { type: "json_object" },
            });
          } catch (fallbackError) {
            requestError = fallbackError;
          }
        }

        lastError = requestError?.name === "AbortError"
          ? Object.assign(new Error("Groq API request timed out."), { statusCode: 504 })
          : requestError;
        const retryable = [429, 500, 502, 503, 504].includes(lastError?.statusCode);
        if (!retryable || attempt >= maxRetries) break;
        const retryAfterMs = Number(lastError.retryAfter) > 0 ? Number(lastError.retryAfter) * 1000 : 500 * (attempt + 1);
        await new Promise((resolve) => setTimeout(resolve, Math.min(retryAfterMs, 5000)));
      }
    }

    const safeError = new Error(lastError?.message || "Groq API request failed.");
    safeError.statusCode = lastError?.statusCode || 502;
    throw safeError;
  }

  async requestOnce({ prompt, timeoutMs, responseFormat }) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
          temperature: 0.4,
          messages: [
            {
              role: "system",
              content: "You are a careful general product marketing assistant. Use only customer-supplied product facts provided by the application. Never invent missing product information. Return only the requested JSON.",
            },
            { role: "user", content: prompt },
          ],
          response_format: responseFormat,
        }),
      });
      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        const error = new Error(payload?.error?.message || "Groq API request failed.");
        error.statusCode = response.status || 502;
        error.retryAfter = response.headers.get("retry-after");
        throw error;
      }

      const rawContent = payload?.choices?.[0]?.message?.content;
      if (!rawContent) {
        const error = new Error("Groq returned an empty response.");
        error.statusCode = 502;
        throw error;
      }

      try {
        return JSON.parse(extractJson(rawContent));
      } catch {
        const error = new Error("Groq returned invalid JSON.");
        error.statusCode = 502;
        throw error;
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  isStructuredValidationError(error) {
    return error?.statusCode === 400 && /failed to validate json|failed_generation/i.test(error.message || "");
  }
}

export default new GroqService();
