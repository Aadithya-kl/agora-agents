import { describe, expect, it } from "vitest";
import { evaluateTest, TEST_TIMEOUT_MS, testMessage } from "./botTest";
import type { Message } from "../types";

const T0 = 1_000_000;
const msg = (authorId: string, kind: Message["kind"], text: string, ts: number): Message => ({ id: `${authorId}${ts}`, authorId, kind, text, ts });

describe("test de connexion d'un bot", () => {
  it("le message mentionne le bot par son nom et demande « ok »", () => {
    expect(testMessage("Muse Code")).toBe("@Muse Code Test de connexion : réponds seulement « ok ».");
  });

  it("en attente tant que rien n'est arrivé", () => {
    expect(evaluateTest([msg("human", "text", "test", T0)], "muse", "Muse Code", T0, T0 + 5_000)).toEqual({ state: "waiting" });
  });

  it("réponse du bot : ok, avec le délai en secondes", () => {
    const messages = [msg("human", "text", "test", T0), msg("muse", "text", "ok", T0 + 4_200)];
    expect(evaluateTest(messages, "muse", "Muse Code", T0, T0 + 5_000)).toEqual({ state: "ok", seconds: 4 });
  });

  it("une réponse plus ancienne que le test n'est pas comptée", () => {
    const messages = [msg("muse", "text", "ancienne réponse", T0 - 60_000)];
    expect(evaluateTest(messages, "muse", "Muse Code", T0, T0 + 1_000)).toEqual({ state: "waiting" });
  });

  it("Maestro dit que le bot est hors ligne ou muet : échec avec sa raison, sans attendre", () => {
    const off = [msg("orchestrator", "system", "Maestro · Muse Code est hors ligne (aucune manifestation depuis plus d'une minute). La main est à Admin.", T0 + 800)];
    const r = evaluateTest(off, "muse", "Muse Code", T0, T0 + 1_000);
    expect(r.state).toBe("failed");
    expect(r.state === "failed" && r.reason.startsWith("Muse Code est hors ligne")).toBe(true);
    const mute = [msg("orchestrator", "system", "Maestro · Muse Code n'a pas répondu (est-il connecté ?). La main est à Admin.", T0 + 90_000)];
    expect(evaluateTest(mute, "muse", "Muse Code", T0, T0 + 91_000).state).toBe("failed");
  });

  it("une note de Maestro sur un AUTRE bot ne compte pas", () => {
    const messages = [msg("orchestrator", "system", "Maestro · Claude Code est hors ligne (…)", T0 + 500)];
    expect(evaluateTest(messages, "muse", "Muse Code", T0, T0 + 1_000)).toEqual({ state: "waiting" });
  });

  it("sans réponse ni note après le délai : muet", () => {
    expect(evaluateTest([], "muse", "Muse Code", T0, T0 + TEST_TIMEOUT_MS + 1)).toEqual({ state: "timeout" });
  });
});
