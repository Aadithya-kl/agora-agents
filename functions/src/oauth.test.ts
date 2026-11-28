import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ACCESS_TTL_MS,
  CODE_TTL_MS,
  OAuthError,
  approve,
  authenticate,
  checkAuthorize,
  createLinkToken,
  denyUrl,
  exchange,
  removeBot,
  renameBot,
  setBotRest,
  pkceChallenge,
  registerClient,
  sha256,
  slugify,
  upsertBot,
  redirectAllowed,
  validRedirectUri,
  type AuthorizeParams,
  type BotRecord,
  type CodeRecord,
  type OAuthClient,
  type OAuthStore,
  type TokenRecord,
} from "./oauthCore.js";

function memStore() {
  const clients = new Map<string, OAuthClient>();
  const codes = new Map<string, CodeRecord>();
  const tokens = new Map<string, TokenRecord>();
  const bots = new Map<string, BotRecord>();
  const store: OAuthStore = {
    async putClient(c) { clients.set(c.clientId, c); },
    async getClient(id) { return clients.get(id) ?? null; },
    async putCode(h, r) { codes.set(h, r); },
    async takeCode(h) { const r = codes.get(h) ?? null; codes.delete(h); return r; },
    async putToken(h, r) { tokens.set(h, r); },
    async getToken(h) { return tokens.get(h) ?? null; },
    async getBot(id) { return bots.get(id) ?? null; },
    async putBot(b) { bots.set(b.id, b); },
    async updateBot(id, patch) { const cur = bots.get(id); if (cur) bots.set(id, { ...cur, ...patch }); },
    async listBots(uid) { return [...bots.values()].filter((b) => b.ownerUid === uid); },
    async deleteBot(id) { bots.delete(id); for (const [h, t] of tokens) if (t.botId === id) tokens.delete(h); },
  };
  return { store, clients, codes, tokens, bots };
}

const NOW = 1_700_000_000_000;
const VERIFIER = "v".repeat(50);
const REDIRECT = "https://muse.example/callback";

async function setup() {
  const m = memStore();
  const reg = await registerClient(m.store, { client_name: "Muse", redirect_uris: [REDIRECT] }, NOW);
  const params: AuthorizeParams = {
    clientId: reg.client_id,
    redirectUri: REDIRECT,
    state: "abc",
    codeChallenge: pkceChallenge(VERIFIER),
    codeChallengeMethod: "S256",
    responseType: "code",
  };
  return { ...m, reg, params };
}

const codeFrom = (url: string) => new URL(url).searchParams.get("code")!;

test("inscription : redirections valides seulement", async () => {
  const { store } = memStore();
  await assert.rejects(registerClient(store, { redirect_uris: ["javascript:alert(1)"] }, NOW), OAuthError);
  await assert.rejects(registerClient(store, { redirect_uris: ["http://evil.example/cb"] }, NOW), OAuthError);
  await assert.rejects(registerClient(store, { redirect_uris: [] }, NOW), OAuthError);
  await assert.rejects(registerClient(store, {}, NOW), OAuthError);
  assert.ok(validRedirectUri("http://localhost:8080/cb"));
  assert.ok(validRedirectUri("http://127.0.0.1/cb"));
  assert.ok(validRedirectUri("cursor://anysphere/callback"));
  assert.ok(!validRedirectUri("https://a.example/cb#frag"));
  const r = await registerClient(store, { client_name: "  Grok  ", redirect_uris: [REDIRECT] }, NOW);
  assert.equal(r.client_name, "Grok");
  assert.equal(r.token_endpoint_auth_method, "none");
});

test("autorisation : redirect_uri exacte, S256 obligatoire, client connu", async () => {
  const { store, params } = await setup();
  await checkAuthorize(store, params);
  await assert.rejects(checkAuthorize(store, { ...params, redirectUri: "https://evil.example/cb" }), /non enregistrée/);
  await assert.rejects(checkAuthorize(store, { ...params, codeChallengeMethod: "plain" }), /PKCE/);
  await assert.rejects(checkAuthorize(store, { ...params, codeChallenge: "court" }), /PKCE/);
  await assert.rejects(checkAuthorize(store, { ...params, responseType: "token" }), OAuthError);
  await assert.rejects(checkAuthorize(store, { ...params, clientId: "inconnu" }), /inconnue/);
});

