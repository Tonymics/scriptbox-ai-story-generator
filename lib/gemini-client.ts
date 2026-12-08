const GEMINI_API_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";

const FALLBACK_FREE_MODELS = [
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
];

export interface GeminiStreamOptions {
  apiKey: string;
  model: string;
  systemInstruction: string;
  userPrompt: string;
  maxOutputTokens: number;
  signal?: AbortSignal;
}

interface GeminiCandidatePart {
  text?: string;
  thought?: boolean;
}

interface GeminiStreamPayload {
  candidates?: Array<{
    content?: {
      parts?: GeminiCandidatePart[];
    };
    finishReason?: string;
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

export class GeminiApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "GeminiApiError";
    this.status = status;
  }
}

async function openGeminiStream(
  options: GeminiStreamOptions,
  modelId: string
): Promise<Response> {
  const url = `${GEMINI_API_BASE}/${encodeURIComponent(
    modelId
  )}:streamGenerateContent?alt=sse`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": options.apiKey,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: options.systemInstruction }],
      },
      generationConfig: {
        temperature: 0.9,
        topP: 0.95,
        maxOutputTokens: options.maxOutputTokens,
      },
      contents: [
        {
          role: "user",
          parts: [{ text: options.userPrompt }],
        },
      ],
    }),
    signal: options.signal,
  });

  if (!response.ok) {
    let message = `Gemini API error (${response.status})`;
    try {
      const errJson = (await response.json()) as GeminiStreamPayload;
      if (errJson?.error?.message) {
        message = errJson.error.message;
      }
    } catch {
      const text = await response.text().catch(() => "");
      if (text) message = text.slice(0, 300);
    }
    throw new GeminiApiError(message, response.status);
  }

  if (!response.body) {
    throw new GeminiApiError("Gemini API returned an empty stream body.", 502);
  }

  return response;
}

export async function streamStoryFromGemini(
  options: GeminiStreamOptions
): Promise<{
  response: Response;
  usedModel: string;
}> {
  const candidateModels = [
    options.model,
    ...FALLBACK_FREE_MODELS.filter((m) => m !== options.model),
  ];

  let lastError: GeminiApiError | null = null;

  for (let i = 0; i < candidateModels.length; i += 1) {
    const modelId = candidateModels[i];
    try {
      const response = await openGeminiStream(options, modelId);
      return { response, usedModel: modelId };
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        throw err;
      }
      if (err instanceof GeminiApiError) {
        lastError = err;
        // Retry with next free-tier model only on rate limit (429), model not found (404), or temporary overload (503)
        const retryable =
          err.status === 429 || err.status === 404 || err.status === 503;
        if (retryable && i < candidateModels.length - 1) {
          continue;
        }
        throw err;
      }
      throw err;
    }
  }

  throw lastError ?? new GeminiApiError("All Gemini free-tier models failed.", 502);
}

export function extractTextFromGeminiSseLine(jsonStr: string): {
  text: string;
  finishReason?: string;
  errorMessage?: string;
} {
  const parsed = JSON.parse(jsonStr) as GeminiStreamPayload;
  if (parsed.error?.message) {
    return { text: "", errorMessage: parsed.error.message };
  }
  const candidate = parsed.candidates?.[0];
  const parts = candidate?.content?.parts ?? [];
  const text = parts
    .filter((p) => !p.thought && typeof p.text === "string")
    .map((p) => p.text ?? "")
    .join("");
  return {
    text,
    finishReason: candidate?.finishReason,
  };
}
