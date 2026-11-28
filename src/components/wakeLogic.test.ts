import { describe, expect, it } from "vitest";
import { ORCHESTRATOR, botAgent } from "../data/agents";
import type { WakeInfo } from "../types";
import { WAKE_STALE_MS, launcherConfigExample, wakeAction, wakeLabel } from "./wakeLogic";

const NOW = 10_000_000;
const bot = (data: Record<string, unknown> = {}) => botAgent("muse", { name: "muse Code", subtitle: "Meta · Muse", ...data });
const wake = (patch: Partial<WakeInfo> = {}): WakeInfo => ({ action: "start", requestedAt: NOW, state: "requested", ...patch });

describe("libellés d'état de la demande (agent.wake)", () => {
  it("aucune demande : rien à afficher", () => {
    expect(wakeLabel(null, NOW)).toBeNull();
    expect(wakeLabel(undefined, NOW)).toBeNull();
  });

  it("demandé, lancé, arrêté, échec — en clair", () => {
    expect(wakeLabel(wake(), NOW)).toMatchObject({ tone: "pending", label: "Réveil demandé…" });
    expect(wakeLabel(wake({ action: "stop" }), NOW)).toMatchObject({ tone: "pending", label: "Mise en veille demandée…" });
    expect(wakeLabel(wake({ state: "started" }), NOW)).toMatchObject({ tone: "ok", label: "Session lancée" });
    expect(wakeLabel(wake({ action: "stop", state: "stopped" }), NOW)).toMatchObject({ tone: "ok", label: "Session arrêtée" });
    expect(wakeLabel(wake({ state: "failed", error: "« claude » introuvable" }), NOW)).toMatchObject({ tone: "failed", label: "Échec : « claude » introuvable" });
    expect(wakeLabel(wake({ state: "failed" }), NOW)).toMatchObject({ tone: "failed", label: "Échec : raison inconnue" });
  });

  it("le délai des 15 s : à 15 s la demande est en cours, après le lanceur est déclaré non lancé", () => {
    expect(WAKE_STALE_MS).toBe(15_000);
    expect(wakeLabel(wake({ requestedAt: NOW - 15_000 }), NOW)?.tone).toBe("pending");
    const stale = wakeLabel(wake({ requestedAt: NOW - 15_001 }), NOW);
    expect(stale).toMatchObject({ tone: "stale", label: "Le lanceur n'est pas lancé sur ta machine" });
    expect(stale?.command).toBe("node tools/launcher/salon-launcher.mjs");
  });
});

describe("le bouton proposé pour un bot", () => {
  it("hors ligne : Réveiller ; en ligne (présence ou activité fraîche) : Mettre en veille", () => {
    expect(wakeAction(bot(), {}, NOW)).toMatchObject({ action: "start", label: "Réveiller", disabled: false });
    expect(wakeAction(bot(), { muse: { lastSeen: NOW - 5_000 } }, NOW)).toMatchObject({ action: "stop", label: "Mettre en veille", disabled: false });
    const working = { muse: { lastSeen: NOW - 150_000, activity: { text: "Je lance les tests", ts: NOW - 100_000 } } };
    expect(wakeAction(bot(), working, NOW)?.action).toBe("stop");
  });

  it("en repos : session vivante = lever le repos (pas de doublon de session), session absente = réveiller", () => {
    const resting = bot({ restUntil: NOW + 3600_000, restReason: "crédit épuisé" });
    expect(wakeAction(resting, { muse: { lastSeen: NOW - 5_000 } }, NOW)).toMatchObject({ action: "lift-rest", label: "Lever le repos" });
    expect(wakeAction(resting, {}, NOW)).toMatchObject({ action: "start", label: "Réveiller" });
  });

  it("demande en cours : bouton désactivé, même après 15 s (elle partira quand le lanceur démarrera)", () => {
    const pending = bot({ wake: wake({ requestedAt: NOW - 60_000 }) });
    expect(wakeAction(pending, {}, NOW)).toMatchObject({ action: "start", label: "Réveil demandé…", disabled: true });
    const pendingStop = bot({ wake: wake({ action: "stop" }) });
    expect(wakeAction(pendingStop, { muse: { lastSeen: NOW } }, NOW)).toMatchObject({ action: "stop", label: "Mise en veille demandée…", disabled: true });
  });

  it("Maestro ne passe pas par le lanceur : aucun bouton", () => {
    expect(wakeAction(ORCHESTRATOR, { orchestrator: { lastSeen: NOW } }, NOW)).toBeNull();
  });
});

describe("exemple de config du lanceur (~/.salon-launcher.json)", () => {
  it("une entrée par bot, clé = identifiant, dossier et commande à compléter ; jamais de vrai jeton dedans", () => {
    const text = launcherConfigExample([{ id: "muse-code-salon" }, { id: "claude-code-salon" }], "https://demo-projet.web.app");
    const cfg = JSON.parse(text) as { url: string; token: string; bots: Record<string, { cwd: string; command: string[] }> };
    expect(cfg.url).toBe("https://demo-projet.web.app");
    expect(Object.keys(cfg.bots)).toEqual(["muse-code-salon", "claude-code-salon"]);
    expect(cfg.bots["muse-code-salon"].cwd).toBe("/chemin/du/projet");
    expect(cfg.bots["muse-code-salon"].command[0]).toBe("claude");
    expect(cfg.token).not.toMatch(/^sal_[0-9a-f]{48}$/);
  });

  it("aucun bot connecté : l'exemple garde l'identifiant d'exemple du script --init", () => {
    const cfg = JSON.parse(launcherConfigExample([], "https://exemple")) as { bots: Record<string, unknown> };
    expect(Object.keys(cfg.bots)).toEqual(["identifiant-du-bot"]);
  });
});
