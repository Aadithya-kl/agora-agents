import { ACTIVITY_TTL_MS, PRESENCE_WINDOW_MS, restOf } from "../data/presence";
import type { Agent, RoomState, WakeInfo } from "../types";

/** Au-delà, une demande « requested » sans réponse veut dire que le lanceur ne tourne pas sur la machine. */
export const WAKE_STALE_MS = 15_000;
export const LAUNCHER_COMMAND = "node tools/launcher/salon-launcher.mjs";

export interface WakeLabel {
  tone: "pending" | "ok" | "failed" | "stale";
  label: string;
  /** Commande à lancer sur la machine (uniquement quand le lanceur semble arrêté). */
  command?: string;
}

const pendingLabel = (w: WakeInfo) => (w.action === "start" ? "Réveil demandé…" : "Mise en veille demandée…");

/** L'état de la dernière demande, en clair pour Admin. null = aucune demande, rien à afficher. */
export function wakeLabel(wake: WakeInfo | null | undefined, now: number): WakeLabel | null {
  if (!wake) return null;
  if (wake.state === "started") return { tone: "ok", label: "Session lancée" };
  if (wake.state === "stopped") return { tone: "ok", label: "Session arrêtée" };
  if (wake.state === "failed") return { tone: "failed", label: `Échec : ${wake.error?.trim() || "raison inconnue"}` };
  if (now - wake.requestedAt > WAKE_STALE_MS) {
    return { tone: "stale", label: "Le lanceur n'est pas lancé sur ta machine", command: LAUNCHER_COMMAND };
  }
  return { tone: "pending", label: pendingLabel(wake) };
}

export interface WakeButtonAction {
  /** start/stop = demande au lanceur (`requestBotWake`) ; lift-rest = lever le repos d'une session déjà vivante (`setBotRest`). */
  action: "start" | "stop" | "lift-rest";
  label: string;
  /** Vrai pendant qu'une demande attend la réponse du lanceur : pas de double clic. */
  disabled: boolean;
}

/** La session du bot vit-elle en ce moment ? Même règle que `agentStatus` pour un bot MCP, sans le masque du repos. */
function sessionAlive(agent: Agent, presence: RoomState["presence"], now: number): boolean {
  const p = presence[agent.id];
  if (!p) return false;
  const working = !!p.activity && now - p.activity.ts < ACTIVITY_TTL_MS;
  return now - p.lastSeen < PRESENCE_WINDOW_MS || working;
}

/**
 * Le bouton à montrer pour un bot, ou null (Maestro tourne côté serveur).
 * En repos avec session vivante : lever le repos seulement — relancer une session ferait doublon.
 * En repos sans session : réveiller (le serveur lève aussi le repos).
 */
export function wakeAction(agent: Agent, presence: RoomState["presence"], now: number): WakeButtonAction | null {
  if (agent.mode !== "mcp") return null;
  const wake = agent.wake;
  if (wake?.state === "requested") return { action: wake.action, label: pendingLabel(wake), disabled: true };
  const alive = sessionAlive(agent, presence, now);
  if (restOf(agent, now)) {
    return alive ? { action: "lift-rest", label: "Lever le repos", disabled: false } : { action: "start", label: "Réveiller", disabled: false };
  }
  return alive ? { action: "stop", label: "Mettre en veille", disabled: false } : { action: "start", label: "Réveiller", disabled: false };
}

/**
 * Exemple de `~/.salon-launcher.json` avec les vrais identifiants des bots connectés.
 * Le jeton reste un marqueur à remplacer : jamais le vrai dans cet exemple copiable.
 */
export function launcherConfigExample(bots: { id: string }[], url: string): string {
  const entry = () => ({ cwd: "/chemin/du/projet", command: ["claude", "-p", "Boucle sur next_turn du serveur salon et réponds avec post à chaque tour."] });
  const list = bots.length > 0 ? bots : [{ id: "identifiant-du-bot" }];
  return JSON.stringify(
    {
      url,
      token: "sal_COLLE_ICI_LE_JETON_DU_LANCEUR",
      bots: Object.fromEntries(list.map((b) => [b.id, entry()])),
    },
    null,
    2,
  );
}
