import { describe, expect, it } from "vitest";
import { cleanRoomName, MAX_ROOM_NAME, roomNameError } from "./roomName";

describe("nom de salon", () => {
  it("nettoie les espaces et le # de tête", () => {
    expect(cleanRoomName("  #  dev.   Logiciel ")).toBe("dev. Logiciel");
  });

  it("tronque à la limite des règles Firestore", () => {
    expect(cleanRoomName("a".repeat(100))).toHaveLength(MAX_ROOM_NAME);
  });

  it("refuse un nom vide", () => {
    expect(roomNameError("   ")).toBe("Donne un nom au salon.");
    expect(roomNameError("#")).toBe("Donne un nom au salon.");
  });

  it("refuse le nom d'un autre salon, sans tenir compte de la casse", () => {
    expect(roomNameError("Dev. logiciel", ["Général", "dev. Logiciel"])).toBe("Un autre salon porte déjà ce nom.");
  });

  it("accepte un nom libre, ou son propre nom (absent des autres)", () => {
    expect(roomNameError("dev. Logiciel", ["Général"])).toBeNull();
  });
});
