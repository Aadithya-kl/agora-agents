import { cleanRoomName, roomNameError } from "../data/roomName";

export type PreparedRename = { ok: true; name: string } | { ok: false; error: string };

/**
 * Prépare un renommage de salon côté interface : même validation que la couche données
 * (`roomNameError`), plus le cas « aucun changement » — renommer « test » en « test »
 * n'écrit rien et se dit clairement plutôt que de réussir en silence.
 * `otherNames` : les noms des AUTRES salons du compte (le salon courant exclu).
 */
export function prepareRename(currentName: string, rawName: string, otherNames: string[] = []): PreparedRename {
  const error = roomNameError(rawName, otherNames);
  if (error) return { ok: false, error };
  const name = cleanRoomName(rawName);
  if (name.toLowerCase() === cleanRoomName(currentName).toLowerCase()) {
    return { ok: false, error: "Le salon porte déjà ce nom." };
  }
  return { ok: true, name };
}
