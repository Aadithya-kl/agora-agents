import { describe, expect, it } from "vitest";
import { ORCHESTRATOR, botAgent } from "../data/agents";
import type { MemoryFact } from "../types";
import {
  ALL_AUTHORS,
  authorCategory,
  countByCategory,
  distinctSources,
  exportFileName,
  filterFacts,
  formatMemoryExport,
  sortFacts,
} from "./memoryLogic";

const AGENTS = [botAgent("atlas", { name: "Atlas", subtitle: "Meta · Muse", initials: "P" }), botAgent("ceo", { name: "CÉO", subtitle: "xAI", initials: "C" }), ORCHESTRATOR];

const fact = (patch: Partial<MemoryFact> = {}): MemoryFact => ({ id: "f1", text: "ACME en capitales", source: "Admin", ts: 100, ...patch });

const FACTS: MemoryFact[] = [
  fact({ id: "f1", text: "ACME en capitales", source: "Admin", ts: 100 }),
  fact({ id: "f2", text: "Décision : publier jeudi", source: "Admin (validé)", ts: 400 }),
  fact({ id: "f3", text: "Synthèse : échéance confirmée", source: "Maestro", ts: 300 }),
  fact({ id: "f4", text: "Réunion déplacée", source: "Atlas", ts: 200 }),
  fact({ id: "f5", text: "Budget revu", source: "Bot retiré", ts: 500 }),
];

describe("catégories d'auteur", () => {
  it("Admin et ses décisions validées, Maestro, les bots connus, les inconnus à part", () => {
    expect(authorCategory("Admin", AGENTS)).toBe("human");
    expect(authorCategory("Admin (validé)", AGENTS)).toBe("human");
    expect(authorCategory("Maestro", AGENTS)).toBe("orchestrator");
    expect(authorCategory("atlas", AGENTS)).toBe("bot");
    expect(authorCategory("CEO", AGENTS)).toBe("bot"); // accents et casse ignorés
    expect(authorCategory("Bot retiré", AGENTS)).toBe("other");
    expect(countByCategory(FACTS, AGENTS)).toEqual({ human: 2, orchestrator: 1, bot: 1, other: 1 });
  });

  it("auteurs présents, comptés et triés Admin, Maestro, bots, autres", () => {
    expect(distinctSources(FACTS, AGENTS).map((s) => [s.source, s.category, s.count])).toEqual([
      ["Admin", "human", 1],
      ["Admin (validé)", "human", 1],
      ["Maestro", "orchestrator", 1],
      ["Atlas", "bot", 1],
      ["Bot retiré", "other", 1],
    ]);
    expect(distinctSources([], AGENTS)).toEqual([]);
  });
});

describe("filtres", () => {
  it("recherche sans accents ni casse, tous les mots, sur le texte et l'auteur", () => {
    const byText = filterFacts(FACTS, AGENTS, { query: "echeance confirmee", category: ALL_AUTHORS, source: ALL_AUTHORS });
    expect(byText.map((f) => f.id)).toEqual(["f3"]);
    const byAuthor = filterFacts(FACTS, AGENTS, { query: "ATLAS", category: ALL_AUTHORS, source: ALL_AUTHORS });
    expect(byAuthor.map((f) => f.id)).toEqual(["f4"]);
  });

  it("filtre par catégorie et par auteur précis, combinables", () => {
    expect(filterFacts(FACTS, AGENTS, { query: "", category: "human", source: ALL_AUTHORS }).map((f) => f.id)).toEqual(["f1", "f2"]);
    expect(filterFacts(FACTS, AGENTS, { query: "", category: "bot", source: ALL_AUTHORS }).map((f) => f.id)).toEqual(["f4"]);
    expect(filterFacts(FACTS, AGENTS, { query: "", category: ALL_AUTHORS, source: "Admin (validé)" }).map((f) => f.id)).toEqual(["f2"]);
    expect(filterFacts(FACTS, AGENTS, { query: "intrOUVABLE", category: ALL_AUTHORS, source: ALL_AUTHORS })).toEqual([]);
  });
});

describe("tris", () => {
  it("récents, anciens, auteur ; la liste d'entrée n'est pas modifiée", () => {
    expect(sortFacts(FACTS, "recent").map((f) => f.id)).toEqual(["f5", "f2", "f3", "f4", "f1"]);
    expect(sortFacts(FACTS, "oldest").map((f) => f.id)).toEqual(["f1", "f4", "f3", "f2", "f5"]);
    expect(sortFacts(FACTS, "author").map((f) => f.id)).toEqual(["f1", "f2", "f4", "f5", "f3"]); // ordre alphabétique : Admin, Admin (validé), Atlas, Bot retiré, Maestro
    expect(FACTS[0].id).toBe("f1");
  });
});

describe("export", () => {
  it("Markdown lisible avec auteur et date, et nom de fichier sans accents", () => {
    const out = formatMemoryExport([fact({ text: "Ligne 1\nLigne 2", source: "Atlas", ts: 100 })], "Salon Général", 200);
    expect(out).toContain("# Mémoire partagée — #Salon Général");
    expect(out).toContain("- Ligne 1 Ligne 2 (déposé par Atlas,");
    expect(formatMemoryExport([], "test", 200)).toContain("Aucun fait à exporter.");
    expect(exportFileName("Salon Général !")).toBe("memoire-salon-general.md");
    expect(exportFileName("")).toBe("memoire-salon.md");
  });
});
