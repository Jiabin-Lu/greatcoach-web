import type { Request, Response } from "express";
import Anthropic from "@anthropic-ai/sdk";
import { buildSystemPrompt, getPersona } from "../src/personas/index.js";
import { logCost } from "./telemetry.js";
import {
  getOrCreateConversation,
  insertMessage,
} from "./persistence.js";
import { persistenceConfigured } from "./db.js";

const MODELS = {
  default: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-6",
  haiku: process.env.ANTHROPIC_MODEL_FAST ?? "claude-haiku-4-5",
} as const;

interface IncomingMessage {
  role: "user" | "assistant";
  content: string;
}

interface ChatBody {
  personaId?: string;
  conversationId?: string;
  messages?: IncomingMessage[];
  userMessage?: string;
  speed?: "default" | "fast";
}

let cachedClient: Anthropic | null = null;
function getClient(): Anthropic {
  if (cachedClient) return cachedClient;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not set");
  }
  cachedClient = new Anthropic({ apiKey });
  return cachedClient;
}

function normalizeMessages(body: ChatBody): Anthropic.MessageParam[] {
  const out: Anthropic.MessageParam[] = [];
  if (Array.isArray(body.messages)) {
    for (const m of body.messages) {
      if (
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0
      ) {
        out.push({ role: m.role, content: m.content });
      }
    }
  }
  if (out.length === 0 && typeof body.userMessage === "string") {
    out.push({ role: "user", content: body.userMessage });
  }
  return out;
}

function lastUserMessage(messages: Anthropic.MessageParam[]): string | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role === "user" && typeof m.content === "string") return m.content;
  }
  return null;
}

function assistantText(message: Anthropic.Message): string {
  return message.content
    .map((block) => (block.type === "text" ? block.text : ""))
    .join("");
}

export async function chatHandler(req: Request, res: Response): Promise<void> {
  const body = (req.body ?? {}) as ChatBody;
  const userId = req.auth?.userId;
  if (!userId) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  const persona = body.personaId ? getPersona(body.personaId) : undefined;
  if (!persona) {
    res.status(400).json({ error: "Unknown personaId" });
    return;
  }

  const messages = normalizeMessages(body);
  if (messages.length === 0 || messages[0].role !== "user") {
    res.status(400).json({ error: "messages must start with a user turn" });
    return;
  }

  let conversationId: string | null = null;
  try {
    conversationId = await getOrCreateConversation({
      userId,
      conversationId: body.conversationId,
      personaId: persona.id,
    });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    const msg = err instanceof Error ? err.message : "Persistence failed";
    res.status(status).json({ error: msg });
    return;
  }

  const systemPrompt = buildSystemPrompt(persona);
  const model = body.speed === "fast" ? MODELS.haiku : MODELS.default;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  const send = (event: string, data: unknown) => {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  send("ready", { personaId: persona.id, model, conversationId });

  const startedAt = Date.now();
  const client = getClient();

  if (conversationId && persistenceConfigured()) {
    const userText = lastUserMessage(messages);
    if (userText) {
      try {
        await insertMessage({
          conversationId,
          role: "user",
          content: userText,
        });
      } catch (err) {
        const m = err instanceof Error ? err.message : String(err);
        console.error(
          JSON.stringify({ event: "persist.user.error", message: m }),
        );
      }
    }
  }

  try {
    const stream = client.messages.stream({
      model,
      max_tokens: 1024,
      system: [
        {
          type: "text",
          text: systemPrompt.text,
          cache_control: { type: "ephemeral" },
        },
      ],
      messages,
    });

    stream.on("text", (delta) => {
      send("delta", { text: delta });
    });

    const final = await stream.finalMessage();
    const durationMs = Date.now() - startedAt;

    logCost({
      personaId: persona.id,
      model,
      stopReason: final.stop_reason,
      usage: final.usage,
      durationMs,
      turns: messages.length,
    });

    if (conversationId && persistenceConfigured()) {
      try {
        await insertMessage({
          conversationId,
          role: "assistant",
          content: assistantText(final),
          inputTokens: final.usage.input_tokens,
          outputTokens: final.usage.output_tokens,
          cacheCreationInputTokens:
            final.usage.cache_creation_input_tokens ?? undefined,
          cacheReadInputTokens: final.usage.cache_read_input_tokens ?? undefined,
          latencyMs: durationMs,
        });
      } catch (err) {
        const m = err instanceof Error ? err.message : String(err);
        console.error(
          JSON.stringify({ event: "persist.assistant.error", message: m }),
        );
      }
    }

    send("done", {
      conversationId,
      stopReason: final.stop_reason,
      usage: {
        inputTokens: final.usage.input_tokens,
        outputTokens: final.usage.output_tokens,
        cacheReadInputTokens: final.usage.cache_read_input_tokens ?? 0,
        cacheCreationInputTokens: final.usage.cache_creation_input_tokens ?? 0,
      },
    });
    res.end();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    let status = "api_error";
    if (err instanceof Anthropic.RateLimitError) status = "rate_limited";
    else if (err instanceof Anthropic.AuthenticationError) status = "auth_error";
    else if (err instanceof Anthropic.BadRequestError) status = "bad_request";
    console.error(
      JSON.stringify({
        event: "chat.error",
        personaId: persona.id,
        model,
        status,
        message,
      }),
    );
    send("error", { status, message });
    res.end();
  }
}
