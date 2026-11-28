/**
 * Names shown in the interface. Set them in `.env.local` (see `.env.example`); keep them identical to the
 * server values in `functions/.env`.
 */
export const HUMAN_NAME: string = import.meta.env.VITE_HUMAN_NAME || "Admin";
export const AGENT_NAME: string = import.meta.env.VITE_AGENT_NAME || "Maestro";
