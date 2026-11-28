/** Mentions « @nom » dans un texte : on retrouve les noms connus (même avec espaces ou parenthèses, ex. « @muse Code (salon) »). */

export interface Mentionable {
  id: string;
  name: string;
}

export interface TextSegment {
  text: string;
  /** Présent quand ce morceau est une mention d'un nom connu */
  mention?: Mentionable;
}

const isWordChar = (c: string | undefined) => !!c && /[\p{L}\p{N}_]/u.test(c);

/**
 * Découpe `text` en morceaux : texte simple et mentions reconnues. Une mention commence par « @ » en début de texte ou
 * après un espace ou une ponctuation, suit exactement un nom connu (casse ignorée, nom le plus long d'abord) et ne
 * coupe pas un mot. Un « @truc » inconnu reste du texte simple : on ne met jamais en avant un nom qui n'existe pas.
 */
export function splitMentions(text: string, known: Mentionable[]): TextSegment[] {
  const names = [...known].filter((k) => k.name.trim()).sort((a, b) => b.name.length - a.name.length);
  const out: TextSegment[] = [];
  let plain = "";
  let i = 0;
  while (i < text.length) {
    if (text[i] === "@" && !isWordChar(text[i - 1])) {
      const rest = text.slice(i + 1);
      const hit = names.find((k) => rest.toLowerCase().startsWith(k.name.toLowerCase()) && !isWordChar(rest[k.name.length]));
      if (hit) {
        if (plain) out.push({ text: plain }), (plain = "");
        out.push({ text: text.slice(i, i + 1 + hit.name.length), mention: hit });
        i += 1 + hit.name.length;
        continue;
      }
    }
    plain += text[i];
    i += 1;
  }
  if (plain) out.push({ text: plain });
  return out;
}

/** La mention vise-t-elle l'agent `id` ? (utile pour colorer ou notifier) */
export const mentionsAgent = (text: string, known: Mentionable[], id: string): boolean => splitMentions(text, known).some((s) => s.mention?.id === id);
