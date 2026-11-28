import { describe, expect, it } from "vitest";
import { ORCHESTRATOR, botAgent } from "../data/agents";
import type { MemoryFact, Message, Skill } from "../types";
import { botActivity, cleanBotRename, formatBotDate, hasRenameErrors, isManageableBot, validateBotRename } from "./botProfileLogic";

const ATLAS = botAgent("atlas", { name: "Atlas", subtitle: "Meta · Muse", initials: "P" });
const CEO = botAgent("ceo", { name: "CEO", subtitle: "xAI · Grok", initials: "C" });
const AGENTS = [ATLAS, CEO, ORCHESTRATOR];

const message = (patch: Partial<Message> = {}): Message => ({ id: "m1", authorId: "atlas", kind: "text", text: "ok", ts: 100, ...patch });
const fact = (patch: Partial<MemoryFact> = {}): MemoryFact => ({ id: "f1", text: "Un fait", source: "Atlas", ts: 100, ...patch });
const skill = (patch: Partial<Skill> = {}): Skill => ({ id: "s1", name: "Coder", description: "", owner: "atlas", ts: 100, ...patch });

describe("fiche d'un bot : qui est gérable", () => {
  it("les bots MCP oui, Maestro (animatrice) non", () => {
    expect(isManageableBot(ATLAS)).toBe(true);
    expect(isManageableBot(ORCHESTRATOR)).toBe(false);
  });
});

describe("validation du renommage", () => {
  it("accepte un nouveau nom libre, et garder son propre nom", () => {
    expect(validateBotRename({ name: "Atlas 2", subtitle: "" }, AGENTS, "atlas")).toEqual({});
    expect(validateBotRename({ name: "  atlas ", subtitle: "Meta · code" }, AGENTS, "atlas")).toEqual({});
  });

  it("refuse un nom trop court, trop long ou déjà porté par un autre agent (accents et casse ignorés)", () => {
    expect(validateBotRename({ name: "x", subtitle: "" }, AGENTS, "atlas").name).toMatch(/au moins 2/);
    expect(validateBotRename({ name: "a".repeat(41), subtitle: "" }, AGENTS, "atlas").name).toMatch(/40/);
    expect(validateBotRename({ name: "céo", subtitle: "" }, AGENTS, "atlas").name).toMatch(/déjà ce nom/);
    expect(validateBotRename({ name: "Maestro", subtitle: "" }, AGENTS, "atlas").name).toMatch(/déjà ce nom/);
  });

  it("refuse un rôle trop long et nettoie ce qui part au serveur", () => {
    const errors = validateBotRename({ name: "Atlas", subtitle: "a".repeat(81) }, AGENTS, "atlas");
    expect(hasRenameErrors(errors)).toBe(true);
    expect(cleanBotRename({ name: "  Atlas   Code ", subtitle: "  " })).toEqual({ name: "Atlas Code" });
    expect(cleanBotRename({ name: "Atlas", subtitle: " Meta ·  code " })).toEqual({ name: "Atlas", subtitle: "Meta · code" });
  });
});

describe("activité dans le salon courant", () => {
  it("compte ses messages texte, son dernier message, ses faits, ses skills et ses étiquettes", () => {
    const messages = [
      message({ id: "m2", ts: 300, text: "dernier", chips: [{ kind: "branch", label: "muse/x" }, { kind: "check", label: "tests" }] }),
      message({ id: "m1", ts: 100, text: "premier" }),
      message({ id: "m3", authorId: "ceo", ts: 400 }),
      message({ id: "m4", kind: "system", ts: 500 }),
    ];
    const activity = botActivity(ATLAS, messages, [fact(), fact({ id: "f2", source: "Admin" })], [skill(), skill({ id: "s2", owner: "ceo" })]);
    expect(activity.messageCount).toBe(2);
    expect(activity.lastMessage?.text).toBe("dernier");
    expect(activity.firstMessageTs).toBe(100);
    expect(activity.facts).toHaveLength(1);
    expect(activity.skills).toHaveLength(1);
    expect(activity.chipCount).toBe(2);
    expect(messages[0].id).toBe("m2"); // la liste d'entrée n'est pas triée sur place
  });

  it("un bot silencieux donne un état vide, jamais de chiffres inventés", () => {
    const activity = botActivity(CEO, [], [], []);
    expect(activity).toEqual({ messageCount: 0, lastMessage: null, firstMessageTs: null, facts: [], skills: [], chipCount: 0 });
    expect(formatBotDate(null)).toBe("jamais");
    expect(formatBotDate(0)).toBe("jamais");
  });
});
