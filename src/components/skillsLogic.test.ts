import { describe, expect, it } from "vitest";
import { ORCHESTRATOR, botAgent } from "../data/agents";
import type { Skill } from "../types";
import {
  ALL_OWNERS,
  countByOwner,
  filterSkills,
  hasErrors,
  isKnownOwner,
  normalizeText,
  ownerLabel,
  ownerOptions,
  sortSkills,
  transferTargets,
  validateSkillDraft,
} from "./skillsLogic";

const AGENTS = [
  botAgent("atlas", { name: "Atlas", subtitle: "Meta · Muse", initials: "P" }),
  botAgent("ceo", { name: "CEO", subtitle: "xAI · Grok", initials: "C" }),
  ORCHESTRATOR,
];

const skill = (patch: Partial<Skill> = {}): Skill => ({
  id: "s1",
  name: "Rédiger une offre",
  description: "Préparer une proposition commerciale ACME",
  owner: "atlas",
  ts: 100,
  ...patch,
});

describe("propriétaires", () => {
  it("Admin d'abord, puis les bots du salon, sans doublon ; Maestro (animatrice) n'en détient pas", () => {
    expect(ownerOptions(AGENTS).map((o) => [o.id, o.label])).toEqual([
      ["human", "Admin"],
      ["atlas", "Atlas"],
      ["ceo", "CEO"],
    ]);
    expect(ownerOptions([])).toEqual([{ id: "human", label: "Admin" }]);
  });

  it("libellé : Admin pour human, nom de l'agent, identifiant brut si inconnu", () => {
    expect(ownerLabel("human", AGENTS)).toBe("Admin");
    expect(ownerLabel("ceo", AGENTS)).toBe("CEO");
    expect(ownerLabel("bot-parti", AGENTS)).toBe("bot-parti");
    expect(isKnownOwner("human", [])).toBe(true);
    expect(isKnownOwner("pirate", AGENTS)).toBe(false);
    expect(isKnownOwner("orchestrator", AGENTS)).toBe(false); // le serveur de Maestro ne détient pas de skills
  });

  it("cibles de transfert : tous les propriétaires connus sauf l'actuel", () => {
    expect(transferTargets(skill(), AGENTS).map((o) => o.id)).toEqual(["human", "ceo"]);
    expect(transferTargets(skill({ owner: "human" }), [])).toEqual([]);
  });

  it("comptes par propriétaire", () => {
    expect(countByOwner([skill(), skill({ id: "s2" }), skill({ id: "s3", owner: "human" })])).toEqual({ atlas: 2, human: 1 });
    expect(countByOwner([])).toEqual({});
  });
});

describe("validation d'un brouillon", () => {
  it("brouillon valide : aucune erreur", () => {
    const errors = validateSkillDraft({ name: "Relire un contrat", description: "", owner: "human" }, AGENTS, []);
    expect(errors).toEqual({});
    expect(hasErrors(errors)).toBe(false);
  });

  it("nom vide ou trop long, description trop longue : refusés avec un message en français", () => {
    expect(validateSkillDraft({ name: "   ", description: "", owner: "human" }, AGENTS, []).name).toContain("obligatoire");
    expect(validateSkillDraft({ name: "x".repeat(61), description: "", owner: "human" }, AGENTS, []).name).toContain("60");
    expect(validateSkillDraft({ name: "Ok", description: "x".repeat(501), owner: "human" }, AGENTS, []).description).toContain("500");
    // Aux bornes exactement : accepté (le store tronque au-delà, l'écran bloque avant).
    expect(validateSkillDraft({ name: "x".repeat(60), description: "x".repeat(500), owner: "human" }, AGENTS, [])).toEqual({});
  });

  it("propriétaire absent ou inconnu : refusé", () => {
    expect(validateSkillDraft({ name: "Ok", description: "", owner: "" }, AGENTS, []).owner).toBeDefined();
    expect(validateSkillDraft({ name: "Ok", description: "", owner: "pirate" }, AGENTS, []).owner).toBeDefined();
  });

  it("doublon : même nom (accents et casse ignorés) chez le même propriétaire ; autorisé chez un autre ou en modification de soi-même", () => {
    const existing = [skill()];
    expect(validateSkillDraft({ name: "rediger une OFFRE", description: "", owner: "atlas" }, AGENTS, existing).name).toContain("déjà");
    expect(validateSkillDraft({ name: "Rédiger une offre", description: "", owner: "ceo" }, AGENTS, existing)).toEqual({});
    expect(validateSkillDraft({ name: "Rédiger une offre", description: "v2", owner: "atlas" }, AGENTS, existing, "s1")).toEqual({});
  });
});

