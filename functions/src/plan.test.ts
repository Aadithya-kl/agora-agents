import assert from "node:assert/strict";
import { test } from "node:test";
import { formatPlan, isStatusRequest, mergeTasks, parseTasks, type PlanTask } from "./plan.js";

const task = (over: Partial<PlanTask> = {}): PlanTask => ({ id: "t1", title: "Fiche d'un bot", owner: "muse", status: "doing", branch: null, updatedAt: 1, ...over });

test("parseTasks : propriétaire connu, état connu, titre propre, sans secret, 8 au plus", () => {
  const owners = ["muse", "claude", "human"];
  assert.deepEqual(parseTasks([{ title: "  Fiche   d'un bot ", owner: "muse", status: "review", branch: "muse/fiche-bot" }], owners), [
    { title: "Fiche d'un bot", owner: "muse", status: "review", branch: "muse/fiche-bot" },
  ]);
  assert.equal(parseTasks([{ title: "x", owner: "pirate", status: "todo" }], owners).length, 0); // propriétaire inconnu
  assert.equal(parseTasks([{ title: "x", owner: "human", status: "bizarre" }], owners)[0].status, "todo"); // état par défaut
  assert.equal(parseTasks([{ title: "x", owner: "muse", status: "todo", branch: "pas une branche !" }], owners)[0].branch, null);
  assert.equal(parseTasks([{ title: "AIzaSyFAKEfakeFAKEfakeFAKEfakeFAKE12345", owner: "muse" }, { title: "", owner: "muse" }, null], owners).length, 0);
  assert.equal(parseTasks(Array.from({ length: 20 }, (_, i) => ({ title: `t${i}`, owner: "muse" })), owners).length, 8);
  assert.deepEqual(parseTasks("n'importe quoi", owners), []);
});

test("mergeTasks : même titre (sans accents ni ponctuation) = même tâche ; pas de doublon", () => {
  const existing = [task()];
  const ops = mergeTasks(existing, [{ title: "FICHE d'un bot !", owner: "muse", status: "review", branch: "muse/fiche-bot" }, { title: "Explorateur", owner: "claude", status: "todo", branch: null }]);
  assert.deepEqual(ops.update, [{ id: "t1", patch: { status: "review", branch: "muse/fiche-bot" } }]);
  assert.deepEqual(ops.create, [{ title: "Explorateur", owner: "claude", status: "todo", branch: null }]);
  assert.deepEqual(mergeTasks(existing, [{ title: "Fiche d'un bot", owner: "muse", status: "doing", branch: null }]), { create: [], update: [] }); // rien à changer
});

test("mergeTasks : une tâche terminée n'est jamais rouverte automatiquement ; le plan est borné", () => {
  const done = [task({ status: "done" })];
  assert.deepEqual(mergeTasks(done, [{ title: "Fiche d'un bot", owner: "muse", status: "doing", branch: null }]).update, []);
  const full = Array.from({ length: 40 }, (_, i) => task({ id: `t${i}`, title: `Tâche ${i}` }));
  assert.equal(mergeTasks(full, [{ title: "Une de plus", owner: "muse", status: "todo", branch: null }]).create.length, 0);
});

test("« où on en est ? » : demandes de statut reconnues, pas les phrases ordinaires", () => {
  for (const t of ["Où on en est ?", "où en est le projet", "Point d'avancement s'il vous plaît", "donne l'état du plan", "ou on en est"]) assert.equal(isStatusRequest(t), true, t);
  for (const t of ["construis la fiche d'un bot", "merci", "lance les tests"]) assert.equal(isStatusRequest(t), false, t);
});

test("formatPlan : groupé par état, noms des bots, plan vide expliqué", () => {
  const text = formatPlan([task({ status: "review", branch: "muse/x" }), task({ id: "t2", title: "Autre", owner: "human", status: "todo" })], { muse: "muse Code (salon)" });
  assert.match(text, /Plan du projet : 2 tâches/);
  assert.match(text, /En revue \(1\) :\n• Fiche d'un bot — muse Code \(salon\) · muse\/x/);
  assert.match(text, /À faire \(1\) :\n• Autre — Admin/);
  assert.match(formatPlan([], {}), /plan est vide/);
});
