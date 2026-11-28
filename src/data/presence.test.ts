import { describe, expect, it } from "vitest";
import { botAgent } from "./agents";
import { agentStatus, seenAgo } from "./presence";

const NOW = 10_000_000;
const bot = botAgent("muse", { name: "Muse Code", subtitle: "Muse · code" });

describe("« vu il y a… »", () => {
  it("granularité lisible : secondes, minutes, heures, jours", () => {
    expect(seenAgo(2_000)).toBe("à l'instant");
    expect(seenAgo(12_000)).toBe("il y a 12 s");
    expect(seenAgo(3 * 60_000)).toBe("il y a 3 min");
    expect(seenAgo(5 * 3_600_000)).toBe("il y a 5 h");
    expect(seenAgo(2 * 86_400_000)).toBe("il y a 2 j");
  });

  it("bot en ligne : le libellé dit quand il s'est manifesté", () => {
    const st = agentStatus(bot, { muse: { lastSeen: NOW - 12_000 } }, NOW);
    expect(st).toEqual({ state: "online", label: "Muse · code · vu il y a 12 s" });
  });

  it("bot hors ligne : dernière manifestation connue, ou « jamais vu »", () => {
    expect(agentStatus(bot, { muse: { lastSeen: NOW - 3 * 60_000 } }, NOW)).toEqual({ state: "offline", label: "Muse · code — hors ligne · vu il y a 3 min" });
    expect(agentStatus(bot, {}, NOW)).toEqual({ state: "offline", label: "Muse · code — hors ligne · jamais vu" });
  });
});

import { activityOf } from "./presence";

describe("ce que fait le bot (set_status)", () => {
  it("activité récente affichée à la place du rôle ; périmée ou absente : on revient au libellé habituel", () => {
    const fresh = { muse: { lastSeen: NOW - 2_000, activity: { text: "Pèse le pour et le contre", ts: NOW - 10_000 } } };
    expect(activityOf("muse", fresh, NOW)).toBe("Pèse le pour et le contre");
    expect(agentStatus(bot, fresh, NOW)).toEqual({ state: "online", label: "Pèse le pour et le contre" });
    const stale = { muse: { lastSeen: NOW - 2_000, activity: { text: "Ancienne", ts: NOW - 5 * 60_000 } } };
    expect(activityOf("muse", stale, NOW)).toBeNull();
    expect(agentStatus(bot, stale, NOW).label).toBe("Muse · code · vu à l'instant");
    expect(activityOf("inconnu", {}, NOW)).toBeNull();
  });

  it("un bot qui annonce son travail reste en ligne sans rappeler next_turn (au travail), tant qu'il renouvelle son activité", () => {
    const working = { muse: { lastSeen: NOW - 150_000, activity: { text: "Je lance les tests", ts: NOW - 100_000 } } };
    expect(agentStatus(bot, working, NOW)).toEqual({ state: "online", label: "Je lance les tests" });
    const lost = { muse: { lastSeen: NOW - 400_000, activity: { text: "Je lance les tests", ts: NOW - 300_000 } } };
    expect(agentStatus(bot, lost, NOW).state).toBe("offline"); // plus de signe de vie depuis 5 min
  });

  it("un bot hors ligne n'affiche jamais d'activité (elle serait fausse)", () => {
    const old = { muse: { lastSeen: NOW - 10 * 60_000, activity: { text: "Je travaille", ts: NOW - 10 * 60_000 } } };
    expect(agentStatus(bot, old, NOW).state).toBe("offline");
    expect(agentStatus(bot, old, NOW).label).toContain("hors ligne");
  });
});

import { restLabel, restOf } from "./presence";

describe("repos d'un bot", () => {
  const restingBot = botAgent("muse", { name: "Muse Code", subtitle: "Muse · code", restUntil: NOW + 3600_000, restReason: "crédit épuisé" });

  it("la fiche du registre transmet le repos déclaré", () => {
    expect(restingBot.rest).toEqual({ until: NOW + 3600_000, reason: "crédit épuisé" });
    expect(botAgent("muse", { name: "Muse Code" }).rest).toBeNull();
  });

  it("en repos : l'état prime sur la présence, avec l'heure de retour et la raison", () => {
    expect(restOf(restingBot, NOW)).toEqual({ until: NOW + 3600_000, reason: "crédit épuisé" });
    const st = agentStatus(restingBot, { muse: { lastSeen: NOW - 1000 } }, NOW); // il se manifeste encore : repos quand même
    expect(st.state).toBe("resting");
    expect(st.label).toMatch(/^En repos jusqu'/);
    expect(st.label).toContain("crédit épuisé");
  });

  it("repos terminé : réveil automatique, l'état redevient celui de la présence", () => {
    const back = botAgent("muse", { name: "Muse Code", subtitle: "Muse · code", restUntil: NOW - 1000, restReason: "pause" });
    expect(restOf(back, NOW)).toBeNull();
    expect(agentStatus(back, { muse: { lastSeen: NOW - 1000 } }, NOW).state).toBe("online");
  });

  it("libellé : heure de retour, et le jour quand ce n'est pas aujourd'hui", () => {
    const today = restLabel({ until: NOW + 3600_000, reason: "" }, NOW);
    expect(today).toMatch(/^jusqu'à \d{2}:\d{2}$/);
    const later = restLabel({ until: NOW + 3 * 86_400_000, reason: "" }, NOW);
    expect(later).toMatch(/^jusqu'au \d{1,2}\/\d{1,2} à \d{2}:\d{2}$/);
  });
});