test("parcours complet : connexion → code → jetons → le bot est reconnu par son nom", async () => {
  const { store, params, bots } = await setup();
  const { redirectUrl, bot } = await approve(store, { uid: "u1", params, botName: "Atlas", subtitle: "Meta · Muse" }, NOW);
  assert.equal(bot.id, "atlas");
  assert.equal(bots.get("atlas")?.ownerUid, "u1");
  assert.equal(new URL(redirectUrl).searchParams.get("state"), "abc");

  const tokens = (await exchange(store, { grant_type: "authorization_code", code: codeFrom(redirectUrl), code_verifier: VERIFIER, redirect_uri: REDIRECT, client_id: params.clientId }, NOW + 1000)) as Record<string, string | number>;
  assert.equal(tokens.token_type, "Bearer");
  assert.equal(tokens.expires_in, ACCESS_TTL_MS / 1000);
  assert.match(String(tokens.access_token), /^sab_[0-9a-f]{48}$/);
  assert.match(String(tokens.refresh_token), /^sar_/);
  assert.deepEqual(await authenticate(store, String(tokens.access_token), NOW + 2000), { id: "atlas", name: "Atlas", ownerUid: "u1" });
});

test("le code ne sert qu'une fois, expire, et exige le bon PKCE / client / redirection", async () => {
  const { store, params } = await setup();
  const mk = async () => codeFrom((await approve(store, { uid: "u1", params, botName: "CEO" }, NOW)).redirectUrl);
  const form = (code: string, over: Record<string, string> = {}) => ({ grant_type: "authorization_code", code, code_verifier: VERIFIER, redirect_uri: REDIRECT, client_id: params.clientId, ...over });

  const c1 = await mk();
  await exchange(store, form(c1), NOW);
  await assert.rejects(exchange(store, form(c1), NOW), /déjà utilisé/); // rejeu

  await assert.rejects(exchange(store, form(await mk(), { code_verifier: "x".repeat(50) }), NOW), /PKCE/);
  await assert.rejects(exchange(store, form(await mk(), { client_id: "autre" }), NOW), /pas été délivré/);
  await assert.rejects(exchange(store, form(await mk(), { redirect_uri: "https://evil.example/cb" }), NOW), /redirect_uri/);
  await assert.rejects(exchange(store, form(await mk()), NOW + CODE_TTL_MS + 1), /expiré/);
  await assert.rejects(exchange(store, { grant_type: "password" }, NOW), /grant_type/);
});

test("renouvellement automatique : le refresh_token donne un nouveau jeton, sans nouvelle connexion", async () => {
  const { store, params } = await setup();
  const { redirectUrl } = await approve(store, { uid: "u1", params, botName: "Atlas" }, NOW);
  const first = (await exchange(store, { grant_type: "authorization_code", code: codeFrom(redirectUrl), code_verifier: VERIFIER, redirect_uri: REDIRECT, client_id: params.clientId }, NOW)) as unknown as Record<string, string>;
  const later = NOW + ACCESS_TTL_MS + 5000; // l'ancien jeton a expiré
  assert.equal(await authenticate(store, first.access_token, later), null);
  const second = (await exchange(store, { grant_type: "refresh_token", refresh_token: first.refresh_token, client_id: params.clientId }, later)) as unknown as Record<string, string>;
  assert.notEqual(second.access_token, first.access_token);
  assert.deepEqual(await authenticate(store, second.access_token, later), { id: "atlas", name: "Atlas", ownerUid: "u1" });
  await assert.rejects(exchange(store, { grant_type: "refresh_token", refresh_token: first.access_token, client_id: params.clientId }, later), OAuthError); // un jeton d'accès n'est pas un renouvellement
  await assert.rejects(exchange(store, { grant_type: "refresh_token", refresh_token: first.refresh_token, client_id: "autre" }, later), OAuthError);
});

