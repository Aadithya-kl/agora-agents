import { describe, expect, it } from "vitest";
import { botAgent, ORCHESTRATOR } from "./agents";
import { cleanTask, groupByStatus, ownerName, STATUS_LABEL, taskOwners } from "./plan";
import { MemoryRoomStore } from "./store";
import type { Task } from "../types";

const AGENTS = [botAgent("muse", { name: "Muse" }), botAgent("claude", { name: "Claude" }), ORCHESTRATOR];
const task = (over: Partial<Task>): Task => ({ id: "t", title: "x", owner: "muse", status: "todo", branch: null, updatedAt: 1, ...over });

describe("plan du projet", () => {
  it("nettoyage : titre borné et sans espaces en trop, état et branche valides, titre vide refusé", () => {
    expect(cleanTask({ title: "   ", owner: "muse" })).toBeNull();
    expect(cleanTask({ title: "x", owner: "" })).toBeNull();
    expect(cleanTask({ title: "  Fiche   d'un bot ", owner: "muse", status: "review", branch: " muse/fiche-bot " })).toEqual({ title: "Fiche d'un bot", owner: "muse", status: "review", branch: "muse/fiche-bot" });
    expect(cleanTask({ title: "x".repeat(300), owner: "muse" })?.title.length).toBe(100);
    expect(cleanTask({ title: "x", owner: "muse", branch: "pas valide !" })?.branch).toBeNull();
    expect(cleanTask({ title: "x", owner: "muse", status: "bizarre" as never })?.status).toBe("todo");
  });

  it("colonnes : chaque état a sa colonne, plus récentes d'abord", () => {
    const g = groupByStatus([task({ id: "a", status: "doing", updatedAt: 1 }), task({ id: "b", status: "doing", updatedAt: 5 }), task({ id: "c", status: "done" })]);
    expect(g.doing.map((t) => t.id)).toEqual(["b", "a"]);
    expect(g.done.length).toBe(1);
    expect(g.blocked).toEqual([]);
    expect(STATUS_LABEL.review).toBe("En revue");
  });

  it("propriétaires : Admin puis les bots ; Maestro n'en détient pas", () => {
    expect(taskOwners(AGENTS).map((o) => o.id)).toEqual(["human", "muse", "claude"]);
    expect(ownerName("human", AGENTS)).toBe("Admin");
    expect(ownerName("muse", AGENTS)).toBe("Muse");
    expect(ownerName("parti", AGENTS)).toBe("parti"); // jamais de nom inventé
  });

  it("store : ajouter, modifier, supprimer une tâche ; un titre vide est refusé", () => {
    const store = new MemoryRoomStore(AGENTS);
    expect(store.addTask({ title: " ", owner: "muse" })).toBe(false);
    expect(store.addTask({ title: "Explorateur de mémoire", owner: "muse" })).toBe(true);
    const id = store.getSnapshot().tasks[0].id;
    store.updateTask(id, { status: "doing", branch: "muse/explorateur-memoire" });
    store.updateTask(id, { title: "   " }); // refusé : le titre ne change pas
    const t = store.getSnapshot().tasks[0];
    expect([t.title, t.status, t.branch]).toEqual(["Explorateur de mémoire", "doing", "muse/explorateur-memoire"]);
    store.removeTask(id);
    expect(store.getSnapshot().tasks).toEqual([]);
  });
});
