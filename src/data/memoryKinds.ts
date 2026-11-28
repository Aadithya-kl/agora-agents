import { AGENT_NAME } from "../config";
import type { MemoryFact, MemoryFactKind } from "../types";

/** Types de faits de la mémoire partagée (design v2, écran Mémoire). */
export const FACT_KINDS: MemoryFactKind[] = ["rule", "decision", "fact", "state"];

export const KIND_LABEL: Record<MemoryFactKind, string> = {
  rule: "Règle durable",
  decision: "Décision",
  fact: "Fait",
  state: "État",
};

/**
 * Types qu'un bot peut déposer lui-même. `rule` et `decision` sont réservés à Admin (interface) ou à une carte validée :
 * une règle durable est lue par tous les bots à chaque tour, ce serait sinon un moyen de donner des ordres aux autres.
 */
export const BOT_FACT_KINDS: MemoryFactKind[] = ["fact", "state"];

/**
 * Type d'un fait. Les faits récents le portent (`kind`) ; pour les anciens, on le déduit sans jamais inventer une règle :
 * « Décision : … » (carte validée) → décision ; « Synthèse : … » ou déposé par Maestro/Orchestrator → état ; sinon fait.
 */
export function kindOf(fact: Pick<MemoryFact, "kind" | "text" | "source">): MemoryFactKind {
  if (fact.kind && FACT_KINDS.includes(fact.kind)) return fact.kind;
  if (/^décision\s*:/i.test(fact.text.trim())) return "decision";
  if (/^synthèse\s*:/i.test(fact.text.trim()) || [AGENT_NAME.toLowerCase(), "orchestrator"].includes(fact.source.trim().toLowerCase())) return "state";
  return "fact";
}

export interface MemoryStats {
  total: number;
  decisions: number;
  rules: number;
  states: number;
  facts: number;
}

/** Compteurs de la carte « Cette mémoire » : « 14 faits déposés · 3 décisions · 2 règles durables ». */
export function memoryStats(facts: MemoryFact[]): MemoryStats {
  const stats: MemoryStats = { total: facts.length, decisions: 0, rules: 0, states: 0, facts: 0 };
  for (const f of facts) {
    const k = kindOf(f);
    if (k === "decision") stats.decisions += 1;
    else if (k === "rule") stats.rules += 1;
    else if (k === "state") stats.states += 1;
    else stats.facts += 1;
  }
  return stats;
}
