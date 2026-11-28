import { describe, expect, it } from "vitest";
import { botAgent } from "./agents";
import { inRoom, roomBots, toggleBot } from "./membership";

const ALL = [botAgent("claude", { name: "Claude" }), botAgent("muse", { name: "Muse" }), botAgent("atlas", { name: "Atlas" })];
const ids = ALL.map((b) => b.id);

describe("bots d'un salon", () => {
  it("sans liste (ancien salon) : tous les bots du compte ; avec une liste : seulement ceux-là", () => {
    expect(roomBots(ALL, null).map((b) => b.id)).toEqual(ids);
    expect(roomBots(ALL, ["muse"]).map((b) => b.id)).toEqual(["muse"]);
    expect(roomBots(ALL, []).map((b) => b.id)).toEqual([]);
    expect(inRoom(null, "x")).toBe(true);
    expect(inRoom(["muse"], "claude")).toBe(false);
  });

  it("ajouter / retirer : un salon sans liste devient une liste explicite", () => {
    expect(toggleBot(null, ids, "muse")).toEqual(["claude", "atlas"]);
    expect(toggleBot(["muse"], ids, "claude")).toEqual(["muse", "claude"]);
    expect(toggleBot(["muse", "claude"], ids, "muse")).toEqual(["claude"]);
  });
});
