import assert from "node:assert/strict";
import { test } from "node:test";
import { buildRequest, parseDecision, validateInput } from "./decision.js";

const agents = [
  { id: "atlas", name: "Atlas", role: "synthèse" },
  { id: "claude-code", name: "Claude Code", role: "code" },
];
const base = { mode: "route", agents, messages: [{ author: "Admin", text: "salut" }], turnsSinceHuman: 1, maxTurns: 5 };

test("validateInput borne les messages et les textes", () => {
  const many = Array.from({ length: 50 }, (_, i) => ({ author: "T", text: "x".repeat(5000) + i }));
  const v = validateInput({ ...base, messages: many });
  assert.equal(v.messages.length, 16);
  assert.equal(v.messages[0].text.length, 600);
});

test("validateInput refuse les entrées invalides", () => {
  assert.throws(() => validateInput(null));
  assert.throws(() => validateInput({ ...base, mode: "hack" }));
  assert.throws(() => validateInput({ ...base, agents: [] }));
  assert.throws(() => validateInput({ ...base, agents: [{ id: "", name: "x" }] }));
});

test("buildRequest : consigne anti-injection, messages en JSON", () => {
  const r = buildRequest(validateInput(base));
  assert.match(r.instructions, /DONNÉE/);
  assert.equal(JSON.parse(r.input).messages[0].text, "salut");
});

test("parseDecision accepte un agent connu, même entouré de texte", () => {
  const d = parseDecision('Voici : ```json\n{"next":"claude-code","reason":"code"}\n```', ["atlas", "claude-code"]);
  assert.equal(d.next, "claude-code");
});

test("parseDecision rejette orchestrator, un id inconnu et le JSON cassé", () => {
  const ids = ["atlas", "claude-code"];
  assert.equal(parseDecision('{"next":"orchestrator"}', ids).next, null);
  assert.equal(parseDecision('{"next":"pirate"}', ids).next, null);
  assert.equal(parseDecision("n'importe quoi", ids).next, null);
  assert.equal(parseDecision('{"next": oups}', ids).next, null);
});

test("parseDecision garde la synthèse", () => {
  const d = parseDecision('{"next":null,"summary":"Tout est réglé."}', ["atlas"]);
  assert.equal(d.next, null);
  assert.equal(d.summary, "Tout est réglé.");
});

import { healthPatch } from "./orchestratorHealth.js";

test("Maestro : une réponse de l'IA illisible est marquée invalide (jamais silencieuse)", () => {
  assert.equal(parseDecision("n'importe quoi", ["atlas"]).invalid, true);
  assert.equal(parseDecision('{"next": oups}', ["atlas"]).invalid, true);
  assert.equal(parseDecision('{"next":"atlas"}', ["atlas"]).invalid, undefined);
});

test("Maestro : l'état de l'IA garde la dernière erreur après un succès (l'interface compare les dates)", () => {
  assert.deepEqual(healthPatch(true, 1000), { lastSeen: 1000 });
  assert.deepEqual(healthPatch(false, 2000, "l'IA a répondu 401"), { lastError: 2000, error: "l'IA a répondu 401" });
  assert.equal(healthPatch(false, 3000, "x".repeat(500)).error?.length, 200);
  assert.equal(healthPatch(false, 3000).error, "erreur inconnue");
});

