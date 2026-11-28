import { AGENT_NAME } from "../config";
/** Description et étiquette d'un salon (design v2) : « Salon de développement » sous le titre, « tests » à côté du nom dans la liste. */
export const MAX_DESCRIPTION = 120;
export const MAX_TAG = 20;

export interface RoomMeta {
  description: string;
  tag: string;
}

const oneLine = (s: unknown, max: number) => (typeof s === "string" ? s.trim().replace(/\s+/g, " ").slice(0, max) : "");

/** Nettoie la description et l'étiquette (une ligne, bornées, vides acceptées = effacées). */
export function cleanRoomMeta(input: { description?: string; tag?: string }): RoomMeta {
  return { description: oneLine(input.description, MAX_DESCRIPTION), tag: oneLine(input.tag, MAX_TAG).toLowerCase() };
}

/** Lit ces champs depuis un salon stocké, sans rien supposer. */
export const metaFromData = (data: Record<string, unknown> | undefined): RoomMeta => cleanRoomMeta({ description: data?.description as string, tag: data?.tag as string });

/**
 * Sous-titre de l'en-tête : « Salon de développement · 3 bots et Maestro ». Sans description, seulement le décompte.
 * `botCount` : bots du salon (Maestro n'est pas comptée, elle est toujours là).
 */
export function roomSubtitle(description: string, botCount: number, orchestratorName = AGENT_NAME): string {
  const bots = botCount === 0 ? `aucun bot · ${orchestratorName}` : `${botCount} bot${botCount > 1 ? "s" : ""} et ${orchestratorName}`;
  return description ? `${description} · ${bots}` : bots;
}
