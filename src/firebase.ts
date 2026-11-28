import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions } from "firebase/functions";

const app = initializeApp({
  // Valeurs factices en mode démo : aucun appel réseau n'est fait, mais le SDK refuse une configuration vide.
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "demo-api-key",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "demo-project.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "demo-project",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "demo-app",
});

export const db = getFirestore(app);
export const auth = getAuth(app);

export const functions = getFunctions(app, "europe-west1");
// En local, on appelle l'émulateur (la clé de l'IA (AI_API_KEY) se met dans functions/.secret.local).
if (import.meta.env.VITE_USE_EMULATOR === "true") connectFunctionsEmulator(functions, "127.0.0.1", 5001);
