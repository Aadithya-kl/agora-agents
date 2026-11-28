import type { Skill } from "../types";

export const MAX_SKILL_NAME = 60;
export const MAX_SKILL_DESCRIPTION = 500;

export interface SkillInput {
  name: string;
  description?: string;
  /** id de l'agent propriétaire ("human" pour Admin) */
  owner: string;
}

/** Nettoie une skill avant écriture : espaces, longueurs. Retourne null si le nom est vide. */
export function cleanSkill(input: SkillInput): Omit<Skill, "id" | "ts"> | null {
  const name = input.name.trim().replace(/\s+/g, " ").slice(0, MAX_SKILL_NAME);
  if (!name || !input.owner) return null;
  return { name, description: (input.description ?? "").trim().slice(0, MAX_SKILL_DESCRIPTION), owner: input.owner };
}
