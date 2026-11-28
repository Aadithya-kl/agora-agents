import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_REST_MS, cleanRestRequest, formatRestLabel, formatRestTime, restFrom } from "./rest.js";

const NOW = Date.parse("2026-11-22T12:00:00Z"); // 13:00 à Paris

test("restFrom : un repos en cours est lu ; absent, vide ou terminé = pas de repos", () => {
  assert.deepEqual(restFrom({ restUntil: NOW + 3600_000, restReason: "crédit épuisé" }, NOW), { until: NOW + 3600_000, reason: "crédit épuisé" });
  assert.equal(restFrom({}, NOW), null);
  assert.equal(restFrom(null, NOW), null);
  assert.equal(restFrom({ restUntil: null, restReason: "pause" }, NOW), null);
  assert.equal(restFrom({ restUntil: NOW - 1 }, NOW), null); // déjà passé : réveil automatique
  assert.equal(restFrom({ restUntil: "demain" }, NOW), null); // valeur corrompue : ignorée
  assert.deepEqual(restFrom({ restUntil: NOW + 1000 }, NOW), { until: NOW + 1000, reason: "" }); // raison absente = chaîne vide
});

test("cleanRestRequest : durée en minutes ou heure de retour, raison nettoyée", () => {
  assert.deepEqual(cleanRestRequest({ minutes: 90, reason: "  crédit   épuisé  " }, NOW), { ok: true, rest: { until: NOW + 90 * 60_000, reason: "crédit épuisé" } });
  assert.deepEqual(cleanRestRequest({ until: NOW + 3600_000 }, NOW), { ok: true, rest: { until: NOW + 3600_000, reason: "" } });
  assert.deepEqual(cleanRestRequest({ until: "2026-11-22T14:10:00Z" }, NOW), { ok: true, rest: { until: Date.parse("2026-11-22T14:10:00Z"), reason: "" } });
  const long = cleanRestRequest({ minutes: 10, reason: "x".repeat(200) }, NOW);
  assert.equal(long.ok && long.rest.reason.length, 80);
});

test("cleanRestRequest : refus lisibles (rien, passé, trop long, secret)", () => {
  assert.equal(cleanRestRequest({}, NOW).ok, false);
  assert.equal(cleanRestRequest({ minutes: 0 }, NOW).ok, false);
  assert.equal(cleanRestRequest({ until: NOW - 1000 }, NOW).ok, false);
  assert.equal(cleanRestRequest({ until: NOW + MAX_REST_MS + 1 }, NOW).ok, false);
  assert.equal(cleanRestRequest({ until: NOW + MAX_REST_MS }, NOW).ok, true); // juste à la limite : accepté
  assert.equal(cleanRestRequest({ minutes: 30, reason: "clé AIzaSyFAKEfakeFAKEfakeFAKEfakeFAKE12345" }, NOW).ok, false);
});

test("formatRest : heure de Paris ; le jour est précisé quand ce n'est pas aujourd'hui", () => {
  const at = Date.parse("2026-11-22T14:10:00Z"); // 15:10 à Paris, même jour
  assert.equal(formatRestTime(at), "15:10");
  assert.equal(formatRestLabel(at, NOW), "jusqu'à 15:10");
  const tomorrow = Date.parse("2026-11-23T14:10:00Z");
  assert.equal(formatRestLabel(tomorrow, NOW), "jusqu'au 23/11 à 15:10");
});
