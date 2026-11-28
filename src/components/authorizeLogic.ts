/**
 * Fin d'autorisation OAuth pour les bots distants : quand l'adresse de retour est locale
 * (`127.0.0.1` / `localhost`), le navigateur du propriétaire n'atteint le bot que si celui-ci
 * tourne sur sa propre machine. S'il est distant (VM, cloud), rien n'écoute en local :
 * on affiche donc le code d'autorisation pour qu'il le donne à son bot à la main.
 * Le code seul ne suffit pas à obtenir un jeton : il est à usage unique et l'échange exige
 * le `code_verifier` PKCE que seul le bot possède (vérifié côté serveur, hors de ce fichier).
 */

export interface RedirectInfo {
  /** Adresse de retour complète renvoyée par le serveur (telle quelle). */
  url: string;
  /** `code` si l'autorisation a réussi, sinon null (refus/erreur ou adresse illisible). */
  code: string | null;
  /** Paramètre anti-rejeu du client, à redonner avec le code si le bot le demande. */
  state: string | null;
  /** Vrai si l'adresse de retour pointe sur la machine du propriétaire (127.0.0.1, localhost, ::1). */
  isLocal: boolean;
  /** Nom d'hôte de l'adresse de retour (chaîne vide si l'adresse est illisible). */
  host: string;
}

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

/** Lit l'adresse de retour OAuth. Une adresse illisible donne `code: null` : on ne montre alors aucun code. */
export function parseRedirect(redirectUrl: string): RedirectInfo {
  try {
    const url = new URL(redirectUrl);
    const host = url.hostname.toLowerCase();
    return {
      url: redirectUrl,
      code: url.searchParams.get("error") ? null : url.searchParams.get("code"),
      state: url.searchParams.get("state"),
      isLocal: LOCAL_HOSTS.has(host) || host.endsWith(".localhost"),
      host,
    };
  } catch {
    return { url: redirectUrl, code: null, state: null, isLocal: false, host: "" };
  }
}

/**
 * Faut-il afficher la page « donne ce code à ton bot » au lieu de rediriger tout de suite ?
 * Oui seulement pour un retour local avec code : un retour distant (https) doit rester automatique,
 * et sans code (refus, erreur) il n'y a rien à transmettre. Même sur cette page, un bouton permet
 * de suivre la redirection locale pour les bots qui tournent sur la machine du propriétaire.
 */
export const shouldShowManualCode = (info: RedirectInfo): boolean => info.isLocal && !!info.code;

/**
 * Délai avant la redirection automatique vers l'adresse locale, une fois la page de code affichée :
 * les bots de la machine du propriétaire (Claude Code, Muse) ne doivent pas exiger un clic de plus,
 * tandis que le propriétaire d'un bot distant a le temps de copier le code — copier annule la redirection.
 */
export const AUTO_REDIRECT_DELAY_MS = 10_000;
