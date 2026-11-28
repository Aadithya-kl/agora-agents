import { useState } from "react";
import { HUMAN } from "../data/agents";
import type { MemoryFact, RoomState } from "../types";
import { MemoryExplorer } from "./MemoryExplorer";
import { SkillsLibrary, type SkillActions } from "./SkillsLibrary";

const MAX_FACT = 600;

interface MemoryActions {
  onAdd: (text: string) => void;
  onUpdate: (id: string, text: string) => void;
  onRemove: (id: string) => void;
}

/** Un fait de la mémoire : lecture, modification sur place, suppression avec confirmation. */
function Fact({ f, onUpdate, onRemove }: { f: MemoryFact } & Pick<MemoryActions, "onUpdate" | "onRemove">) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(f.text);
  const [confirming, setConfirming] = useState(false);

  if (editing) {
    return (
      <li>
        <textarea value={draft} maxLength={MAX_FACT} rows={4} autoFocus onChange={(e) => setDraft(e.target.value)} />
        <div className="fact__actions">
          <button
            disabled={!draft.trim()}
            onClick={() => {
              onUpdate(f.id, draft.trim());
              setEditing(false);
            }}
          >
            Enregistrer
          </button>
          <button
            onClick={() => {
              setDraft(f.text);
              setEditing(false);
            }}
          >
            Annuler
          </button>
        </div>
      </li>
    );
  }

  return (
    <li>
      {f.text} <span>(déposé par {f.source})</span>
      <div className="fact__actions">
        {confirming ? (
          <>
            <button className="fact__danger" onClick={() => onRemove(f.id)}>
              Supprimer définitivement
            </button>
            <button onClick={() => setConfirming(false)}>Annuler</button>
          </>
        ) : (
          <>
            <button
              onClick={() => {
                setDraft(f.text);
                setEditing(true);
              }}
            >
              Modifier
            </button>
            <button onClick={() => setConfirming(true)}>Supprimer</button>
          </>
        )}
      </div>
    </li>
  );
}

/** `view` : quelles sections afficher (onglets du design v2) ; « all » = ancien panneau droit complet. */
export function SidePanel({ room, roomName = "salon", view = "all", onAdd, onUpdate, onRemove, ...skillActions }: { room: RoomState; roomName?: string; view?: "all" | "memory" | "skills" } & MemoryActions & SkillActions) {
  const showMemory = view === "all" || view === "memory";
  const showSkills = view === "all" || view === "skills";
  const [adding, setAdding] = useState(false);
  const [exploring, setExploring] = useState(false);
  const [draft, setDraft] = useState("");

  const add = () => {
    const text = draft.trim();
    if (!text) return;
    onAdd(text);
    setDraft("");
    setAdding(false);
  };

  return (
    <aside className="panel">
      {showMemory && (<>
      <h2 className="eyebrow">MÉMOIRE PARTAGÉE DU SALON</h2>
      {adding ? (
        <div className="fact__new">
          <textarea value={draft} maxLength={MAX_FACT} rows={3} autoFocus placeholder="Un fait, une décision, une règle à retenir…" onChange={(e) => setDraft(e.target.value)} />
          <div className="fact__actions">
            <button disabled={!draft.trim()} onClick={add}>
              Ajouter
            </button>
            <button
              onClick={() => {
                setDraft("");
                setAdding(false);
              }}
            >
              Annuler
            </button>
          </div>
        </div>
      ) : (
        <button className="fact__add" onClick={() => setAdding(true)}>
          + Ajouter un fait
        </button>
      )}
      {room.memory.length === 0 && <p className="limit">Rien en mémoire pour l'instant.</p>}
      <button className="fact__add" onClick={() => setExploring(true)}>
        Explorer la mémoire
      </button>
      <ul className="facts">
        {room.memory.map((f) => (
          <Fact key={f.id} f={f} onUpdate={onUpdate} onRemove={onRemove} />
        ))}
      </ul>

      </>)}
      {showSkills && <SkillsLibrary room={room} {...skillActions} />}
      {exploring && (
        <MemoryExplorer
          facts={room.memory}
          agents={[...room.agents, ...room.accountBots.filter((b) => !room.agents.some((a) => a.id === b.id))]}
          roomName={roomName}
          onUpdate={onUpdate}
          onRemove={onRemove}
          onClose={() => setExploring(false)}
        />
      )}
    </aside>
  );
}

/** Auteur d'un fait ajouté à la main. */
export const HUMAN_SOURCE = HUMAN.name;
