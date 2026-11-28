import { describe, expect, it } from "vitest";
import { AUTO_REDIRECT_DELAY_MS, parseRedirect, shouldShowManualCode } from "./authorizeLogic";

describe("parseRedirect", () => {
  it("extrait code et state d'un retour local typique (cas Atlas distant)", () => {
    const info = parseRedirect("http://127.0.0.1:8765/callback?code=CODE123&state=xyz");
    expect(info).toMatchObject({ code: "CODE123", state: "xyz", isLocal: true, host: "127.0.0.1" });
    expect(shouldShowManualCode(info)).toBe(true);
  });

  it("reconnaît localhost, ses sous-domaines et ::1 comme locaux", () => {
    expect(parseRedirect("http://localhost:51234/oauth/callback/jeton?code=a").isLocal).toBe(true);
    expect(parseRedirect("http://bot.localhost/cb?code=a").isLocal).toBe(true);
    expect(parseRedirect("http://[::1]:8765/cb?code=a").isLocal).toBe(true);
  });

  it("un retour https distant reste automatique : aucun affichage de code", () => {
    const info = parseRedirect("https://bot.example.com/callback?code=CODE123&state=xyz");
    expect(info).toMatchObject({ code: "CODE123", isLocal: false, host: "bot.example.com" });
    expect(shouldShowManualCode(info)).toBe(false);
  });

  it("un retour d'erreur (refus) ne montre jamais de code, même en local", () => {
    const info = parseRedirect("http://127.0.0.1:8765/callback?error=access_denied&state=xyz");
    expect(info.code).toBeNull();
    expect(shouldShowManualCode(info)).toBe(false);
  });

  it("une adresse illisible ou sans code ne montre rien", () => {
    expect(parseRedirect("pas une adresse")).toMatchObject({ code: null, isLocal: false, host: "" });
    expect(shouldShowManualCode(parseRedirect("http://127.0.0.1:8765/callback"))).toBe(false);
    expect(shouldShowManualCode(parseRedirect(""))).toBe(false);
  });

  it("le délai de redirection automatique laisse le temps de copier sans faire attendre les bots locaux", () => {
    expect(AUTO_REDIRECT_DELAY_MS).toBeGreaterThanOrEqual(5_000);
    expect(AUTO_REDIRECT_DELAY_MS).toBeLessThanOrEqual(30_000);
  });

  it("un hôte qui ressemble à localhost sans l'être n'est pas local", () => {
    expect(parseRedirect("https://localhost.evil.example/cb?code=a").isLocal).toBe(false);
    expect(parseRedirect("https://127.0.0.1.evil.example/cb?code=a").isLocal).toBe(false);
  });
});
