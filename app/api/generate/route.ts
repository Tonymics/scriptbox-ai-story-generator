import {
  extractTextFromGeminiSseLine,
  GeminiApiError,
  streamStoryFromGemini,
} from "@/lib/gemini-client";
import { buildStoryPrompt, GenerateStoryRequest } from "@/lib/story-prompt";
import { GEMINI_FREE_MODELS } from "@/lib/story-types";

const ALLOWED_MODELS = new Set(GEMINI_FREE_MODELS.map((m) => m.id));

function formatSseEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

function friendlyErrorMessage(err: unknown): { message: string; status: number } {
  if (err instanceof GeminiApiError) {
    if (err.status === 400 || err.status === 401 || err.status === 403) {
      return {
        status: err.status,
        message:
          "Your Gemini API key was rejected or lacks permission. Please verify it at Google AI Studio (aistudio.google.com/apikey).",
      };
    }
    if (err.status === 429) {
      return {
        status: 429,
        message:
          "Gemini Free Tier rate limit reached across available free models. Wait ~30 seconds and try again.",
      };
    }
    return { status: err.status, message: err.message };
  }
  if (err instanceof Error) {
    return { status: 500, message: err.message };
  }
  return { status: 500, message: "Unexpected error generating story." };
}

export async function POST(request: Request) {
  let body: GenerateStoryRequest;
  try {
    body = (await request.json()) as GenerateStoryRequest;
  } catch {
    return Response.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const categoryName = body.categoryName?.trim();
  if (!categoryName) {
    return Response.json(
      { error: "Please select or define a story category first." },
      { status: 400 }
    );
  }

  const headerKey = request.headers.get("x-gemini-api-key")?.trim();
  const envKey = process.env.GEMINI_API_KEY?.trim();
  const apiKey =
    headerKey ||
    (envKey && envKey !== "your_gemini_free_api_key_here" ? envKey : "");

  if (!apiKey) {
    return Response.json(
      {
        error:
          "No Gemini API key configured. Add GEMINI_API_KEY to .env.local or enter your free Google AI Studio key in API Settings.",
        code: "MISSING_API_KEY",
      },
      { status: 401 }
    );
  }

  const selectedModel =
    body.model && ALLOWED_MODELS.has(body.model)
      ? body.model
      : GEMINI_FREE_MODELS[0].id;

  const { systemInstruction, userPrompt, maxOutputTokens } = buildStoryPrompt({
    ...body,
    categoryName,
  });

  let geminiStream: { response: Response; usedModel: string };
  try {
    geminiStream = await streamStoryFromGemini({
      apiKey,
      model: selectedModel,
      systemInstruction,
      userPrompt,
      maxOutputTokens,
      signal: request.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return new Response(null, { status: 499 });
    }
    const { message, status } = friendlyErrorMessage(err);
    return Response.json({ error: message }, { status });
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(
        encoder.encode(formatSseEvent("meta", { model: geminiStream.usedModel }))
      );

      const reader = geminiStream.response.body!.getReader();
      let buffer = "";
      let finishReason: string | undefined;

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? "";

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith("data:")) continue;
            const jsonStr = line.slice(5).trim();
            if (!jsonStr || jsonStr === "[DONE]") continue;

            try {
              const extracted = extractTextFromGeminiSseLine(jsonStr);
              if (extracted.errorMessage) {
                controller.enqueue(
                  encoder.encode(
                    formatSseEvent("error", { message: extracted.errorMessage })
                  )
                );
                controller.close();
                return;
              }
              if (extracted.text) {
                controller.enqueue(
                  encoder.encode(formatSseEvent("chunk", { text: extracted.text }))
                );
              }
              if (extracted.finishReason) {
                finishReason = extracted.finishReason;
              }
            } catch {
              // Ignore partial or malformed SSE frames
            }
          }
        }

        if (buffer.trim().startsWith("data:")) {
          const jsonStr = buffer.trim().slice(5).trim();
          if (jsonStr && jsonStr !== "[DONE]") {
            try {
              const extracted = extractTextFromGeminiSseLine(jsonStr);
              if (extracted.text) {
                controller.enqueue(
                  encoder.encode(formatSseEvent("chunk", { text: extracted.text }))
                );
              }
              if (extracted.finishReason) {
                finishReason = extracted.finishReason;
              }
            } catch {
              // Ignore trailing partial frame
            }
          }
        }

        controller.enqueue(
          encoder.encode(
            formatSseEvent("done", { finishReason: finishReason ?? "STOP" })
          )
        );
        controller.close();
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          controller.close();
          return;
        }
        const { message } = friendlyErrorMessage(err);
        controller.enqueue(
          encoder.encode(formatSseEvent("error", { message }))
        );
        controller.close();
      } finally {
        reader.releaseLock();
      }
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
