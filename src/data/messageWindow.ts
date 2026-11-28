import type { Message } from "../types";

/** Nombre de messages gardés à l'écran : les plus récents du salon. */
export const MESSAGE_WINDOW = 200;

/**
 * Firestore renvoie les messages du plus récent au plus ancien (tri décroissant, limité à MESSAGE_WINDOW) ;
 * l'interface les veut dans l'ordre chronologique. À égalité de date, l'ordre d'origine est conservé.
 */
export function newestFirstToChronological(messages: Message[]): Message[] {
  return [...messages].reverse();
}
