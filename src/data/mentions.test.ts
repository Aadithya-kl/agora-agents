import { describe, expect, it } from "vitest";
import { mentionsAgent, splitMentions } from "./mentions";

const KNOWN = [
  { id: "maestro", name: "Maestro" },
  { id: "muse", name: "muse Code (salon)" },
  { id: "muse2", name: "muse" },
  { id: "claude", name: "Claude Code (salon)" },
  { id: "human", name: "Admin" },
];
const view = (text: string) => splitMentions(text, KNOWN).map((s) => (s.mention ? `[${s.mention.id}:${s.text}]` : s.text)).join("");

describe("mentions mises en avant dans les messages", () => {
  it("reconnaît les noms simples, avec espaces et parenthèses, sans tenir compte de la casse", () => {
    expect(view("@Maestro où on en est ?")).toBe("[maestro:@Maestro] où on en est ?");
    expect(view("@muse Code (salon) construis l'écran")).toBe("[muse:@muse Code (salon)] construis l'écran");
    expect(view("salut @CLAUDE code (SALON) !")).toBe("salut [claude:@CLAUDE code (SALON)] !");
  });

  it("prend le nom le plus long : « @muse Code (salon) » n'est pas « @muse » suivi de texte", () => {
    expect(view("@muse Code (salon) et @muse")).toBe("[muse:@muse Code (salon)] et [muse2:@muse]");
  });

  it("plusieurs mentions dans un même message, ponctuation autour acceptée", () => {
    expect(view("(@Maestro) puis @Admin, ok ?")).toBe("([maestro:@Maestro]) puis [human:@Admin], ok ?");
  });

  it("n'invente rien : nom inconnu, adresse mail, mot collé ou @ seul restent du texte simple", () => {
    expect(view("@inconnu salut")).toBe("@inconnu salut");
    expect(view("écris à admin@Maestro.fr")).toBe("écris à admin@Maestro.fr");
    expect(view("@Maestrotte est là")).toBe("@Maestrotte est là"); // le nom ne doit pas couper un mot
    expect(view("un @ tout seul")).toBe("un @ tout seul");
    expect(view("")).toBe("");
  });

  it("mentionsAgent : sait si un message vise un agent précis", () => {
    expect(mentionsAgent("@Maestro propose un plan", KNOWN, "maestro")).toBe(true);
    expect(mentionsAgent("@Maestro propose un plan", KNOWN, "muse")).toBe(false);
  });
});
