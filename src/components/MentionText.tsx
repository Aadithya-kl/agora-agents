import { HUMAN } from "../data/agents";
import { splitMentions } from "../data/mentions";
import type { Agent } from "../types";

/** Texte d'un message avec ses mentions mises en avant (@Maestro, @muse Code (salon), @Admin…). */
export function MentionText({ text, agents }: { text: string; agents: Agent[] }) {
  const known = [...agents.map((a) => ({ id: a.id, name: a.name })), { id: HUMAN.id, name: HUMAN.name }];
  return (
    <>
      {splitMentions(text, known).map((s, i) =>
        s.mention ? (
          <span key={i} className={`mention-tag mention-tag--${s.mention.id === "orchestrator" ? "orchestrator" : s.mention.id === HUMAN.id ? "human" : "bot"}`}>
            {s.text}
          </span>
        ) : (
          s.text
        ),
      )}
    </>
  );
}
