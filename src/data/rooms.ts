import { addDoc, collection, doc, onSnapshot, query, updateDoc, where } from "firebase/firestore";
import { useEffect, useState } from "react";
import { db } from "../firebase";
import { cleanRoomName, roomNameError } from "./roomName";
import { cleanRoomMeta, metaFromData } from "./roomMeta";

export { cleanRoomName };

export interface RoomInfo {
  id: string;
  name: string;
  createdAt: number;
  /** « Salon de développement » (sous le titre) ; "" = aucune */
  description: string;
  /** « tests » (à côté du nom dans la liste) ; "" = aucune */
  tag: string;
}

/** Les salons du compte connecté (triés du plus ancien au plus récent ; pas d'index composite nécessaire). */
export function useRooms(uid: string): RoomInfo[] | null {
  const [rooms, setRooms] = useState<RoomInfo[] | null>(null);
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, "rooms"), where("ownerUid", "==", uid)),
        (s) =>
          setRooms(
            s.docs
              .map((d) => ({ id: d.id, name: String(d.data().name ?? d.id), createdAt: Number(d.data().createdAt) || 0, ...metaFromData(d.data()) }))
              .sort((a, b) => a.createdAt - b.createdAt),
          ),
        (e) => console.error("rooms", e),
      ),
    [uid],
  );
  return rooms;
}

/** `botIds` : les bots invités dès la création (modifiable ensuite). Sans liste, le salon accueille tous les bots du compte. */
export async function createRoom(uid: string, rawName: string, botIds?: string[]): Promise<string> {
  const name = cleanRoomName(rawName);
  if (!name) throw new Error("Donne un nom au salon.");
  const ref = await addDoc(collection(db, "rooms"), {
    ownerUid: uid,
    name,
    createdAt: Date.now(),
    ...(botIds ? { botIds } : {}),
    turn: { state: "idle", speakerId: null, turnsSinceHuman: 0 },
  });
  return ref.id;
}

/**
 * Renomme un salon (réservé à son propriétaire par `firestore.rules`). `otherNames` : les noms des autres salons du compte,
 * pour refuser un doublon. Seul le nom change : messages, mémoire, bots et tour en cours restent intacts.
 */
export async function renameRoom(roomId: string, rawName: string, otherNames: string[] = []): Promise<string> {
  const error = roomNameError(rawName, otherNames);
  if (error) throw new Error(error);
  const name = cleanRoomName(rawName);
  await updateDoc(doc(db, "rooms", roomId), { name });
  return name;
}

/** Change la description et l'étiquette d'un salon (réservé à son propriétaire par `firestore.rules`) ; vide = effacé. */
export async function updateRoomMeta(roomId: string, input: { description?: string; tag?: string }): Promise<void> {
  const { description, tag } = cleanRoomMeta(input);
  await updateDoc(doc(db, "rooms", roomId), { description, tag });
}