test("identité : nom réservé, nom déjà pris par un autre compte, reconnexion = même identité", async () => {
  const { store, params } = await setup();
  await assert.rejects(approve(store, { uid: "u1", params, botName: "Maestro" }, NOW), /réservé/);
  await assert.rejects(approve(store, { uid: "u1", params, botName: "Admin ?" .replace("Admin ?", "!") }, NOW), /au moins 2/);
  await approve(store, { uid: "u1", params, botName: "Atlas", subtitle: "Meta · Muse" }, NOW);
  // Un autre compte peut avoir son propre « Atlas » : identifiant distinct, même nom affiché, rien de partagé.
  const other = await approve(store, { uid: "u2xyz999", params, botName: "atlas" }, NOW);
  assert.notEqual(other.bot.id, "atlas");
  assert.equal(other.bot.ownerUid, "u2xyz999");
  assert.equal((await store.getBot("atlas"))?.ownerUid, "u1");
  const again = await approve(store, { uid: "u1", params, botName: "Atlas" }, NOW + 5000);
  assert.equal(again.bot.id, "atlas");
  assert.equal(again.bot.subtitle, "Meta · Muse"); // gardé
  assert.equal(again.bot.createdAt, NOW);
});

test("slugify et visuel du bot", () => {
  assert.equal(slugify("  Atlas "), "atlas");
  assert.equal(slugify("Chef Testeur"), "chef-testeur");
  assert.equal(slugify("Éclair!!"), "eclair");
  assert.equal(slugify("é"), "e");
});

test("lien avec jeton (client sans OAuth) : fonctionne, révocable en supprimant le bot", async () => {
  const { store, bots } = memStore();
  const { bot, token } = await createLinkToken(store, "u1", "CEO", "xAI · Grok", NOW);
  assert.deepEqual(await authenticate(store, token, NOW), { id: "ceo", name: "CEO", ownerUid: "u1" });
  bots.delete(bot.id);
  assert.equal(await authenticate(store, token, NOW), null); // bot retiré = jeton mort
});

test("authenticate : refuse tout ce qui n'est pas un jeton d'accès valide", async () => {
  const { store } = memStore();
  assert.equal(await authenticate(store, undefined, NOW), null);
  assert.equal(await authenticate(store, "atlas.0123456789012345678901234567890123456789", NOW), null);
  assert.equal(await authenticate(store, "sab_" + "0".repeat(48), NOW), null);
});

test("refus : la redirection d'erreur renvoie vers le client avec access_denied et son state", async () => {
  const { params } = await setup();
  const u = new URL(denyUrl(params));
  assert.equal(u.searchParams.get("error"), "access_denied");
  assert.equal(u.searchParams.get("state"), "abc");
  assert.equal(sha256("a").length, 64);
});

import { nextUsage } from "./quota.js";

test("quota l'IA : plafond par jour et par compte, remis à zéro le lendemain", () => {
  assert.deepEqual(nextUsage(undefined, "2026-11-22", 2), { day: "2026-11-22", count: 1 });
  assert.deepEqual(nextUsage({ day: "2026-11-22", count: 1 }, "2026-11-22", 2), { day: "2026-11-22", count: 2 });
  assert.equal(nextUsage({ day: "2026-11-22", count: 2 }, "2026-11-22", 2), null);
  assert.deepEqual(nextUsage({ day: "2026-11-21", count: 99 }, "2026-11-22", 2), { day: "2026-11-22", count: 1 });
});

test("renommer un bot : même identifiant, nouveau nom, visuel mis à jour ; refus si nom réservé, déjà pris ou bot d'un autre", async () => {
  const { store } = memStore();
  const a = await upsertBot(store, "u1", "Claude Code (salon)", "codeur", NOW);
  await upsertBot(store, "u1", "Muse Code", undefined, NOW);
  const renamed = await renameBot(store, "u1", a.id, "  Claude  ", "Anthropic · code");
  assert.equal(renamed.id, a.id); // l'historique reste attaché
  assert.equal(renamed.name, "Claude");
  assert.equal(renamed.subtitle, "Anthropic · code");
  assert.equal((await store.getBot(a.id))?.initials, "C");
  await assert.rejects(renameBot(store, "u1", a.id, "Maestro"), /réservé/);
  await assert.rejects(renameBot(store, "u1", a.id, "muse code"), /déjà/);
  await assert.rejects(renameBot(store, "u1", a.id, "!"), /au moins 2/);
  await assert.rejects(renameBot(store, "u2", a.id, "Pirate"), /introuvable/); // pas le bot d'un autre compte
  assert.equal((await renameBot(store, "u1", a.id, "Claude")).name, "Claude"); // garder son propre nom est permis
});