test("consigne de l'IA : une nouvelle question de l'humain peut revenir au bot qui vient de parler", () => {
  const r = buildRequest(validateInput({ mode: "route", agents: [{ id: "atlas", name: "Atlas", role: "x" }], messages: [], turnsSinceHuman: 0, maxTurns: 5 }));
  assert.match(r.instructions, /DERNIER message vient d'un bot/);
  assert.match(r.instructions, /dernier message vient de l'humain/);
});

test("Maestro animatrice : « say » est gardé s'il s'adresse à un bot désigné", () => {
  const d = parseDecision('{"next":"atlas","reason":"cadrage","say":"Atlas, cadre les offres de ACME ; CEO fixera ensuite l\'échéance."}', ["atlas", "ceo"]);
  assert.equal(d.next, "atlas");
  assert.match(d.say ?? "", /^Atlas, cadre les offres de ACME/);
});

test("Maestro animatrice : pas de « say » sans bot désigné, ni vide, ni contenant un secret, ni trop long", () => {
  const ids = ["atlas", "ceo"];
  assert.equal(parseDecision('{"next":null,"say":"Bonjour"}', ids).say, undefined);
  assert.equal(parseDecision('{"next":"atlas","say":"   "}', ids).say, undefined);
  assert.equal(parseDecision('{"next":"atlas","say":"voici LLM_1234567890123456_abcdefghijklmnop"}', ids).say, undefined);
  assert.equal(parseDecision(`{"next":"atlas","say":"${"x".repeat(900)}"}`, ids).say?.length, 500);
  assert.equal(parseDecision('{"next":"pirate","say":"ahoy"}', ids).say, undefined); // bot inconnu : jamais de message
});

test("consigne de l'IA : le message de Maestro nomme le bot, donne une tâche distincte", () => {
  const r = buildRequest(validateInput({ mode: "route", agents: [{ id: "atlas", name: "Atlas", role: "x" }, { id: "ceo", name: "CEO", role: "y" }], messages: [], turnsSinceHuman: 0, maxTurns: 5 }));
  assert.match(r.instructions, /message PUBLIC d'animation/);
  assert.match(r.instructions, /tâche précise et différente/);
  assert.match(r.instructions, /"say"/);
});

test("consigne de l'IA : une nouvelle demande humaine exige un bot ; seuls les agents listés sont cités", () => {
  const r = buildRequest(validateInput({ mode: "route", agents: [{ id: "atlas", name: "Atlas", role: "x" }, { id: "ceo", name: "CEO", role: "y" }], messages: [], turnsSinceHuman: 0, maxTurns: 5 }));
  assert.match(r.instructions, /tours_sans_humain vaut 0/);
  assert.match(r.instructions, /DOIS désigner un bot/);
  assert.match(r.instructions, /ne les cite jamais/);
  assert.equal(JSON.parse(r.input).tours_sans_humain, "0/5"); // la consigne s'appuie bien sur ce champ
});

import { RETRY_NUDGE, shouldRetry } from "./decision.js";

test("l'IA doit désigner un bot pour une nouvelle demande humaine : sinon un second essai (une seule fois)", () => {
  const route0 = { mode: "route" as const, turnsSinceHuman: 0 };
  assert.equal(shouldRetry(route0, { next: null }), true);
  assert.equal(shouldRetry(route0, { next: "atlas" }), false);
  assert.equal(shouldRetry(route0, { next: null, invalid: true }), false); // illisible : signalé, pas masqué par un 2e essai
  assert.equal(shouldRetry({ mode: "route", turnsSinceHuman: 2 }, { next: null }), false); // fin de tour normale
  assert.equal(shouldRetry({ mode: "summarize", turnsSinceHuman: 0 }, { next: null }), false);
});

test("le rappel du 2e essai est ajouté à la consigne sans la remplacer", () => {
  const input = validateInput({ mode: "route", agents: [{ id: "atlas", name: "Atlas", role: "x" }], messages: [], turnsSinceHuman: 0, maxTurns: 5 });
  assert.equal(buildRequest(input).instructions.includes("RAPPEL"), false);
  const retried = buildRequest(input, RETRY_NUDGE).instructions;
  assert.ok(retried.includes(RETRY_NUDGE));
  assert.match(retried, /message PUBLIC d'animation/);
});

test("consigne de l'IA : le cadrage (début) et le relais (après une réponse) sont distingués", () => {
  const r = buildRequest(validateInput({ mode: "route", agents: [{ id: "atlas", name: "Atlas", role: "x" }, { id: "ceo", name: "CEO", role: "y" }], messages: [], turnsSinceHuman: 0, maxTurns: 5 }));
  assert.match(r.instructions, /Ne demande jamais directement à un bot de fusionner/); // fusion/déploiement = cartes à valider
  assert.match(r.instructions, /CADRAGE \(tours_sans_humain = 0\)/);
  assert.match(r.instructions, /RELAIS \(tours_sans_humain ≥ 1\)/);
  assert.match(r.instructions, /Ne parle jamais de réponses qui n'existent pas encore/);
});

import { parseProposals } from "./decision.js";

test("cartes à valider : 0 à 3 propositions courtes, sans secret, sans vide", () => {
  assert.equal(parseProposals(undefined), undefined);
  assert.equal(parseProposals([]), undefined);
  assert.deepEqual(parseProposals(["  Lancer l'offre ACME jeudi ", "", 42, "AIzaSyFAKEfakeFAKEfakeFAKEfakeFAKE12345"]), ["Lancer l'offre ACME jeudi"]);
  assert.equal(parseProposals(["a", "b", "c", "d", "e"])?.length, 3);
  assert.equal(parseProposals(["x".repeat(500)])?.[0].length, 220);
  const d = parseDecision('{"next":null,"summary":"Ok.","proposals":["Valider la page tarifs"]}', ["atlas"]);
  assert.deepEqual(d.proposals, ["Valider la page tarifs"]);
});

test("consigne de l'IA : la synthèse peut proposer des décisions à valider", () => {
  const r = buildRequest(validateInput({ mode: "summarize", agents: [{ id: "atlas", name: "Atlas", role: "x" }], messages: [], turnsSinceHuman: 2, maxTurns: 5 }));
  assert.match(JSON.stringify(r), /proposals/);
  assert.match(JSON.stringify(r), /UNIQUEMENT de ce qui a été dit/);
});

test("mode « answer » (@Maestro) : la consigne demande une réponse directe de chef de projet, sans secret, 700 caractères au plus", () => {
  const input = validateInput({ mode: "answer", agents: [], messages: [{ author: "Admin", text: "@Maestro où en est-on ?" }], turnsSinceHuman: 0, maxTurns: 5 });
  assert.equal(input.agents.length, 0); // un salon sans bot reste valide pour répondre
  const r = buildRequest(input);
  assert.match(r.instructions, /DIRECTEMENT à toi/);
  assert.match(r.instructions, /MODE answer/);
  assert.equal(r.max_output_tokens, 600);
  assert.throws(() => validateInput({ mode: "route", agents: [], messages: [], turnsSinceHuman: 0, maxTurns: 5 })); // hors answer, il faut des agents

  const ok = parseDecision('{"next":null,"reply":"  Le plan avance.  ","proposals":["Lancer : X"]}', ["atlas"]);
  assert.equal(ok.reply, "Le plan avance.");
  assert.deepEqual(ok.proposals, ["Lancer : X"]);
  assert.equal(parseDecision('{"next":null,"reply":"clé AIzaSyFAKEfakeFAKEfakeFAKEfakeFAKE12345"}', ["atlas"]).reply, undefined);
  assert.equal(parseDecision(`{"next":null,"reply":"${"x".repeat(2000)}"}`, ["atlas"]).reply?.length, 700);
  assert.equal(parseDecision('{"next":null,"reply":"   "}', ["atlas"]).reply, undefined);
});

test("lot 1 : le contexte du salon et les règles durables sont transmis à l'IA avec la règle qui les rend prioritaires", () => {
  const r = buildRequest(validateInput({ mode: "route", agents: [{ id: "atlas", name: "Atlas", role: "x" }], messages: [], turnsSinceHuman: 0, maxTurns: 5, context: "Objectif : design v2.", rules: ["Capitales"] }));
  const input = JSON.parse(r.input);
  assert.equal(input.objectif_du_salon, "Objectif : design v2.");
  assert.deepEqual(input.regles_durables, ["Capitales"]);
  assert.match(r.instructions, /mission PERMANENTE du salon/);
  const long = validateInput({ mode: "route", agents: [{ id: "a", name: "A", role: "x" }], messages: [], turnsSinceHuman: 0, maxTurns: 5, context: "x".repeat(9000), rules: Array.from({ length: 30 }, () => "r") });
  assert.equal(long.context?.length, 1500);
  assert.equal(long.rules?.length, 10);
});
