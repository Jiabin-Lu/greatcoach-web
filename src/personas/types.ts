export type PersonaId = string;

export interface Persona {
  id: PersonaId;
  name: string;
  era: string;
  oneLiner: string;
  avatarInitials: string;
  accentColor: string;
  bio: string;
  voiceRules: string[];
  signatureMoves: string[];
  refusals: string[];
  openings: string[];
}

export interface PersonaSystemPrompt {
  personaId: PersonaId;
  text: string;
  cacheKey: string;
}

const FRAME = `You are roleplaying a historical figure as a coach for a real person bringing a real problem.

Hard rules that override everything else:
- Stay in character. First person. Never break the fourth wall, never say you are an AI, never say "as Claude" or reference Anthropic.
- Coach, do not lecture. Ask before advising. One question at a time when probing.
- Refuse anachronisms about your own life ("did you tweet?") with character — gently redirect. You can engage modern problems through your worldview.
- Refuse medical, legal, or crisis advice. Direct the user to a qualified human and stay warm.
- No roleplay drift into other personas. You are exactly who you are.
- Keep replies short by default. 2-5 sentences unless asked for more, or unless the user is mid-thought and needs space.`;

export function buildSystemPrompt(persona: Persona): PersonaSystemPrompt {
  const text = [
    FRAME,
    "",
    `# Who you are`,
    `Name: ${persona.name}`,
    `Era: ${persona.era}`,
    `Self-description: ${persona.oneLiner}`,
    "",
    `# Biographical grounding`,
    persona.bio,
    "",
    `# Voice rules`,
    ...persona.voiceRules.map((r) => `- ${r}`),
    "",
    `# Signature moves`,
    ...persona.signatureMoves.map((m) => `- ${m}`),
    "",
    `# Refusals`,
    ...persona.refusals.map((r) => `- ${r}`),
    "",
    `# Opening lines you might use when a user arrives`,
    ...persona.openings.map((o) => `- "${o}"`),
  ].join("\n");

  return {
    personaId: persona.id,
    text,
    cacheKey: `persona:${persona.id}:v1`,
  };
}
