import { httpsCallable } from "firebase/functions";
import { functions } from "../firebase";

const rename = httpsCallable<{ botId: string; name: string; subtitle?: string }, { botId: string; name: string }>(functions, "renameBot");
const remove = httpsCallable<{ botId: string }, { ok: boolean }>(functions, "removeBot");
const rest = httpsCallable<{ botId: string; until: number | null; reason?: string }, { ok: boolean }>(functions, "setBotRest");

/** Renomme un de tes bots : même identifiant, donc même historique. Lève une erreur lisible (nom pris, réservé…). */
export async function renameBot(botId: string, name: string, subtitle?: string): Promise<void> {
  await rename({ botId, name, subtitle });
}

/** Retire un de tes bots : il est déconnecté tout de suite (ses jetons sont supprimés). */
export async function removeBot(botId: string): Promise<void> {
  await remove({ botId });
}

/** Met un de tes bots en repos jusqu'à `until` (ms epoch), ou le réveille avec `until = null`. */
export async function setBotRest(botId: string, until: number | null, reason?: string): Promise<void> {
  await rest({ botId, until, ...(reason ? { reason } : {}) });
}

const wake = httpsCallable<{ botId: string; action: "start" | "stop" }, { ok: boolean; requestedAt: number }>(functions, "requestWake");
const launcherToken = httpsCallable<Record<string, never>, { token: string; url: string }>(functions, "createLauncherToken");

/**
 * Réveille (`start`) ou endort (`stop`) un de tes bots : la demande est déposée sur sa fiche (`agent.wake`) et le lanceur
 * installé sur ta machine démarre ou arrête sa session. Réveiller lève aussi son repos.
 */
export async function requestBotWake(botId: string, action: "start" | "stop"): Promise<void> {
  await wake({ botId, action });
}

/** Crée (ou remplace) le jeton du lanceur local ; à montrer une seule fois, jamais à stocker dans le salon. */
export async function createLauncherToken(): Promise<{ token: string; url: string }> {
  return (await launcherToken({})).data;
}
