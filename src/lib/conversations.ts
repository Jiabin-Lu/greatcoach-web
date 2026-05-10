import { getSupabase } from "./supabase";

export interface Conversation {
  id: string;
  user_id: string;
  persona_id: string;
  started_at: string;
  title: string | null;
}

export type MessageRole = "system" | "user" | "assistant";

export interface Message {
  id: string;
  conversation_id: string;
  role: MessageRole;
  content: string;
  created_at: string;
  input_tokens: number | null;
  output_tokens: number | null;
  cache_creation_input_tokens: number | null;
  cache_read_input_tokens: number | null;
  latency_ms: number | null;
}

export interface MessageTelemetry {
  input_tokens?: number;
  output_tokens?: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
  latency_ms?: number;
}

export async function listConversations(): Promise<Conversation[]> {
  const { data, error } = await getSupabase()
    .from("conversations")
    .select("*")
    .order("started_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function createConversation(
  personaId: string,
  title?: string,
): Promise<Conversation> {
  const supabase = getSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (!userId) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("conversations")
    .insert({ user_id: userId, persona_id: personaId, title: title ?? null })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function listMessages(conversationId: string): Promise<Message[]> {
  const { data, error } = await getSupabase()
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function appendMessage(
  conversationId: string,
  role: MessageRole,
  content: string,
  telemetry: MessageTelemetry = {},
): Promise<Message> {
  const { data, error } = await getSupabase()
    .from("messages")
    .insert({
      conversation_id: conversationId,
      role,
      content,
      input_tokens: telemetry.input_tokens ?? null,
      output_tokens: telemetry.output_tokens ?? null,
      cache_creation_input_tokens: telemetry.cache_creation_input_tokens ?? null,
      cache_read_input_tokens: telemetry.cache_read_input_tokens ?? null,
      latency_ms: telemetry.latency_ms ?? null,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}
