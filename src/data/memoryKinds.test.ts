import { describe, expect, it } from "vitest";
import { BOT_FACT_KINDS, KIND_LABEL, kindOf, memoryStats } from "./memoryKinds";
import type { MemoryFact } from "../types";

const f = (over: Partial<MemoryFact>): MemoryFact => ({ id: "x", text: "Un fait", source: "Atlas", ts: 1, ...over });

describe("types de faits de la mémoire", () => {
  it("le type explicite l'emporte ; les anciens faits sont déduits sans inventer de règle", () => {
    expect(kindOf(f({ kind: "rule" }))).toBe("rule");
    expect(kindOf(f({ text: "Décision : publier jeudi", source: "Admin (validé)" }))).toBe("decision");
    expect(kindOf(f({ text: "Synthèse : le plan avance", source: "Orchestrator" }))).toBe("state");
    expect(kindOf(f({ text: "Maestro est de retour", source: "Maestro" }))).toBe("state");
    expect(kindOf(f({ text: "ACME s'écrit en capitales", source: "Atlas" }))).toBe("fact"); // jamais « règle » par déduction
    expect(kindOf(f({ kind: "bidon" as never }))).toBe("fact");
  });

  it("libellés du design et types permis aux bots (règle et décision réservées à Admin)", () => {
    expect(KIND_LABEL).toEqual({ rule: "Règle durable", decision: "Décision", fact: "Fait", state: "État" });
    expect(BOT_FACT_KINDS).toEqual(["fact", "state"]);
  });

  it("compteurs : faits, décisions, règles durables, états", () => {
    const stats = memoryStats([
      f({ kind: "rule" }),
      f({ kind: "rule" }),
      f({ text: "Décision : A" }),
      f({ kind: "decision" }),
      f({ kind: "decision" }),
      f({ text: "Synthèse : B" }),
      f({}),
    ]);
    expect(stats).toEqual({ total: 7, decisions: 3, rules: 2, states: 1, facts: 1 });
    expect(memoryStats([])).toEqual({ total: 0, decisions: 0, rules: 0, states: 0, facts: 0 });
  });
});