describe("filtres et recherche", () => {
  const skills = [
    skill(),
    skill({ id: "s2", name: "Maquette mobile", description: "Écrans du salon", owner: "ceo", ts: 300 }),
    skill({ id: "s3", name: "Veille", description: "", owner: "human", ts: 200 }),
  ];

  it("sans filtre : tout, dans l'ordre reçu, sans muter la liste", () => {
    const before = [...skills];
    expect(filterSkills(skills, AGENTS, { query: "", owner: ALL_OWNERS })).toEqual(skills);
    expect(skills).toEqual(before);
  });

  it("filtre par propriétaire, y compris Admin", () => {
    expect(filterSkills(skills, AGENTS, { query: "", owner: "human" }).map((s) => s.id)).toEqual(["s3"]);
    expect(filterSkills(skills, AGENTS, { query: "", owner: "orchestrator" })).toEqual([]);
  });

  it("recherche insensible aux accents et à la casse, sur nom, description et propriétaire ; plusieurs mots = tous requis", () => {
    expect(filterSkills(skills, AGENTS, { query: "rediger", owner: ALL_OWNERS }).map((s) => s.id)).toEqual(["s1"]);
    expect(filterSkills(skills, AGENTS, { query: "ÉCRANS", owner: ALL_OWNERS }).map((s) => s.id)).toEqual(["s2"]);
    expect(filterSkills(skills, AGENTS, { query: "admin", owner: ALL_OWNERS }).map((s) => s.id)).toEqual(["s3"]);
    expect(filterSkills(skills, AGENTS, { query: "offre commerciale", owner: ALL_OWNERS }).map((s) => s.id)).toEqual(["s1"]);
    expect(filterSkills(skills, AGENTS, { query: "offre maquette", owner: ALL_OWNERS })).toEqual([]);
  });

  it("recherche et propriétaire se combinent", () => {
    expect(filterSkills(skills, AGENTS, { query: "offre", owner: "ceo" })).toEqual([]);
    expect(filterSkills(skills, AGENTS, { query: "offre", owner: "atlas" }).map((s) => s.id)).toEqual(["s1"]);
  });

  it("normalisation : accents, casse et espaces", () => {
    expect(normalizeText("  Rédiger   une ÖFFRE ")).toBe("rediger une offre");
  });
});

describe("tri", () => {
  const skills = [
    skill({ id: "s1", name: "Zèbre", owner: "ceo", ts: 100 }),
    skill({ id: "s2", name: "Alpha", owner: "atlas", ts: 300 }),
    skill({ id: "s3", name: "Milieu", owner: "ceo", ts: 200 }),
  ];

  it("récentes d'abord, A à Z, par propriétaire puis nom ; la liste d'entrée n'est pas mutée", () => {
    expect(sortSkills(skills, AGENTS, "recent").map((s) => s.id)).toEqual(["s2", "s3", "s1"]);
    expect(sortSkills(skills, AGENTS, "alpha").map((s) => s.id)).toEqual(["s2", "s3", "s1"]);
    expect(sortSkills(skills, AGENTS, "owner").map((s) => s.id)).toEqual(["s2", "s3", "s1"]); // Atlas puis CEO (Milieu, Zèbre)
    expect(skills.map((s) => s.id)).toEqual(["s1", "s2", "s3"]);
    expect(sortSkills([], AGENTS, "recent")).toEqual([]);
  });
});
