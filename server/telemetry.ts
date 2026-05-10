import type Anthropic from "@anthropic-ai/sdk";

interface CostEntry {
  personaId: string;
  model: string;
  stopReason: Anthropic.Message["stop_reason"];
  usage: Anthropic.Message["usage"];
  durationMs: number;
  turns: number;
}

export function logCost(entry: CostEntry): void {
  const u = entry.usage;
  console.log(
    JSON.stringify({
      event: "chat.cost",
      ts: new Date().toISOString(),
      personaId: entry.personaId,
      model: entry.model,
      stopReason: entry.stopReason,
      durationMs: entry.durationMs,
      turns: entry.turns,
      inputTokens: u.input_tokens,
      outputTokens: u.output_tokens,
      cacheReadInputTokens: u.cache_read_input_tokens ?? 0,
      cacheCreationInputTokens: u.cache_creation_input_tokens ?? 0,
    }),
  );
}
