/** Un salon sans liste `botIds` (anciens salons, « Général ») accueille tous les bots du compte ; avec une liste, seulement ceux-là. */
export const inRoom = (botIds: unknown, botId: string): boolean => !Array.isArray(botIds) || botIds.includes(botId);
