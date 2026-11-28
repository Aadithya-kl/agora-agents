import { describe, expect, it } from "vitest";
import { ORCHESTRATOR, botAgent } from "../data/agents";
import type { RoomContext, Task } from "../types";
import { avancement, draftErrors, draftToInput, parseRules, rulesToText, updatedLabel } from "./contextLogic";

const muse = botAgent("muse", { name: "muse Code", subtitle: "Meta · Muse" });
const atlas = botAgent("atlas", { name: "Atlas", subtitle: "Meta · Muse" });
const agents = [atlas, muse, ORCHESTRATOR];
const NOW = new Date("2026-11-22T14:00:00").getTime();

const task = (patch: Partial<Task>): Task => ({ id: "t", title: "Tâche", owner: "muse", status: "todo", branch: null, updatedAt: NOW, ...patch });

describe("état d'avancement : les 5 états sont regroupés comme la maquette", () => {
  it("En cours, En attente (revue et bloquée), À faire ; les terminées sont comptées à part", () => {
    const { rows, doneCount } = avancement(
      [
        task({ id: "a", title: "À démarrer", status: "todo", updatedAt: NOW - 10 }),
        task({ id: "b", title: "Finie", status: "done", updatedAt: NOW - 5 }),
        task({ id: "c", title: "En relecture", status: "review", owner: "atlas", branch: "muse/finitions", updatedAt: NOW - 20 }),
        task({ id: "d", title: "En chantier", status: "doing", updatedAt: NOW - 30 }),
        task({ id: "e", title: "Coinçée", status: "blocked", owner: "human", updatedAt: NOW - 1 }),
      ],
      agents,
    );
    expect(rows.map((r) => [r.title, r.pill.label])).toEqual([
      ["En chantier", "En cours"],
      ["Coinçée", "En attente"],
      ["En relecture", "En attente"],
      ["À démarrer", "À faire"],
    ]);
    expect(rows[2].sub).toBe("Atlas · muse/finitions");
    expect(rows[1].sub).toBe("Admin");
    expect(doneCount).toBe(1);
  });

  it("aucune tâche : liste vide, zéro terminée", () => {
    expect(avancement([], agents)).toEqual({ rows: [], doneCount: 0 });
  });
});

describe("dernière modification", () => {
  const ctx = (patch: Partial<RoomContext>): RoomContext => ({ objective: "", rules: [], roles: {}, updatedAt: 0, updatedBy: "", ...patch });

  it("aujourd'hui, hier, ou date complète ; auteur humain nommé Admin", () => {
    const today = new Date("2026-11-22T13:12:00").getTime();
    expect(updatedLabel(ctx({ updatedAt: today, updatedBy: "human" }), agents, NOW)).toBe("Dernière modification : Admin, aujourd'hui à 13:12.");
    const yesterday = new Date("2026-11-21T09:05:00").getTime();
    expect(updatedLabel(ctx({ updatedAt: yesterday, updatedBy: "muse" }), agents, NOW)).toBe("Dernière modification : muse Code, hier à 09:05.");
    const older = new Date("2026-11-12T18:30:00").getTime();
    expect(updatedLabel(ctx({ updatedAt: older, updatedBy: "human" }), agents, NOW)).toMatch(/^Dernière modification : Admin, le 12 nov\. 2026 à 18:30\.$/);
  });

  it("jamais modifié : rien à afficher", () => {
    expect(updatedLabel(ctx({}), agents, NOW)).toBeNull();
  });
});

describe("brouillon d'édition", () => {
  it("règles : une par ligne, lignes vides retirées", () => {
    expect(parseRules(" Règle un \n\nRègle deux\n  ")).toEqual(["Règle un", "Règle deux"]);
    expect(rulesToText(["Règle un", "Règle deux"])).toBe("Règle un\nRègle deux");
  });

  it("le brouillon devient une entrée propre : rôles vides et bots inconnus écartés", () => {
    expect(draftToInput({ objective: "  Objectif  ", rulesText: "R1\nR2", roles: { muse: "  Coder  ", atlas: " ", inconnu: "X" } }, agents)).toEqual({
      objective: "Objectif",
      rules: ["R1", "R2"],
      roles: { muse: "Coder" },
    });
  });

  it("les dépassements sont signalés au lieu d'être tronqués en silence", () => {
    const eleven = Array.from({ length: 11 }, (_, i) => `Règle ${i}`).join("\n");
    expect(draftErrors({ objective: "", rulesText: eleven, roles: {} })).toEqual(["10 règles au maximum (11 saisies)."]);
    expect(draftErrors({ objective: "", rulesText: "x".repeat(201), roles: {} })).toEqual(["Chaque règle fait 200 caractères au maximum."]);
    expect(draftErrors({ objective: "x".repeat(501), rulesText: "", roles: {} })).toEqual(["L'objectif fait 500 caractères au maximum."]);
    expect(draftErrors({ objective: "", rulesText: "", roles: { muse: "x".repeat(201) } })).toEqual(["Chaque rôle fait 200 caractères au maximum."]);
  });
});
