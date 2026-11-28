import { describe, expect, test } from "vitest";
import { prepareRename } from "./renameRoomLogic";

describe("prepareRename", () => {
  test("nom valide : nettoyé (# de tête, espaces) et accepté", () => {
    expect(prepareRename("test", "  # dev.   Logiciel ", ["général"])).toEqual({ ok: true, name: "dev. Logiciel" });
  });

  test("nom vide ou doublon d'un autre salon : refusés avec le message de la couche données", () => {
    expect(prepareRename("test", "   ")).toEqual({ ok: false, error: "Donne un nom au salon." });
    expect(prepareRename("test", "Général", ["général"])).toEqual({ ok: false, error: "Un autre salon porte déjà ce nom." });
  });

  test("même nom que le salon courant (à la casse près) : rien à renommer", () => {
    expect(prepareRename("test", "TEST")).toEqual({ ok: false, error: "Le salon porte déjà ce nom." });
    expect(prepareRename("dev. Logiciel", "dev. Logiciel", ["test"])).toEqual({ ok: false, error: "Le salon porte déjà ce nom." });
  });
});
