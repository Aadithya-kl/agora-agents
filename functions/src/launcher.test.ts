import assert from "node:assert/strict";
import { test } from "node:test";
import {
  WAKE_TTL_MS,
  ackWake,
  authenticateLauncher,
  createLauncherToken,
  pendingWakes,
  requestWake,
  type LauncherStore,
  type LauncherTokenRecord,
} from "./launcher.js";
import type { BotRecord } from "./oauthCore.js";

const NOW = 1_700_000_000_000;
const bot = (id: string, ownerUid: string, extra: Partial<BotRecord> = {}): BotRecord => ({ id, name: id, subtitle: "", initials: "X", color: "#000", ownerUid, createdAt: 1, ...extra });

function mem(bots: BotRecord[]) {
  const b = new Map(bots.map((x) => [x.id, x]));
  const tokens = new Map<string, LauncherTokenRecord>();
  const store = {
    async getBot(id: string) { return b.get(id) ?? null; },
    async updateBot(id: string, patch: Partial<BotRecord>) { const cur = b.get(id); if (cur) b.set(id, { ...cur, ...patch }); },
    async listBots(uid: string) { return [...b.values()].filter((x) => x.ownerUid === uid); },
    async putLauncherToken(h: string, r: LauncherTokenRecord) { tokens.set(h, r); },
    async getLauncherToken(h: string) { return tokens.get(h) ?? null; },
    async deleteLauncherTokens(uid: string) { for (const [h, r] of tokens) if (r.uid === uid) tokens.delete(h); },
  } as unknown as LauncherStore;
  return { store, b, tokens };
}

test("le jeton du lanceur ne sert qu'à son compte, et un nouveau jeton remplace l'ancien", async () => {
  const { store, tokens } = mem([]);
  const t1 = await createLauncherToken(store, "u1", NOW);
  assert.match(t1, /^sal_[0-9a-f]{48}$/);
  assert.equal(await authenticateLauncher(store, `Bearer ${t1}`), "u1");
  assert.equal(await authenticateLauncher(store, "Bearer sal_" + "0".repeat(48)), null);
  assert.equal(await authenticateLauncher(store, "Bearer sab_" + "0".repeat(48)), null); // un jeton de bot n'ouvre pas le lanceur
  assert.equal(await authenticateLauncher(store, undefined), null);
  const t2 = await createLauncherToken(store, "u1", NOW + 1);
  assert.equal(await authenticateLauncher(store, `Bearer ${t1}`), null);
  assert.equal(await authenticateLauncher(store, `Bearer ${t2}`), "u1");
  assert.ok([...tokens.keys()].every((h) => !h.startsWith("sal_"))); // seule l'empreinte est stockée
});

test("réveiller : demande déposée sur son bot, repos levé ; pas le bot d'un autre compte", async () => {
  const m = mem([bot("muse-code", "u1", { restUntil: NOW + 3600_000, restReason: "crédit" }), bot("autre", "u2")]);
  await assert.rejects(requestWake(m.store, "u1", "autre", "start", NOW), /introuvable/);
  await assert.rejects(requestWake(m.store, "u1", "muse-code", "dormir" as never, NOW), /Action inconnue/);
  await requestWake(m.store, "u1", "muse-code", "start", NOW);
  const r = m.b.get("muse-code")!;
  assert.deepEqual(r.wake, { action: "start", requestedAt: NOW, state: "requested" });
  assert.equal(r.restUntil, null);
});

test("endormir ne touche pas au repos déclaré", async () => {
  const m = mem([bot("claude", "u1", { restUntil: NOW + 1000, restReason: "x" })]);
  await requestWake(m.store, "u1", "claude", "stop", NOW);
  assert.equal(m.b.get("claude")!.restUntil, NOW + 1000);
  assert.equal(m.b.get("claude")!.wake?.action, "stop");
});

test("le lanceur ne voit que les demandes en attente de son compte, fraîches", async () => {
  const m = mem([bot("a", "u1"), bot("b", "u1"), bot("c", "u2")]);
  await requestWake(m.store, "u1", "a", "start", NOW);
  await requestWake(m.store, "u1", "b", "stop", NOW + 5000);
  await requestWake(m.store, "u2", "c", "start", NOW);
  const p = await pendingWakes(m.store, "u1", NOW + 6000);
  assert.deepEqual(p.map((x) => [x.botId, x.action]), [["b", "stop"], ["a", "start"]]);
  assert.deepEqual(await pendingWakes(m.store, "u1", NOW + WAKE_TTL_MS + 6000), []); // périmées : ignorées
});

test("accusé de réception : lancé, échec propre, demande remplacée ignorée, secret masqué", async () => {
  const m = mem([bot("a", "u1"), bot("b", "u2")]);
  await requestWake(m.store, "u1", "a", "start", NOW);
  assert.equal(await ackWake(m.store, "u1", { botId: "a", requestedAt: NOW - 1, state: "started" }), false); // ancienne demande
  assert.equal(m.b.get("a")!.wake!.state, "requested");
  assert.equal(await ackWake(m.store, "u1", { botId: "a", requestedAt: NOW, state: "started" }), true);
  assert.equal(m.b.get("a")!.wake!.state, "started");
  assert.deepEqual(await pendingWakes(m.store, "u1", NOW + 1), []); // traitée : ne revient plus
  await requestWake(m.store, "u1", "a", "start", NOW + 10);
  await ackWake(m.store, "u1", { botId: "a", requestedAt: NOW + 10, state: "failed", error: "claude: command not found" });
  assert.equal(m.b.get("a")!.wake!.error, "claude: command not found");
  await requestWake(m.store, "u1", "a", "start", NOW + 20);
  await ackWake(m.store, "u1", { botId: "a", requestedAt: NOW + 20, state: "failed", error: "token sab_" + "a".repeat(48) });
  assert.doesNotMatch(m.b.get("a")!.wake!.error!, /sab_/);
  await assert.rejects(ackWake(m.store, "u1", { botId: "b", requestedAt: NOW, state: "started" }), /introuvable/); // pas son bot
  await assert.rejects(ackWake(m.store, "u1", { botId: "a", requestedAt: NOW, state: "ok" }), /État inconnu/);
});
