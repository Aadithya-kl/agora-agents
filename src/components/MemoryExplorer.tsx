import { AGENT_NAME, HUMAN_NAME } from "../config";
import { useEffect, useMemo, useState } from "react";
import type { Agent, MemoryFact } from "../types";
import { useEscapeClose } from "./modalHooks";
import {
  ALL_AUTHORS,
  authorCategory,
  CATEGORY_LABELS,
  countByCategory,
  distinctSources,
  exportFileName,
  filterFacts,
  formatFactDate,
  formatMemoryExport,
  MAX_FACT_TEXT,
  sortFacts,
  type AuthorCategory,
  type MemorySort,
} from "./memoryLogic";

interface MemoryExplorerProps {
  facts: MemoryFact[];
  /** Agents connus (bots du salon et du compte) : sert à classer les auteurs, jamais à inventer un fait. */
  agents: Agent[];
  roomName: string;
  onUpdate: (id: string, text: string) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
}

/** Un fait dans l'explorateur : lecture, modification sur place, suppression avec confirmation (comme le panneau). */
function ExploredFact({ fact, agents, onUpdate, onRemove }: { fact: MemoryFact; agents: Agent[]; onUpdate: MemoryExplorerProps["onUpdate"]; onRemove: MemoryExplorerProps["onRemove"] }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(fact.text);
  const [confirming, setConfirming] = useState(false);
  const category = authorCategory(fact.source, agents);

  return (
    <li className="botrow">
      {editing ? (
        <>
          <textarea value={draft} maxLength={MAX_FACT_TEXT} rows={3} autoFocus onChange={(e) => setDraft(e.target.value)} />
          <div className="fact__actions">
            <button
              disabled={!draft.trim()}
              onClick={() => {
                onUpdate(fact.id, draft.trim());
                setEditing(false);
              }}
            >
              Enregistrer
            </button>
            <button
              onClick={() => {
                setDraft(fact.text);
                setEditing(false);
              }}
            >
              Annuler
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="memoryx__text">{fact.text}</p>
          <p className="memoryx__meta">
            <span className={`memoryx__cat memoryx__cat--${category}`}>{CATEGORY_LABELS[category]}</span> déposé par {fact.source} · {formatFactDate(fact.ts)}
          </p>
          <div className="fact__actions">
            {confirming ? (
              <>
                <button className="fact__danger" onClick={() => onRemove(fact.id)}>
                  Supprimer définitivement
                </button>
                <button onClick={() => setConfirming(false)}>Annuler</button>
              </>
            ) : (
              <>
                <button
                  onClick={() => {
                    setDraft(fact.text);
                    setEditing(true);
                  }}
                >
                  Modifier
                </button>
                <button onClick={() => setConfirming(true)}>Supprimer</button>
              </>
            )}
          </div>
        </>
      )}
    </li>
  );
}

/**
 * Explorateur de la mémoire partagée du salon : recherche sans accents, filtre par auteur
 * (Admin, Maestro, bots, autres), tri par date, export Markdown des faits affichés.
 * Lecture seule sur les données sauf Modifier/Supprimer, qui passent par le store (props).
 */
export function MemoryExplorer({ facts, agents, roomName, onUpdate, onRemove, onClose }: MemoryExplorerProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>(ALL_AUTHORS);
  const [source, setSource] = useState<string>(ALL_AUTHORS);
  const [sort, setSort] = useState<MemorySort>("recent");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  useEscapeClose(onClose);

  const counts = useMemo(() => countByCategory(facts, agents), [facts, agents]);
  const sources = useMemo(() => distinctSources(facts, agents), [facts, agents]);
  const visible = useMemo(() => sortFacts(filterFacts(facts, agents, { query, category, source }), sort), [facts, agents, query, category, source, sort]);
  const hasFilters = query.trim() !== "" || category !== ALL_AUTHORS || source !== ALL_AUTHORS;

  const reset = () => {
    setQuery("");
    setCategory(ALL_AUTHORS);
    setSource(ALL_AUTHORS);
  };

  const exportText = () => formatMemoryExport(visible, roomName, Date.now());

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportText()], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = exportFileName(roomName);
    a.click();
    URL.revokeObjectURL(url);
  };

  const copy = async () => {
    setError("");
    try {
      await navigator.clipboard.writeText(exportText());
      setCopied(true);
    } catch {
      setError("Copie impossible dans ce navigateur : utilise « Télécharger ».");
    }
  };

  return (
    <div className="modal" onClick={onClose}>
      <div className="modal__card memoryx" role="dialog" aria-label={`Mémoire partagée de #${roomName}`} onClick={(e) => e.stopPropagation()}>
        <h2>Mémoire partagée de #{roomName}</h2>
        <p className="modal__muted">
          {facts.length} fait{facts.length > 1 ? "s" : ""} dans ce salon. La recherche ignore les accents et la casse ; l'export contient les faits affichés ci-dessous, dans l'ordre du tri.
        </p>

        <div className="memoryx__filters">
          <label className="skill__field">
            Rechercher
            <input type="search" value={query} placeholder="Un mot du fait ou de son auteur…" autoFocus onChange={(e) => setQuery(e.target.value)} />
          </label>
          <label className="skill__field">
            Auteurs
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value={ALL_AUTHORS}>Tous les auteurs ({facts.length})</option>
              {(Object.keys(CATEGORY_LABELS) as AuthorCategory[]).map(
                (c) =>
                  counts[c] > 0 && (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[c]} ({counts[c]})
                    </option>
                  ),
              )}
            </select>
          </label>
          <label className="skill__field">
            Auteur précis
            <select value={source} onChange={(e) => setSource(e.target.value)}>
              <option value={ALL_AUTHORS}>Sans précision</option>
              {sources.map((s) => (
                <option key={s.source} value={s.source}>
                  {s.source} ({s.count})
                </option>
              ))}
            </select>
          </label>
          <label className="skill__field">
            Tri
            <select value={sort} onChange={(e) => setSort(e.target.value as MemorySort)}>
              <option value="recent">Plus récents d'abord</option>
              <option value="oldest">Plus anciens d'abord</option>
              <option value="author">Par auteur</option>
            </select>
          </label>
        </div>

        <div className="memoryx__bar">
          <span className="modal__muted">
            {visible.length} fait{visible.length > 1 ? "s affichés" : " affiché"} sur {facts.length}
          </span>
          {hasFilters && <button onClick={reset}>Réinitialiser les filtres</button>}
          <button disabled={visible.length === 0} onClick={() => void copy()}>
            {copied ? "Copié" : "Copier l'export"}
          </button>
          <button disabled={visible.length === 0} onClick={download}>
            Télécharger (.md)
          </button>
        </div>
        {error && <p className="gate__error">{error}</p>}

        {facts.length === 0 ? (
          <p className="modal__muted">Rien en mémoire pour l'instant dans ce salon. Les faits déposés par {HUMAN_NAME}, {AGENT_NAME} et les bots apparaîtront ici.</p>
        ) : visible.length === 0 ? (
          <p className="modal__muted">Aucun fait ne correspond à ces filtres.</p>
        ) : (
          <ul className="botlist">
            {visible.map((f) => (
              <ExploredFact key={f.id} fact={f} agents={agents} onUpdate={onUpdate} onRemove={onRemove} />
            ))}
          </ul>
        )}

        <button className="modal__close" onClick={onClose}>
          Fermer
        </button>
      </div>
    </div>
  );
}
