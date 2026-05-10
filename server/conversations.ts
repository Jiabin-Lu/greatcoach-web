import type { Request, Response } from "express";
import { getServiceClient, persistenceConfigured } from "./db.js";
import { ensureConversationOwned } from "./persistence.js";

function requireUser(req: Request, res: Response): string | null {
  const userId = req.auth?.userId;
  if (!userId) {
    res.status(401).json({ error: "Not authenticated" });
    return null;
  }
  return userId;
}

function requirePersistence(res: Response): boolean {
  if (!persistenceConfigured()) {
    res.status(503).json({ error: "Persistence not configured" });
    return false;
  }
  return true;
}

export async function conversationsListHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const userId = requireUser(req, res);
  if (!userId) return;
  if (!requirePersistence(res)) return;

  const { data, error } = await getServiceClient()
    .from("conversations")
    .select("id, persona_id, started_at, title")
    .eq("user_id", userId)
    .order("started_at", { ascending: false });
  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }
  res.json({ conversations: data ?? [] });
}

export async function conversationsCreateHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const userId = requireUser(req, res);
  if (!userId) return;
  if (!requirePersistence(res)) return;

  const personaId =
    typeof req.body?.personaId === "string" ? req.body.personaId.trim() : "";
  if (!personaId) {
    res.status(400).json({ error: "personaId required" });
    return;
  }
  const title =
    typeof req.body?.title === "string" && req.body.title.trim().length > 0
      ? req.body.title.trim()
      : null;

  const { data, error } = await getServiceClient()
    .from("conversations")
    .insert({ user_id: userId, persona_id: personaId, title })
    .select("id, persona_id, started_at, title")
    .single();
  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }
  res.json({ conversation: data });
}

export async function messagesListHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const userId = requireUser(req, res);
  if (!userId) return;
  if (!requirePersistence(res)) return;

  const rawId = req.params.id;
  const conversationId = Array.isArray(rawId) ? rawId[0] : rawId;
  if (!conversationId) {
    res.status(400).json({ error: "id required" });
    return;
  }

  const owned = await ensureConversationOwned(conversationId, userId);
  if (!owned) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const { data, error } = await getServiceClient()
    .from("messages")
    .select(
      "id, conversation_id, role, content, created_at, input_tokens, output_tokens, cache_creation_input_tokens, cache_read_input_tokens, latency_ms",
    )
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }
  res.json({ messages: data ?? [] });
}
