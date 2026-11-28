import { useEffect } from "react";

/** Ferme une modale avec la touche Échap, comme le bouton « Fermer » ou un clic hors de la carte. */
export function useEscapeClose(onClose: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
}
