import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { generateText, type LanguageModel } from "ai";
import { type z } from "zod";
import { extractJsonFromText } from "./json";

export type AiTaskSlot = "chat" | "structured" | "audio";

interface ProviderEntry {
  name: string;
  modelId: string;
  model: LanguageModel;
}

function buildProviderChain(slot: AiTaskSlot): ProviderEntry[] {
  const chain: ProviderEntry[] = [];

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    const google = createGoogleGenerativeAI({ apiKey: geminiKey });
    const modelId =
      slot === "structured"
        ? (process.env.AI_STRUCTURED_MODEL ?? "gemini-2.5-flash")
        : slot === "audio"
          ? (process.env.AI_AUDIO_MODEL ?? "gemini-2.5-flash")
          : (process.env.AI_CHAT_MODEL ?? "gemini-2.5-flash");

    chain.push({
      name: "gemini",
      modelId,
      model: google(modelId),
    });
  }

  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey && slot !== "audio") {
    const groq = createOpenAI({
      apiKey: groqKey,
      baseURL: "https://api.groq.com/openai/v1",
    });
    const modelId =
      process.env.AI_FALLBACK_GROQ_MODEL ?? "llama-3.3-70b-versatile";
    chain.push({
      name: "groq",
      modelId,
      model: groq(modelId),
    });
  }

  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  if (openRouterKey && slot !== "audio") {
    const openrouter = createOpenAI({
      apiKey: openRouterKey,
      baseURL: "https://openrouter.ai/api/v1",
    });
    const modelId =
      process.env.AI_FALLBACK_OPENROUTER_MODEL ??
      "meta-llama/llama-3.3-70b-instruct:free";
    chain.push({
      name: "openrouter",
      modelId,
      model: openrouter(modelId),
    });
  }

  return chain;
}

export class AiUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiUnavailableError";
  }
}

export async function generateMentorText(params: {
  slot?: AiTaskSlot;
  system: string;
  prompt: string;
  temperature?: number;
}): Promise<{ text: string; provider: string; modelId: string }> {
  const chain = buildProviderChain(params.slot ?? "chat");
  if (chain.length === 0) {
    throw new AiUnavailableError(
      "Nenhum provedor de IA configurado. Defina GEMINI_API_KEY, GROQ_API_KEY ou OPENROUTER_API_KEY no ambiente."
    );
  }

  const errors: string[] = [];

  for (const entry of chain) {
    try {
      const result = await generateText({
        model: entry.model,
        system: params.system,
        prompt: params.prompt,
        temperature: params.temperature ?? 0.4,
      });

      return {
        text: result.text,
        provider: entry.name,
        modelId: entry.modelId,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);
      console.warn(
        `[ai] Provider ${entry.name} (${entry.modelId}) failed: ${message}`
      );
      errors.push(`${entry.name}: ${message}`);
    }
  }

  throw new AiUnavailableError(
    `Todos os provedores de IA falharam no momento. Tente novamente em instantes. (${errors.join(" | ")})`
  );
}

export async function generateStructuredJson<T>(params: {
  slot?: AiTaskSlot;
  system: string;
  prompt: string;
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
  temperature?: number;
}): Promise<{ data: T; provider: string; modelId: string }> {
  const chain = buildProviderChain(params.slot ?? "structured");
  if (chain.length === 0) {
    throw new AiUnavailableError(
      "Nenhum provedor de IA configurado. Defina GEMINI_API_KEY, GROQ_API_KEY ou OPENROUTER_API_KEY no ambiente."
    );
  }

  const errors: string[] = [];

  for (const entry of chain) {
    try {
      const result = await generateText({
        model: entry.model,
        system: `${params.system}\n\nIMPORTANTE: Responda APENAS com um objeto JSON válido, sem texto extra fora do JSON.`,
        prompt: params.prompt,
        temperature: params.temperature ?? 0.2,
      });

      const jsonText = extractJsonFromText(result.text);
      const rawParsed: unknown = JSON.parse(jsonText);
      const validated = params.schema.safeParse(rawParsed);

      if (!validated.success) {
        const issueText = validated.error.issues
          .slice(0, 5)
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; ");
        throw new Error(`Validação JSON falhou: ${issueText}`);
      }

      return {
        data: validated.data,
        provider: entry.name,
        modelId: entry.modelId,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);
      console.warn(
        `[ai] Structured provider ${entry.name} (${entry.modelId}) failed: ${message}`
      );
      errors.push(`${entry.name}: ${message}`);
    }
  }

  throw new AiUnavailableError(
    `Não foi possível estruturar a resposta da IA com os provedores disponíveis. (${errors.join(" | ")})`
  );
}

/**
 * Transcribes a Telegram voice note (.ogg / audio) using Gemini multimodal
 * primary or Groq Whisper free-tier fallback.
 */
export async function transcribeAudioNote(params: {
  audioBytes: Uint8Array;
  mimeType?: string;
}): Promise<string> {
  const mimeType = params.mimeType ?? "audio/ogg";
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (geminiKey) {
    try {
      const google = createGoogleGenerativeAI({ apiKey: geminiKey });
      const modelId = process.env.AI_AUDIO_MODEL ?? "gemini-2.5-flash";
      const result = await generateText({
        model: google(modelId),
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Transcreva fielmente este áudio em português do Brasil (pt-BR). Retorne apenas o texto transcrito, sem comentários.",
              },
              {
                type: "file",
                data: params.audioBytes,
                mediaType: mimeType,
              },
            ],
          },
        ],
      });
      if (result.text.trim()) {
        return result.text.trim();
      }
    } catch (error) {
      console.warn("[ai] Gemini audio transcription failed:", error);
    }
  }

  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    try {
      const formData = new FormData();
      const blob = new Blob([Buffer.from(params.audioBytes)], {
        type: mimeType,
      });
      formData.append("file", blob, "voice.ogg");
      formData.append("model", "whisper-large-v3-turbo");
      formData.append("language", "pt");

      const res = await fetch(
        "https://api.groq.com/openai/v1/audio/transcriptions",
        {
          method: "POST",
          headers: { Authorization: `Bearer ${groqKey}` },
          body: formData,
        }
      );

      if (res.ok) {
        const data = (await res.json()) as { text?: string };
        if (data.text?.trim()) {
          return data.text.trim();
        }
      }
    } catch (error) {
      console.warn("[ai] Groq Whisper transcription failed:", error);
    }
  }

  throw new AiUnavailableError(
    "Não foi possível transcrever o áudio no momento. Tente enviar sua mensagem em texto."
  );
}
