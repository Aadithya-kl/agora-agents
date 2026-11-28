import assert from "node:assert/strict";
import { test } from "node:test";
import { inRoom } from "./membership.js";

test("salon sans liste : tous les bots ; avec une liste : seulement ceux-là", () => {
  assert.equal(inRoom(undefined, "muse"), true);
  assert.equal(inRoom(null, "muse"), true);
  assert.equal(inRoom(["claude"], "muse"), false);
  assert.equal(inRoom(["claude", "muse"], "muse"), true);
  assert.equal(inRoom([], "muse"), false);
});
