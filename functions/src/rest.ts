import { containsSecret } from "./guards.js";

/**
 * Repos d'un bot : un état déclaré (par le bot lui-même ou par Admin), stocké sur sa fiche (`bots/{id}` :
 * `restUntil`, `restReason`). Pendant le repos, Maestro ne lui donne jamais la parole et le salon l'affiche
 * « en repos ». Le réveil est automatique : dès que l'heure de fin est passée, l'état ne compte plus
 * (aucune tâche planifiée ne le nettoie, chaque lecteur compare l'heure à l'instant présent).
 */

export interface RestState {
  /** Heure de fin du repos (ms epoch). */
  until: number;
  /** Pourquoi ce repos (« crédit épuisé », « pause »…) ; peut être vide. */
  reason: string;
}

/** Un repos ne peut pas dépasser une semaine : au-delà, c'est un retrait, pas un repos. */
export const MAX_REST_MS = 7 * 24 * 3600 * 1000;
export const MAX_REST_REASON = 80;

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** Le repos en cours d'un bot, lu depuis sa fiche ; null = pas de repos (ou repos déjà terminé). */
export function restFrom(raw: { restUntil?: unknown; restReason?: unknown } | null | undefined, now: number): RestState | null {
  const until = num(raw?.restUntil);
  if (!until || until <= now) return null;
  return { until, reason: typeof raw?.restReason === "string" ? raw.restReason : "" };
}

export type CleanRest = { ok: true; rest: RestState } | { ok: false; error: string };

/**
 * Valide une demande de repos : `until` (ms epoch ou date ISO) ou `minutes` à partir de maintenant.
 * La raison est nettoyée (espaces, longueur) et ne doit pas contenir de secret.
 */
export function cleanRestRequest(input: { until?: unknown; minutes?: unknown; reason?: unknown }, now: number): CleanRest {
  let until = 0;
  if (typeof input.until === "number") until = num(input.until);
  else if (typeof input.until === "string" && input.until.trim()) until = Date.parse(input.until) || 0;
  else if (typeof input.minutes === "number") until = now + Math.round(input.minutes) * 60_000;

  if (!until) return { ok: false, error: "Donne une heure de retour (`until`) ou une durée en minutes (`minutes`)." };
  if (until <= now) return { ok: false, error: "L'heure de retour est déjà passée : le repos serait terminé avant de commencer." };
  if (until - now > MAX_REST_MS) return { ok: false, error: "Repos trop long (une semaine maximum)." };

  const reason = typeof input.reason === "string" ? input.reason.trim().replace(/\s+/g, " ").slice(0, MAX_REST_REASON) : "";
  if (reason && containsSecret(reason)) return { ok: false, error: "Refusé : la raison ressemble à un secret." };
  return { ok: true, rest: { until, reason } };
}

const timeFmt = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const dayFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "numeric", timeZone: "Europe/Paris" });

/** « 15:10 » (heure de Paris). */
export const formatRestTime = (until: number) => timeFmt.format(new Date(until));

/** « jusqu'à 15:10 » ; un autre jour : « jusqu'au 24/11 à 15:10 ». */
export function formatRestLabel(until: number, now: number): string {
  const sameDay = dayFmt.format(new Date(until)) === dayFmt.format(new Date(now));
  return sameDay ? `jusqu'à ${formatRestTime(until)}` : `jusqu'au ${dayFmt.format(new Date(until))} à ${formatRestTime(until)}`;
}
