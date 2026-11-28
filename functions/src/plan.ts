import { HUMAN_NAME } from "./config.js";
import { containsSecret } from "./guards.js";

/** Le plan du projet : des tâches avec responsable et état, tenues à jour par Maestro (et modifiables par Admin). */

export const TASK_STATUSES = ["todo", "doing", "review", "done", "blocked"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export interface PlanTask {
  id: string;
  title: string;
  /** id d'un bot, ou "human" */
  owner: string;
  status: TaskStatus;
  branch: string | null;
  updatedAt: number;
}

export interface TaskDraft {
  title: string;
  owner: string;
  status: TaskStatus;
  branch: string | null;
}

export const MAX_TASKS = 40;
const MAX_DRAFTS_PER_CALL = 8;
const MAX_TITLE = 100;
const BRANCH_RE = /^[\w./-]{1,60}$/;

export const normTitle = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Tâches proposées par l'IA : on ne garde que ce qui est valide (propriétaire connu, état connu, pas de secret). */
export function parseTasks(raw: unknown, owners: string[]): TaskDraft[] {
  if (!Array.isArray(raw)) return [];
  const out: TaskDraft[] = [];
  for (const t of raw) {
    const o = (t ?? {}) as Record<string, unknown>;
    const title = typeof o.title === "string" ? o.title.trim().replace(/\s+/g, " ").slice(0, MAX_TITLE) : "";
    const owner = typeof o.owner === "string" ? o.owner : "";
    if (!title || containsSecret(title) || !owners.includes(owner)) continue;
    const status = TASK_STATUSES.includes(o.status as TaskStatus) ? (o.status as TaskStatus) : "todo";
    const branch = typeof o.branch === "string" && BRANCH_RE.test(o.branch.trim()) ? o.branch.trim() : null;
    out.push({ title, owner, status, branch });
    if (out.length === MAX_DRAFTS_PER_CALL) break;
  }
  return out;
}

export interface PlanOps {
  create: TaskDraft[];
  update: { id: string; patch: Partial<Pick<PlanTask, "owner" | "status" | "branch">> }[];
}

/**
 * Fusionne les tâches de l'IA dans le plan : même titre (sans accents ni ponctuation) = même tâche, mise à jour.
 * Une tâche terminée n'est jamais rouverte automatiquement (seul Admin peut la rouvrir) et le plan ne dépasse pas MAX_TASKS.
 */
export function mergeTasks(existing: PlanTask[], drafts: TaskDraft[]): PlanOps {
  const ops: PlanOps = { create: [], update: [] };
  const byTitle = new Map(existing.map((t) => [normTitle(t.title), t]));
  const seen = new Set<string>();
  let total = existing.length;
  for (const d of drafts) {
    const key = normTitle(d.title);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const current = byTitle.get(key);
    if (!current) {
      if (total >= MAX_TASKS) continue;
      ops.create.push(d);
      total += 1;
      continue;
    }
    if (current.status === "done" && d.status !== "done") continue;
    const patch: PlanOps["update"][number]["patch"] = {};
    if (d.status !== current.status) patch.status = d.status;
    if (d.owner !== current.owner) patch.owner = d.owner;
    if (d.branch && d.branch !== current.branch) patch.branch = d.branch;
    if (Object.keys(patch).length) ops.update.push({ id: current.id, patch });
  }
  return ops;
}

/** « Où on en est ? » : on répond avec le plan, sans solliciter de bot. */
export const isStatusRequest = (text: string) =>
  /(o[uù]\s+(en\s+)?(est|sommes|sont|on\s+en\s+est)|[ée]tat\s+(du|des)\s+(plan|projet|t[âa]ches)|avancement|point\s+d['’]avancement|\bstatut\s+du\s+projet)/i.test(text);

const LABELS: Record<TaskStatus, string> = { doing: "En cours", review: "En revue", todo: "À faire", blocked: "Bloquées", done: "Faites" };
const ORDER: TaskStatus[] = ["doing", "review", "todo", "blocked", "done"];

export function formatPlan(tasks: PlanTask[], names: Record<string, string>): string {
  if (tasks.length === 0) return "Le plan est vide pour l'instant. Donne-moi un objectif et je le découpe en tâches pour les bots.";
  const lines: string[] = [`Plan du projet : ${tasks.length} tâche${tasks.length > 1 ? "s" : ""}.`];
  for (const status of ORDER) {
    const group = tasks.filter((t) => t.status === status);
    if (!group.length) continue;
    lines.push(`${LABELS[status]} (${group.length}) :`);
    for (const t of group) lines.push(`• ${t.title} — ${t.owner === "human" ? HUMAN_NAME : (names[t.owner] ?? t.owner)}${t.branch ? ` · ${t.branch}` : ""}`);
  }
  return lines.join("\n").slice(0, 1500);
}
