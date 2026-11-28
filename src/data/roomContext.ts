import type { RoomContext } from "../types";

/** Contexte (fiche) d'un salon : objectif, règles, rôle de chaque bot dans CE salon. Reçu par chaque bot et par Maestro à chaque consigne. */
export const MAX_OBJECTIVE = 500;
export const MAX_RULES = 10;
export const MAX_RULE_LENGTH = 200;
export const MAX_ROLES = 20;
export const MAX_ROLE_LENGTH = 200;

export const emptyContext = (): RoomContext => ({ objective: "", rules: [], roles: {}, updatedAt: 0, updatedBy: "" });

export interface ContextInput {
  objective?: string;
  rules?: string[];
  roles?: Record<string, string>;
}

const oneLine = (s: unknown, max: number) => (typeof s === "string" ? s.trim().replace(/\s+/g, " ").slice(0, max) : "");

/**
 * Nettoie un contexte avant écriture : espaces réduits, longueurs bornées, règles et rôles vides retirés,
 * au plus MAX_RULES règles et MAX_ROLES rôles. `now` / `by` : horodatage et auteur de la modification.
 */
export function cleanContext(input: ContextInput, now: number, by: string): RoomContext {
  const rules = (Array.isArray(input.rules) ? input.rules : []).map((r) => oneLine(r, MAX_RULE_LENGTH)).filter(Boolean).slice(0, MAX_RULES);
  const roles: Record<string, string> = {};
  for (const [id, role] of Object.entries(input.roles ?? {})) {
    const text = oneLine(role, MAX_ROLE_LENGTH);
    if (id && text && Object.keys(roles).length < MAX_ROLES) roles[id] = text;
  }
  return { objective: oneLine(input.objective, MAX_OBJECTIVE), rules, roles, updatedAt: now, updatedBy: by };
}

/** Lit un contexte stocké (Firestore) sans rien supposer : champ absent ou abîmé = contexte vide. */
export function contextFromData(raw: unknown): RoomContext {
  const o = (raw ?? {}) as Record<string, unknown>;
  const base = cleanContext(
    { objective: o.objective as string, rules: Array.isArray(o.rules) ? (o.rules as string[]) : [], roles: typeof o.roles === "object" && o.roles ? (o.roles as Record<string, string>) : {} },
    Number(o.updatedAt) || 0,
    typeof o.updatedBy === "string" ? o.updatedBy : "",
  );
  return base;
}

export const isContextEmpty = (c: RoomContext) => !c.objective && c.rules.length === 0 && Object.keys(c.roles).length === 0;
