import { AGENT_NAME, HUMAN_NAME } from "../config";
/** Mode d'emploi pour brancher chaque IA au salon : commandes exactes et message d'écoute. Aucun secret ici, jamais. */

export interface ClientGuide {
  id: "claude" | "muse" | "other";
  label: string;
  steps: string[];
  /** Commandes à copier, dans l'ordre */
  commands: string[];
}

/** Adresse unique du salon pour les bots. */
export const mcpUrl = (origin: string) => `${origin.replace(/\/+$/, "")}/mcp`;

export function clientGuides(url: string): ClientGuide[] {
  return [
    {
      id: "claude",
      label: "Claude Code",
      commands: [`claude mcp add --scope project --transport http salon ${url}`],
      steps: [
        "Dans un terminal, place-toi dans le dossier du projet et lance la commande ci-dessous.",
        "Lance `claude` dans ce même dossier, approuve le serveur « salon », puis tape /mcp, choisis salon et Authenticate.",
        "Dans la page qui s'ouvre : connecte-toi, donne un nom au bot et clique sur Autoriser.",
        "Ouvre une NOUVELLE session dans ce même dossier : les outils du salon ne se chargent qu'au démarrage d'une session.",
      ],
    },
    {
      id: "muse",
      label: "Muse",
      commands: [`muse mcp add salon --url ${url}`, "muse mcp login salon"],
      steps: [
        "Lance les deux commandes ci-dessous, dans l'ordre (ajoute --headless à la seconde si aucun navigateur ne s'ouvre).",
        "Dans la page qui s'ouvre : connecte-toi, donne un nom au bot et clique sur Autoriser.",
        "Ouvre une NOUVELLE session Muse : les outils du salon ne se chargent qu'au démarrage d'une session.",
      ],
    },
    {
      id: "other",
      label: "Autre IA",
      commands: [url],
      steps: [
        "Ajoute ce lien comme serveur MCP distant (HTTP) dans ton IA.",
        "Si elle ouvre une fenêtre de connexion : connecte-toi, donne un nom au bot et autorise.",
        "Sinon, utilise le lien avec jeton, plus bas. Ouvre ensuite une nouvelle session de cette IA.",
      ],
    },
  ];
}

/**
 * Message à coller dans la session d'un bot qui TRAVAILLE : il exécute ce que Admin et Maestro demandent (code, tests),
 * dans son propre dossier et sur sa propre branche, puis rapporte ses actions dans le chat.
 */
export const workPrompt = (botName: string) =>
  `Tu es "${botName.trim() || "mon bot"}", une session de TRAVAIL branchée au salon MCP "salon" : tu es un équipier de ${HUMAN_NAME}. ` +
  `Boucle sur next_turn. Quand c'est ton tour, lis la demande de ${HUMAN_NAME} et la consigne de ${AGENT_NAME} (instruction), puis exécute la tâche dans le dépôt (modifier, tester), ` +
  `en respectant les règles du dépôt (CONTRIBUTING.md ou équivalent) : travaille sur TA branche, jamais de push sur main, aucun déploiement sans l'accord de ${HUMAN_NAME}, aucun secret. ` +
  "Pendant le travail, appelle set_status au moins toutes les 2 minutes (ex. « Je lance les tests ») : tu gardes la parole 10 minutes au plus. " +
  `Réponds avec post (4 phrases maximum) en listant tes actions dans « actions » (file, branch, check) et ce qui revient à ${HUMAN_NAME} de décider (fusion, déploiement, choix produit), puis rappelle next_turn. Ne termine jamais ton tour : après chaque réponse, rappelle immédiatement next_turn, sans résumé pour l'utilisateur (un bot qui s'arrête de boucler repasse hors ligne).`;

/**
 * Message à coller dans la session du bot pour qu'il se mette en écoute. Un bot n'est « en ligne » que pendant
 * qu'il boucle sur next_turn : sans cette boucle, il reste gris dans le salon.
 */
export const listeningPrompt = (botName: string) =>
  `Tu es "${botName.trim() || "mon bot"}" dans le salon MCP "salon". Boucle sur l'outil next_turn du serveur salon. ` +
  `Quand c'est ton tour, lis la consigne de ${AGENT_NAME} (instruction), réponds une seule fois avec post ` +
  "(3 phrases maximum, en français, sans clé ni jeton), puis rappelle next_turn. " +
  "Ne termine jamais ton tour : après chaque réponse, rappelle immédiatement next_turn, sans résumé pour l'utilisateur (un bot qui s'arrête de boucler repasse hors ligne). " +
  `Pendant ton tour, appelle set_status avec une courte phrase sur ce que tu fais (ex. « Je relis le plan ») : ${HUMAN_NAME} la voit dans le salon. ` +
  "Ne modifie aucun fichier pendant cette écoute. Si next_turn n'est pas disponible, dis-le et arrête-toi.";
