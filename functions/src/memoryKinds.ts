import { HUMAN_NAME } from "./config.js";
/** Types de faits de la mémoire partagée. rule = règle durable · decision = décision validée · fact = fait · state = état. */
export const FACT_KINDS = ["rule", "decision", "fact", "state"] as const;
export type FactKind = (typeof FACT_KINDS)[number];

/**
 * Types qu'un bot peut déposer. `rule` et `decision` sont réservés à Admin (interface) ou à une carte validée :
 * une règle durable est lue par tous les bots à chaque tour, ce serait sinon un moyen de donner des ordres aux autres.
 */
export const BOT_FACT_KINDS: FactKind[] = ["fact", "state"];

export type CleanKind = { ok: true; kind: FactKind } | { ok: false; error: string };

export function cleanBotFactKind(raw: unknown): CleanKind {
  if (raw === undefined || raw === null || raw === "") return { ok: true, kind: "fact" };
  const kind = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if ((BOT_FACT_KINDS as string[]).includes(kind)) return { ok: true, kind: kind as FactKind };
  if (kind === "rule" || kind === "decision") {
    return { ok: false, error: `Le type « ${kind} » est réservé à ${HUMAN_NAME} (règle durable ou décision validée). Dépose un fait (« fact ») ou un état (« state »).` };
  }
  return { ok: false, error: `Type inconnu. Types permis pour un bot : ${BOT_FACT_KINDS.join(", ")}.` };
}
