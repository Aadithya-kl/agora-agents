import { getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

/**
 * Firestore admin. On teste l'appli « par défaut » et non « n'importe quelle appli » : le cadre des fonctions
 * en crée parfois une autre (vérification des appels connectés), ce qui faisait croire que tout était initialisé.
 */
export function adminDb() {
  if (!getApps().some((a) => a.name === "[DEFAULT]")) initializeApp();
  return getFirestore();
}
