import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
import { useState } from "react";
import { authErrorMessage } from "../auth";
import { auth } from "../firebase";

export function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setInfo("");
    try {
      if (mode === "in") await signInWithEmailAndPassword(auth, email.trim(), password);
      else await createUserWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    setError("");
    setInfo("");
    if (!email.trim()) return setError("Écris d'abord ton mail ci-dessus.");
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfo("Un mail de réinitialisation vient de t'être envoyé.");
    } catch (err) {
      setError(authErrorMessage(err));
    }
  };

  return (
    <main className="gate">
      <form className="gate__card" onSubmit={submit}>
        <h1>Salon des agents</h1>
        <p>{mode === "in" ? "Connecte-toi pour entrer dans le salon." : "Crée ton compte : tu auras tes propres salons et tes propres bots."}</p>
        <label>
          Mail
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Mot de passe
          <input type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="gate__error">{error}</p>}
        {info && <p className="gate__info">{info}</p>}
        <button type="submit" disabled={busy}>
          {mode === "in" ? "Se connecter" : "Créer le compte"}
        </button>
        <div className="gate__links">
          <a onClick={() => setMode(mode === "in" ? "up" : "in")}>{mode === "in" ? "Première connexion ? Créer le compte" : "J'ai déjà un compte"}</a>
          {mode === "in" && <a onClick={() => void reset()}>Mot de passe oublié</a>}
        </div>
      </form>
    </main>
  );
}

export function Denied({ email, onSignOut }: { email: string | null; onSignOut: () => void }) {
  return (
    <main className="gate">
      <div className="gate__card">
        <h1>Connexion incomplète</h1>
        <p>Impossible de préparer l'espace du compte {email ?? "connecté"}. Vérifie que cette adresse est autorisée sur cette instance (ALLOWED_EMAILS) et que les fonctions sont déployées.</p>
        <button onClick={onSignOut}>Se déconnecter</button>
      </div>
    </main>
  );
}
