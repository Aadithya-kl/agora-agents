/** État de Maestro (IA), stocké dans presence/orchestrator et affiché dans le salon. Logique pure, testée. */
export interface OrchestratorHealth {
  /** Dernier appel réussi à l'IA (ms) */
  lastSeen?: number;
  /** Dernière erreur (ms) et son message court */
  lastError?: number;
  error?: string;
}

/** Champs à fusionner dans presence/orchestrator. On garde l'ancienne erreur après un succès : l'interface compare les deux dates. */
export function healthPatch(ok: boolean, now: number, error?: string): OrchestratorHealth {
  return ok ? { lastSeen: now } : { lastError: now, error: (error ?? "erreur inconnue").slice(0, 200) };
}
