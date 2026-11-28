import { httpsCallable } from "firebase/functions";
import { onAuthStateChanged, type User } from "firebase/auth";
import { useEffect, useState } from "react";
import { auth, functions } from "./firebase";

export type Session =
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "denied"; user: User } // compte valide mais pas membre du salon
  | { status: "member"; user: User };

const join = httpsCallable<unknown, { member: boolean; owner: boolean }>(functions, "joinSalon");

/**
 * Connexion (mail + mot de passe) puis adhésion au salon.
 * Chaque compte a son espace (salons + bots) ; la première connexion le prépare.
 */
export function useSession(): Session {
  const [session, setSession] = useState<Session>({ status: "loading" });

  useEffect(() => {
    let alive = true;
    const off = onAuthStateChanged(auth, (user) => {
      if (!user) return setSession({ status: "signedOut" });
      setSession({ status: "loading" });
      join()
        .then(({ data }) => alive && setSession(data.member ? { status: "member", user } : { status: "denied", user }))
        .catch((e) => {
          console.error("joinSalon", e);
          if (alive) setSession({ status: "denied", user });
        });
    });
    return () => {
      alive = false;
      off();
    };
  }, []);

  return session;
}

/** Messages d'erreur Firebase Auth en français. */
export function authErrorMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? "";
  if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")) return "Mail ou mot de passe incorrect.";
  if (code.includes("email-already-in-use")) return "Un compte existe déjà avec ce mail : connecte-toi.";
  if (code.includes("weak-password")) return "Mot de passe trop court (6 caractères minimum).";
  if (code.includes("invalid-email")) return "Ce mail n'est pas valide.";
  if (code.includes("too-many-requests")) return "Trop d'essais. Attends un peu puis réessaie.";
  if (code.includes("operation-not-allowed")) return "La connexion par mail n'est pas activée dans Firebase.";
  return "Connexion impossible. Réessaie.";
}
