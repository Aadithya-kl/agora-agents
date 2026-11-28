import { useState } from "react";
import { requestBotWake, setBotRest } from "../data/botsApi";
import type { Agent, RoomState } from "../types";
import { wakeAction } from "./wakeLogic";

/**
 * Bouton « Réveiller » / « Mettre en veille » d'un bot (barre de gauche et fiche du bot).
 * Dépose la demande sur la fiche du bot ; le lanceur local démarre ou arrête sa session.
 * Désactivé pendant l'envoi et tant qu'une demande attend la réponse du lanceur.
 */
export function WakeButton({ bot, presence, now, variant = "sidebar" }: {
  bot: Agent;
  presence: RoomState["presence"];
  now: number;
  variant?: "sidebar" | "profile";
}) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const action = wakeAction(bot, presence, now);
  if (!action) return null;

  const click = async () => {
    setSending(true);
    setError("");
    try {
      if (action.action === "lift-rest") await setBotRest(bot.id, null);
      else await requestBotWake(bot.id, action.action);
    } catch (e) {
      setError((e as Error).message || "Demande impossible.");
    } finally {
      setSending(false);
    }
  };

  return (
    <span className={`wake wake--${variant}`}>
      <button
        type="button"
        className="wake__btn"
        disabled={action.disabled || sending}
        title={action.action === "stop" ? `Endormir ${bot.name} (arrêter sa session via le lanceur)` : `Réveiller ${bot.name} (lancer sa session via le lanceur)`}
        onClick={(e) => {
          e.stopPropagation();
          void click();
        }}
      >
        {sending ? "Envoi…" : action.label}
      </button>
      {error && (
        <span className="wake__error" role="alert">
          Échec : {error}
        </span>
      )}
    </span>
  );
}
