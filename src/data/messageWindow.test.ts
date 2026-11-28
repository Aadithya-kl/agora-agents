import { describe, expect, it } from "vitest";
import { MESSAGE_WINDOW, newestFirstToChronological } from "./messageWindow";
import type { Message } from "../types";

const msg = (id: string, ts: number): Message => ({ id, authorId: "human", kind: "text", text: id, ts });

describe("fenêtre des messages affichés", () => {
  it("remet en ordre chronologique les messages reçus du plus récent au plus ancien", () => {
    const received = [msg("c", 30), msg("b", 20), msg("a", 10)]; // tri décroissant, comme la requête Firestore
    expect(newestFirstToChronological(received).map((m) => m.id)).toEqual(["a", "b", "c"]);
  });

  it("ne modifie pas la liste d'origine et accepte une liste vide", () => {
    const received = [msg("b", 2), msg("a", 1)];
    newestFirstToChronological(received);
    expect(received.map((m) => m.id)).toEqual(["b", "a"]);
    expect(newestFirstToChronological([])).toEqual([]);
  });

  it("la fenêtre garde les 200 plus récents : sur 250 messages, les 50 plus anciens sortent, les nouveaux restent", () => {
    const all = Array.from({ length: 250 }, (_, i) => msg(`m${i}`, i)); // du plus ancien au plus récent
    const queryResult = [...all].reverse().slice(0, MESSAGE_WINDOW); // ce que renvoie orderBy("ts","desc") + limit(200)
    const shown = newestFirstToChronological(queryResult);
    expect(shown.length).toBe(200);
    expect(shown[0].id).toBe("m50");
    expect(shown.at(-1)?.id).toBe("m249"); // le tout dernier message est bien visible
  });
});
