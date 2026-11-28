import { adminDb } from "./admin.js";

/** Appels à l'IA par compte et par jour (AI_DAILY_LIMIT dans `functions/.env`). */
export const AI_DAILY_LIMIT = Number(process.env.AI_DAILY_LIMIT) || 400;

/** Compteur du jour : logique pure (testable). null = plafond atteint. */
export function nextUsage(prev: { day?: string; count?: number } | undefined, day: string, limit = AI_DAILY_LIMIT) {
  const count = prev?.day === day ? (prev.count ?? 0) : 0;
  return count >= limit ? null : { day, count: count + 1 };
}

/** Compte un appel à l'IA pour ce compte ; false si son plafond du jour est atteint. */
export async function consumeAiCall(uid: string, now = Date.now()): Promise<boolean> {
  const db = adminDb();
  const ref = db.doc(`users/${uid}`);
  const day = new Date(now).toISOString().slice(0, 10);
  return db.runTransaction(async (tx) => {
    const next = nextUsage((await tx.get(ref)).data()?.aiUsage, day);
    if (!next) return false;
    tx.set(ref, { aiUsage: next }, { merge: true });
    return true;
  });
}
