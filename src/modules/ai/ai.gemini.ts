import { HttpError } from "../../lib/http.ts";

const API_URL = "https://generativelanguage.googleapis.com/v1beta/models";
/** The second model is used when the first is busy or out of free requests. */
const MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
const TIMEOUT_MS = 20_000;

export interface ChatMessage {
  role: "user" | "assistant";
  text: string;
}

export interface AssistantAnswer {
  reply: string;
  /** Line numbers from the product list in the instructions. */
  productNumbers: number[];
}

const ANSWER_FORMAT = {
  type: "OBJECT",
  properties: {
    reply: { type: "STRING" },
    products: { type: "ARRAY", items: { type: "INTEGER" } },
  },
  required: ["reply", "products"],
};

function readAnswer(body: unknown): AssistantAnswer | null {
  const parts = (body as any)?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return null;
  try {
    const answer = JSON.parse(parts.map((part) => part?.text ?? "").join(""));
    if (typeof answer?.reply !== "string" || !answer.reply.trim()) return null;
    const products: unknown[] = Array.isArray(answer.products) ? answer.products : [];
    return {
      // Lists sometimes come back with a spare dash at the end of a line.
      reply: answer.reply.replace(/ ?-+(?=\n|$)/g, "").trim(),
      productNumbers: products.filter((item): item is number => Number.isInteger(item)),
    };
  } catch {
    return null;
  }
}

/** The only function that talks to Gemini. */
export async function askGemini(instructions: string, messages: ChatMessage[]): Promise<AssistantAnswer> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new HttpError(503, "AI_UNAVAILABLE", "The shopping assistant is not set up yet.");
  }

  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: instructions }] },
    contents: messages.map(({ role, text }) => ({
      role: role === "user" ? "user" : "model",
      parts: [{ text }],
    })),
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: ANSWER_FORMAT,
      maxOutputTokens: 2000,
    },
  });

  let isBusy = false;
  for (const model of MODELS) {
    try {
      const response = await fetch(`${API_URL}/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.ok) {
        const answer = readAnswer(await response.json());
        if (answer) return answer;
        console.error(`Gemini ${model} gave no usable answer.`);
      } else {
        isBusy ||= response.status === 429 || response.status === 503;
        console.error(`Gemini ${model} failed with status ${response.status}.`);
      }
    } catch (error) {
      console.error(`Gemini ${model} failed:`, error instanceof Error ? error.name : "unknown");
    }
  }
  throw isBusy
    ? new HttpError(503, "AI_BUSY", "The assistant is very busy right now. Please try again in a minute.")
    : new HttpError(502, "AI_ERROR", "The assistant could not answer that. Please try again.");
}
