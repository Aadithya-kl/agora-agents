import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanBotFactKind } from "./memoryKinds.js";
import { contextFromData, contextToText, emptyContext, isContextEmpty, roleOf } from "./roomContext.js";

test("types de faits : un bot dépose un fait ou un état ; règle durable et décision sont réservées à Admin", () => {
  assert.deepEqual(cleanBotFactKind(undefined), { ok: true, kind: "fact" });
  assert.deepEqual(cleanBotFactKind(""), { ok: true, kind: "fact" });
  assert.deepEqual(cleanBotFactKind(" State "), { ok: true, kind: "state" });
  for (const k of ["rule", "decision", "RULE"]) {
    const r = cleanBotFactKind(k);
    assert.equal(r.ok, false);
    assert.match(r.ok ? "" : r.error, /réservé à Admin/);
  }
  assert.equal(cleanBotFactKind("bizarre").ok, false);
  assert.equal(cleanBotFactKind(42).ok, false);
});

test("contexte du salon : lecture défensive, bornes, rôle d'un bot, texte pour Maestro", () => {
  assert.deepEqual(contextFromData(undefined), emptyContext());
  assert.deepEqual(contextFromData("abîmé"), emptyContext());
  const c = contextFromData({ objective: "  Livrer le  design v2. ", rules: ["Plan validé avant tout codage", "", 7], roles: { atlas: "Patron du salon", muse: "  ", "": "x" }, updatedAt: 5, updatedBy: "human" });
  assert.deepEqual(c, { objective: "Livrer le design v2.", rules: ["Plan validé avant tout codage"], roles: { atlas: "Patron du salon" }, updatedAt: 5, updatedBy: "human" });
  assert.equal(roleOf(c, "atlas"), "Patron du salon");
  assert.equal(roleOf(c, "muse"), null);
  assert.equal(roleOf(null, "atlas"), null);
  assert.equal(isContextEmpty(emptyContext()), true);
  const text = contextToText(c, (id) => ({ atlas: "Atlas" })[id as "atlas"] ?? id);
  assert.match(text, /^Objectif : Livrer le design v2\./);
  assert.match(text, /Règles du salon :\n- Plan validé avant tout codage/);
  assert.match(text, /Rôles :\n- Atlas : Patron du salon/);
  assert.equal(contextToText(emptyContext(), (x) => x), "");
  assert.equal(contextToText(null, (x) => x), "");
});
