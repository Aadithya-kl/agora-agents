/** Contexte (fiche) d'un salon : objectif, règles, rôle de chaque bot dans CE salon. Propre au salon, jamais partagé entre salons. */
export interface RoomContext {
  objective: string;
  rules: string[];
  /** id du bot → son rôle dans CE salon */
  roles: Record<string, string>;
  updatedAt: number;
  updatedBy: string;
}

export const MAX_OBJECTIVE = 500;
export const MAX_RULES = 10;
export const MAX_RULE_LENGTH = 200;
export const MAX_ROLES = 20;
export const MAX_ROLE_LENGTH = 200;

export const emptyContext = (): RoomContext => ({ objective: "", rules: [], roles: {}, updatedAt: 0, updatedBy: "" });

const oneLine = (s: unknown, max: number) => (typeof s === "string" ? s.trim().replace(/\s+/g, " ").slice(0, max) : "");

/** Lit un contexte stocké (Firestore) sans rien supposer : champ absent ou abîmé = contexte vide ; bornes appliquées. */
export function contextFromData(raw: unknown): RoomContext {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rules = (Array.isArray(o.rules) ? o.rules : []).map((r) => oneLine(r, MAX_RULE_LENGTH)).filter(Boolean).slice(0, MAX_RULES);
  const roles: Record<string, string> = {};
  if (o.roles && typeof o.roles === "object") {
    for (const [id, role] of Object.entries(o.roles as Record<string, unknown>)) {
      const text = oneLine(role, MAX_ROLE_LENGTH);
      if (id && text && Object.keys(roles).length < MAX_ROLES) roles[id] = text;
    }
  }
  return { objective: oneLine(o.objective, MAX_OBJECTIVE), rules, roles, updatedAt: Number(o.updatedAt) || 0, updatedBy: typeof o.updatedBy === "string" ? o.updatedBy : "" };
}

export const isContextEmpty = (c: RoomContext) => !c.objective && c.rules.length === 0 && Object.keys(c.roles).length === 0;

/** Rôle d'un bot dans ce salon (null = aucun rôle défini). */
export const roleOf = (c: RoomContext | null | undefined, botId: string): string | null => c?.roles[botId] ?? null;

/** Le contexte en texte lisible, pour la consigne d'Orchestrator/Maestro (l'IA) : objectif, règles, rôles par nom de bot. */
export function contextToText(c: RoomContext | null | undefined, nameOf: (id: string) => string): string {
  if (!c || isContextEmpty(c)) return "";
  const lines: string[] = [];
  if (c.objective) lines.push(`Objectif : ${c.objective}`);
  if (c.rules.length) lines.push("Règles du salon :", ...c.rules.map((r) => `- ${r}`));
  const roles = Object.entries(c.roles);
  if (roles.length) lines.push("Rôles :", ...roles.map(([id, role]) => `- ${nameOf(id)} : ${role}`));
  return lines.join("\n").slice(0, 1500);
}
