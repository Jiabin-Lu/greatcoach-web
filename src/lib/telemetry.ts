import type { MessageRole, MessageTelemetry } from "./conversations";

// Structured telemetry for messages. NEVER include `content`, persona prompts,
// or PII. Only token counts, latency, and opaque ids.
export interface MessageTelemetryEvent extends MessageTelemetry {
  event: "message";
  conversation_id: string;
  persona_id: string;
  role: MessageRole;
  user_id_hash: string;
  ts: string;
}

async function hashUserId(userId: string): Promise<string> {
  if (typeof crypto?.subtle?.digest === "function") {
    const buf = new TextEncoder().encode(userId);
    const digest = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(digest))
      .slice(0, 8)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Fallback: short, non-reversible-enough fingerprint for log correlation only.
  let h = 0;
  for (let i = 0; i < userId.length; i++) h = (h * 31 + userId.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16);
}

export async function logMessageTelemetry(args: {
  userId: string;
  conversationId: string;
  personaId: string;
  role: MessageRole;
  telemetry?: MessageTelemetry;
}): Promise<void> {
  const event: MessageTelemetryEvent = {
    event: "message",
    conversation_id: args.conversationId,
    persona_id: args.personaId,
    role: args.role,
    user_id_hash: await hashUserId(args.userId),
    ts: new Date().toISOString(),
    ...(args.telemetry ?? {}),
  };
  // eslint-disable-next-line no-console
  console.info(JSON.stringify(event));
}
