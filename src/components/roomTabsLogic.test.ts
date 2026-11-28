import { describe, expect, test } from "vitest";
import { ROOM_TABS, tabForKey, tabLabel } from "./roomTabsLogic";

describe("roomTabsLogic", () => {
  test("ordre et libellés des 4 écrans du design v2", () => {
    expect(ROOM_TABS.map((t) => t.label)).toEqual(["Conversation", "Contexte", "Skills", "Mémoire"]);
    expect(tabLabel("memoire")).toBe("Mémoire");
  });

  test("flèches : navigation circulaire ; Début/Fin ; autres touches ignorées", () => {
    expect(tabForKey("conversation", "ArrowRight")).toBe("contexte");
    expect(tabForKey("memoire", "ArrowRight")).toBe("conversation");
    expect(tabForKey("conversation", "ArrowLeft")).toBe("memoire");
    expect(tabForKey("skills", "Home")).toBe("conversation");
    expect(tabForKey("skills", "End")).toBe("memoire");
    expect(tabForKey("skills", "Enter")).toBeNull();
    expect(tabForKey("skills", "a")).toBeNull();
  });
});
