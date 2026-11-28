import { describe, expect, it } from "vitest";
import { cleanContext, contextFromData, emptyContext, isContextEmpty, MAX_OBJECTIVE, MAX_ROLES, MAX_RULES } from "./roomContext";

describe("contexte du salon", () => {
  it("nettoyage : espaces réduits, règles et rôles vides retirés, auteur et date enregistrés", () => {
    const c = cleanContext({ objective: "  Développer   le logiciel. ", rules: ["  Plan validé avant tout codage ", "", "   "], roles: { atlas: " Patron du salon ", muse: "   ", "": "x" } }, 1234, "human");
    expect(c).toEqual({ objective: "Développer le logiciel.", rules: ["Plan validé avant tout codage"], roles: { atlas: "Patron du salon" }, updatedAt: 1234, updatedBy: "human" });
  });

  it("bornes : objectif, nombre de règles et de rôles", () => {
    const c = cleanContext({ objective: "x".repeat(900), rules: Array.from({ length: 30 }, (_, i) => `règle ${i}`), roles: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`b${i}`, "rôle"])) }, 1, "human");
    expect(c.objective.length).toBe(MAX_OBJECTIVE);
    expect(c.rules.length).toBe(MAX_RULES);
    expect(Object.keys(c.roles).length).toBe(MAX_ROLES);
  });

  it("lecture d'un contexte stocké : champ absent ou abîmé = contexte vide, jamais d'erreur", () => {
    expect(contextFromData(undefined)).toEqual(emptyContext());
    expect(contextFromData("n'importe quoi")).toEqual(emptyContext());
    expect(contextFromData({ objective: 42, rules: "pas une liste", roles: null }).rules).toEqual([]);
    expect(contextFromData({ objective: "But", rules: ["R"], roles: { a: "b" }, updatedAt: 9, updatedBy: "human" })).toEqual({ objective: "But", rules: ["R"], roles: { a: "b" }, updatedAt: 9, updatedBy: "human" });
    expect(isContextEmpty(emptyContext())).toBe(true);
    expect(isContextEmpty(cleanContext({ objective: "But" }, 1, "h"))).toBe(false);
  });
});
