import { AiError, complete, type AiSettings } from "./ai.js";
import { MAX_TURNS_WITHOUT_HUMAN, type Brain, type BrainDecision, type BrainInput } from "./engine.js";
import { RETRY_NUDGE, buildRequest, parseDecision, shouldRetry, validateInput, type Decision } from "./decision.js";
import { recordOrchestratorHealth } from "./firestoreGateway.js";
import { consumeAiCall } from "./quota.js";

/** The orchestrator's brain, whatever the provider. The key stays on the server; each account has a daily quota. */
export function aiBrain(uid: string, settings: AiSettings, apiKey: string): Brain {
  return {
    async decide(raw: BrainInput): Promise<BrainDecision> {
      if (!(await consumeAiCall(uid))) throw new Error("plafond quotidien d'appels à l'IA atteint pour ce compte, reviens demain");
      const input = validateInput({ ...raw, maxTurns: MAX_TURNS_WITHOUT_HUMAN }); // `raw.plan`: the current project plan
      const ids = input.agents.map((a) => a.id);

      const ask = async (nudge?: string): Promise<Decision> => {
        try {
          return parseDecision(await complete(settings, apiKey, buildRequest(input, nudge)), ids);
        } catch (e) {
          // Never the raw error body in the room: it may contain account details.
          const message = e instanceof AiError ? e.message : "erreur inattendue de l'IA";
          console.error("IA:", message, e instanceof AiError ? e.detail : e);
          await recordOrchestratorHealth(uid, false, message);
          throw new Error(message);
        }
      };

      let decision = await ask();
      if (shouldRetry(input, decision)) {
        console.warn("L'IA n'a désigné personne pour une nouvelle demande, nouvel essai");
        decision = await ask(RETRY_NUDGE);
      }
      if (decision.invalid) await recordOrchestratorHealth(uid, false, `Réponse de l'IA inexploitable (${decision.reason})`);
      else await recordOrchestratorHealth(uid, true);
      return decision;
    },
  };
}
