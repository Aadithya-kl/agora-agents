/** Les 4 écrans du salon (design v2) : un seul endroit pour l'ordre, les libellés et la navigation clavier. */
export const ROOM_TABS = [
  { id: "conversation", label: "Conversation" },
  { id: "contexte", label: "Contexte" },
  { id: "skills", label: "Skills" },
  { id: "memoire", label: "Mémoire" },
] as const;

export type RoomTab = (typeof ROOM_TABS)[number]["id"];

const IDS = ROOM_TABS.map((t) => t.id) as RoomTab[];

/** Onglet à activer pour une touche de navigation (flèches, Début, Fin) ; null = touche ignorée. */
export function tabForKey(current: RoomTab, key: string): RoomTab | null {
  const i = IDS.indexOf(current);
  if (i < 0) return null;
  if (key === "ArrowRight") return IDS[(i + 1) % IDS.length];
  if (key === "ArrowLeft") return IDS[(i - 1 + IDS.length) % IDS.length];
  if (key === "Home") return IDS[0];
  if (key === "End") return IDS[IDS.length - 1];
  return null;
}

export const tabLabel = (tab: RoomTab): string => ROOM_TABS.find((t) => t.id === tab)?.label ?? tab;
