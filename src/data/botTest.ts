import { AGENT_NAME } from "../config";
import type { Message } from "../types";

/** Au-delà, un bot qui n'a pas répondu est déclaré muet (le chien de garde de Maestro rend la main à 90 s). */
export const TEST_TIMEOUT_MS = 100_000;
/** Tolérance entre l'horloge du navigateur et celle du serveur. */
const CLOCK_SKEW_MS = 3_000;

export const testMessage = (botName: string) => `@${botName} Test de connexion : réponds seulement « ok ».`;

export type TestResult =
  | { state: "waiting" }
  | { state: "ok"; seconds: number }
  /** Maestro a répondu à la place : bot hors ligne, muet… (on affiche sa raison telle quelle) */
  | { state: "failed"; reason: string }
  | { state: "timeout" };

/** Où en est le test lancé à `startedAt` pour ce bot ? Lit uniquement le fil du salon. */
export function evaluateTest(messages: Message[], botId: string, botName: string, startedAt: number, now: number): TestResult {
  const since = messages.filter((m) => m.ts >= startedAt - CLOCK_SKEW_MS);
  const answer = since.find((m) => m.authorId === botId && m.kind === "text");
  if (answer) return { state: "ok", seconds: Math.max(0, Math.round((answer.ts - startedAt) / 1000)) };
  const note = since.find((m) => m.authorId === "orchestrator" && m.kind === "system" && m.text.includes(botName) && /hors ligne|n'a pas répondu/.test(m.text));
  if (note) return { state: "failed", reason: note.text.replace(`${AGENT_NAME} · `, "") };
  return now - startedAt > TEST_TIMEOUT_MS ? { state: "timeout" } : { state: "waiting" };
}
