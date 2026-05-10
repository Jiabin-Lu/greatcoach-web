import { getServiceClient, persistenceConfigured } from "./db.js";

export interface MessageInsert {
  conversationId: string;
  role: "system" | "user" | "assistant";
  content: string;
  inputTokens?: number;
  outputTokens?: number;
  cacheCreationInputTokens?: number;
  cacheReadInputTokens?: number;
  latencyMs?: number;
}

export async function ensureConversationOwned(
  conversationId: string,
  userId: string,
): Promise<boolean> {
  if (!persistenceConfigured()) return true;
  const { data, error } = await getServiceClient()
    .from("conversations")
    .select("id, user_id")
    .eq("id", conversationId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return false;
  return data.user_id === userId;
}

export async function getOrCreateConversation(args: {
  userId: string;
  conversationId?: string;
  personaId: string;
}): Promise<string | null> {
  if (!persistenceConfigured()) return null;
  const supabase = getServiceClient();

  if (args.conversationId) {
    const owned = await ensureConversationOwned(args.conversationId, args.userId);
    if (!owned) {
      throw Object.assign(new Error("Conversation not found"), { status: 404 });
    }
    return args.conversationId;
  }

  const { data, error } = await supabase
    .from("conversations")
    .insert({ user_id: args.userId, persona_id: args.personaId })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

export async function insertMessage(m: MessageInsert): Promise<void> {
  if (!persistenceConfigured()) return;
  const { error } = await getServiceClient()
    .from("messages")
    .insert({
      conversation_id: m.conversationId,
      role: m.role,
      content: m.content,
      input_tokens: m.inputTokens ?? null,
      output_tokens: m.outputTokens ?? null,
      cache_creation_input_tokens: m.cacheCreationInputTokens ?? null,
      cache_read_input_tokens: m.cacheReadInputTokens ?? null,
      latency_ms: m.latencyMs ?? null,
    });
  if (error) throw error;
}
