import type { Request, Response } from "express";
import Anthropic from "@anthropic-ai/sdk";
import { buildSystemPrompt, getPersona } from "../src/personas/index.js";
import { logCost } from "./telemetry.js";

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

export async function chatHandler(req: Request, res: Response): Promise<void> {
  const body = (req.body ?? {}) as ChatBody;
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

  send("ready", { personaId: persona.id, model });

  const startedAt = Date.now();
  const client = getClient();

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

    send("done", {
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
