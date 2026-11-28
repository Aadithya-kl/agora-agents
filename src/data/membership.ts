import type { Agent } from "../types";

/** `null` = salon sans liste : il accueille tous les bots du compte (anciens salons). */
export type RoomBotIds = string[] | null;

export const inRoom = (botIds: RoomBotIds, id: string) => botIds === null || botIds.includes(id);

/** Les bots d'un salon, parmi ceux du compte. */
export const roomBots = (accountBots: Agent[], botIds: RoomBotIds): Agent[] => accountBots.filter((b) => inRoom(botIds, b.id));

/** Ajoute ou retire un bot de la liste du salon (un salon sans liste devient une liste explicite). */
export function toggleBot(current: RoomBotIds, allIds: string[], id: string): string[] {
  const base = current ?? allIds;
  return base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
}
