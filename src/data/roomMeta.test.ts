import { describe, expect, it } from "vitest";
import { cleanRoomMeta, MAX_DESCRIPTION, MAX_TAG, metaFromData, roomSubtitle } from "./roomMeta";

describe("description et étiquette de salon", () => {
  it("nettoyage : une ligne, espaces réduits, étiquette en minuscules, bornes", () => {
    expect(cleanRoomMeta({ description: "  Salon   de\ndéveloppement ", tag: " Tests " })).toEqual({ description: "Salon de développement", tag: "tests" });
    expect(cleanRoomMeta({ description: "x".repeat(500), tag: "y".repeat(80) })).toEqual({ description: "x".repeat(MAX_DESCRIPTION), tag: "y".repeat(MAX_TAG) });
    expect(cleanRoomMeta({})).toEqual({ description: "", tag: "" }); // vide = effacé
  });

  it("lecture d'un salon stocké sans ces champs ou avec des champs abîmés : jamais d'erreur", () => {
    expect(metaFromData(undefined)).toEqual({ description: "", tag: "" });
    expect(metaFromData({ description: 42, tag: null })).toEqual({ description: "", tag: "" });
    expect(metaFromData({ description: "Tests de conversation", tag: "tests" })).toEqual({ description: "Tests de conversation", tag: "tests" });
  });

  it("sous-titre : description + décompte des bots (accord), Maestro toujours présente", () => {
    expect(roomSubtitle("Salon de développement", 3)).toBe("Salon de développement · 3 bots et Maestro");
    expect(roomSubtitle("Salon de développement", 1)).toBe("Salon de développement · 1 bot et Maestro");
    expect(roomSubtitle("", 2)).toBe("2 bots et Maestro");
    expect(roomSubtitle("Tests", 0)).toBe("Tests · aucun bot · Maestro");
  });
});
