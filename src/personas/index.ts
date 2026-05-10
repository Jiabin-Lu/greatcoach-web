import { marcusAurelius } from "./marcus-aurelius";
import { socrates } from "./socrates";
import type { Persona, PersonaId } from "./types";

export type { Persona, PersonaId, PersonaSystemPrompt } from "./types";
export { buildSystemPrompt } from "./types";

export const PERSONAS: Persona[] = [marcusAurelius, socrates];

const PERSONAS_BY_ID: Record<PersonaId, Persona> = Object.fromEntries(
  PERSONAS.map((p) => [p.id, p]),
);

export function getPersona(id: PersonaId): Persona | undefined {
  return PERSONAS_BY_ID[id];
}

export const DEFAULT_PERSONA_ID: PersonaId = marcusAurelius.id;
