import { HUMAN_NAME } from "../config";
import { ownerName } from "../data/plan";
import { MAX_OBJECTIVE, MAX_ROLE_LENGTH, MAX_RULES, MAX_RULE_LENGTH, type ContextInput } from "../data/roomContext";
import type { Agent, RoomContext, Task, TaskStatus } from "../types";

/** État d'avancement (design v2, écran 2) : les 5 états des tâches regroupés en En cours / En attente / À faire. */
export type AvancementTone = "doing" | "waiting" | "todo";

export interface AvancementRow {
  id: string;
  title: string;
  /** Responsable, et sa branche si la tâche en porte une : les seules précisions que la donnée contient. */
  sub: string;
  pill: { tone: AvancementTone; label: string };
}

const AVANCEMENT: Partial<Record<TaskStatus, { tone: AvancementTone; label: string; order: number }>> = {
  doing: { tone: "doing", label: "En cours", order: 0 },
  review: { tone: "waiting", label: "En attente", order: 1 },
  blocked: { tone: "waiting", label: "En attente", order: 1 },
  todo: { tone: "todo", label: "À faire", order: 2 },
};

/** Tâches non terminées, En cours d'abord, plus récentes d'abord à groupe égal ; les terminées sont comptées à part. */
export function avancement(tasks: Task[], agents: Agent[]): { rows: AvancementRow[]; doneCount: number } {
  const rows = tasks
    .filter((t) => AVANCEMENT[t.status])
    .sort((a, b) => AVANCEMENT[a.status]!.order - AVANCEMENT[b.status]!.order || b.updatedAt - a.updatedAt)
    .map((t) => ({
      id: t.id,
      title: t.title,
      sub: t.branch ? `${ownerName(t.owner, agents)} · ${t.branch}` : ownerName(t.owner, agents),
      pill: { tone: AVANCEMENT[t.status]!.tone, label: AVANCEMENT[t.status]!.label },
    }));
  return { rows, doneCount: tasks.filter((t) => t.status === "done").length };
}

const timeFmt = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" });

/** « Dernière modification : Admin, aujourd'hui à 13:12. » — null si la fiche n'a jamais été modifiée. */
export function updatedLabel(ctx: RoomContext, agents: Agent[], now: number): string | null {
  if (ctx.updatedAt <= 0) return null;
  const when = new Date(ctx.updatedAt);
  const at = timeFmt.format(when);
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(new Date(now)) - startOfDay(when)) / 86_400_000);
  const date = days === 0 ? `aujourd'hui à ${at}` : days === 1 ? `hier à ${at}` : `le ${dayFmt.format(when)} à ${at}`;
  const author = ctx.updatedBy === "human" ? HUMAN_NAME : ctx.updatedBy ? (agents.find((a) => a.id === ctx.updatedBy)?.name ?? ctx.updatedBy) : "";
  return author ? `Dernière modification : ${author}, ${date}.` : `Dernière modification : ${date}.`;
}

/** Brouillon du formulaire « Modifier le contexte » : les règles s'éditent une par ligne. */
export interface ContextDraft {
  objective: string;
  rulesText: string;
  roles: Record<string, string>;
}

export const rulesToText = (rules: string[]): string => rules.join("\n");
export const parseRules = (text: string): string[] => text.split("\n").map((r) => r.trim()).filter(Boolean);

/** Dépassements signalés à Admin : le nettoyage côté store tronquerait en silence, l'écran prévient avant. */
export function draftErrors(draft: ContextDraft): string[] {
  const errors: string[] = [];
  const rules = parseRules(draft.rulesText);
  if (draft.objective.trim().length > MAX_OBJECTIVE) errors.push(`L'objectif fait ${MAX_OBJECTIVE} caractères au maximum.`);
  if (rules.length > MAX_RULES) errors.push(`${MAX_RULES} règles au maximum (${rules.length} saisies).`);
  if (rules.some((r) => r.length > MAX_RULE_LENGTH)) errors.push(`Chaque règle fait ${MAX_RULE_LENGTH} caractères au maximum.`);
  if (Object.values(draft.roles).some((r) => r.trim().length > MAX_ROLE_LENGTH)) errors.push(`Chaque rôle fait ${MAX_ROLE_LENGTH} caractères au maximum.`);
  return errors;
}

/** Entrée prête pour `store.setRoomContext` : rôles vides retirés, bots inconnus écartés. */
export function draftToInput(draft: ContextDraft, agents: Agent[]): ContextInput {
  const roles: Record<string, string> = {};
  for (const a of agents) {
    const role = draft.roles[a.id]?.trim();
    if (role) roles[a.id] = role;
  }
  return { objective: draft.objective.trim(), rules: parseRules(draft.rulesText), roles };
}