test("retirer un bot : sa fiche et ses jetons disparaissent, il est déconnecté tout de suite", async () => {
  const { store } = memStore();
  const { bot, token } = await createLinkToken(store, "u1", "Muse Code", undefined, NOW);
  assert.ok(await authenticate(store, token, NOW));
  await assert.rejects(removeBot(store, "u2", bot.id), /introuvable/); // ni le bot d'un autre compte
  assert.ok(await authenticate(store, token, NOW));
  await removeBot(store, "u1", bot.id);
  assert.equal(await authenticate(store, token, NOW), null);
  assert.equal(await store.getBot(bot.id), null);
});

test("repos d'un bot : posé et levé par le propriétaire seulement ; la reconnexion ne l'efface pas", async () => {
  const { store } = memStore();
  const bot = await upsertBot(store, "u1", "Claude Code", undefined, NOW);
  await assert.rejects(setBotRest(store, "u2", bot.id, { until: NOW + 3600_000, reason: "crédit épuisé" }), /introuvable/); // pas le bot d'un autre compte
  await setBotRest(store, "u1", bot.id, { until: NOW + 3600_000, reason: "crédit épuisé" });
  assert.equal((await store.getBot(bot.id))?.restUntil, NOW + 3600_000);
  assert.equal((await store.getBot(bot.id))?.restReason, "crédit épuisé");
  await upsertBot(store, "u1", "Claude Code", undefined, NOW + 1000); // reconnexion : même identité, repos conservé
  assert.equal((await store.getBot(bot.id))?.restUntil, NOW + 3600_000);
  await setBotRest(store, "u1", bot.id, null); // réveil manuel
  assert.equal((await store.getBot(bot.id))?.restUntil, null);
  assert.equal((await store.getBot(bot.id))?.restReason, null);
});

test("adresse de retour : exacte, sauf port et dernier segment d'une adresse locale (ce que changent les outils en ligne de commande)", () => {
  const registered = ["http://127.0.0.1:51234/oauth/callback/abc_DEF", "https://muse.example/cb"];
  assert.equal(redirectAllowed(registered, "https://muse.example/cb"), true); // exacte
  assert.equal(redirectAllowed(registered, "http://127.0.0.1:63486/oauth/callback/iADK95wjvi0zKzJ1_9_1Sg"), true); // autre port, autre jeton
  assert.equal(redirectAllowed(registered, "http://127.0.0.1:63486/oauth/other/iADK95"), false); // autre dossier
  assert.equal(redirectAllowed(registered, "http://127.0.0.1:63486/oauth/callback/a/b"), false); // plus profond
  assert.equal(redirectAllowed(registered, "http://localhost:63486/oauth/callback/x"), false); // autre machine (localhost ≠ 127.0.0.1)
  assert.equal(redirectAllowed(registered, "https://127.0.0.1:63486/oauth/callback/x"), false); // autre schéma
  assert.equal(redirectAllowed(registered, "https://evil.example/cb"), false);
  assert.equal(redirectAllowed(registered, "https://muse.example:8443/cb"), false); // hors adresse locale, le port compte
  assert.equal(redirectAllowed(registered, "https://muse.example/autre"), false); // et le chemin aussi
  assert.equal(redirectAllowed(registered, "pas une adresse"), false);
  assert.equal(redirectAllowed(["https://muse.example/cb"], "http://127.0.0.1:1/oauth/callback/x"), false); // aucune adresse locale enregistrée
});

test("reconnexion avec un nouveau port et un nouveau jeton local : l'autorisation et l'échange du code passent", async () => {
  const m = memStore();
  const reg = await registerClient(m.store, { client_name: "Muse", redirect_uris: ["http://127.0.0.1:51234/oauth/callback/abc"] }, NOW);
  const redirectUri = "http://127.0.0.1:63486/oauth/callback/iADK95wjvi0zKzJ1_9_1Sg"; // nouveau port ET nouveau jeton à chaque connexion
  const params = { clientId: reg.client_id, redirectUri, state: "s", codeChallenge: pkceChallenge(VERIFIER), codeChallengeMethod: "S256", responseType: "code" };
  const { redirectUrl } = await approve(m.store, { uid: "u1", params, botName: "Muse Code" }, NOW);
  assert.ok(redirectUrl.startsWith(redirectUri));
  const tokens = (await exchange(m.store, { grant_type: "authorization_code", code: codeFrom(redirectUrl), code_verifier: VERIFIER, redirect_uri: redirectUri, client_id: reg.client_id }, NOW)) as unknown as Record<string, string>;
  assert.match(tokens.access_token, /^sab_/);
});
