import { GoogleGenAI } from "@google/genai";

let cachedClient: GoogleGenAI | null = null;

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 10);
}

export function getGeminiClient(): GoogleGenAI | null {
  if (!isGeminiConfigured()) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  }
  return cachedClient;
}

export async function generateGeminiJson<T>(
  prompt: string,
  options?: { inlineImageBase64?: string; inlineMimeType?: string }
): Promise<{ data: T; model: string } | null> {
  const client = getGeminiClient();
  if (!client) return null;

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  try {
    const contents =
      options?.inlineImageBase64 && options?.inlineMimeType
        ? [
            {
              role: "user" as const,
              parts: [
                { text: prompt },
                {
                  inlineData: {
                    data: options.inlineImageBase64,
                    mimeType: options.inlineMimeType,
                  },
                },
              ],
            },
          ]
        : prompt;

    const response = await client.models.generateContent({
      model,
      contents,
      config: {
        responseMimeType: "application/json",
      },
    });

    const text = response.text?.trim();
    if (!text) return null;
    const cleaned = text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    return {
      data: JSON.parse(cleaned) as T,
      model,
    };
  } catch {
    return null;
  }
}
