import { useId, useMemo, useState } from "react";
import { MAX_SKILL_DESCRIPTION, MAX_SKILL_NAME } from "../data/skills";
import type { RoomState, Skill } from "../types";
import {
  ALL_OWNERS,
  HUMAN_OWNER,
  countByOwner,
  filterSkills,
  hasErrors,
  ownerLabel,
  ownerOptions,
  sortSkills,
  transferTargets,
  validateSkillDraft,
  type SkillSort,
} from "./skillsLogic";

export interface SkillActions {
  onAddSkill: (input: { name: string; description?: string; owner: string }) => boolean;
  onUpdateSkill: (id: string, patch: { name?: string; description?: string }) => void;
  onRemoveSkill: (id: string) => void;
  onTransferSkill: (id: string, owner: string) => void;
}

type CardMode = "view" | "edit" | "transfer" | "confirm-delete";

const formatDate = (ts: number) =>
  ts > 0 ? new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(ts) : null;

/** Une skill : lecture, modification sur place, transfert, suppression avec confirmation. */
function SkillCard({ skill, room, onUpdateSkill, onRemoveSkill, onTransferSkill }: { skill: Skill; room: RoomState } & Omit<SkillActions, "onAddSkill">) {
  const [mode, setMode] = useState<CardMode>("view");
  const [name, setName] = useState(skill.name);
  const [description, setDescription] = useState(skill.description);
  const targets = transferTargets(skill, room.agents);
  const [target, setTarget] = useState("");
  const baseId = useId();

  const editErrors = validateSkillDraft({ name, description, owner: skill.owner }, room.agents, room.skills, skill.id);
  const date = formatDate(skill.ts);

  if (mode === "edit") {
    return (
      <li className="skill">
        <label className="skill__field" htmlFor={`${baseId}-nom`}>
          Nom
          <input id={`${baseId}-nom`} value={name} maxLength={MAX_SKILL_NAME} autoFocus onChange={(e) => setName(e.target.value)} />
        </label>
        {editErrors.name && <p className="skill__error" role="alert">{editErrors.name}</p>}
        <label className="skill__field" htmlFor={`${baseId}-desc`}>
          Description
          <textarea id={`${baseId}-desc`} value={description} maxLength={MAX_SKILL_DESCRIPTION} rows={3} onChange={(e) => setDescription(e.target.value)} />
        </label>
        {editErrors.description && <p className="skill__error" role="alert">{editErrors.description}</p>}
        <div className="fact__actions">
          <button
            disabled={hasErrors(editErrors)}
            onClick={() => {
              onUpdateSkill(skill.id, { name: name.trim(), description: description.trim() });
              setMode("view");
            }}
          >
            Enregistrer
          </button>
          <button
            onClick={() => {
              setName(skill.name);
              setDescription(skill.description);
              setMode("view");
            }}
          >
            Annuler
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className="skill">
      <div className="skill__head">
        <strong>{skill.name}</strong>
        <span className="pill">{ownerLabel(skill.owner, room.agents)}</span>
      </div>
      {skill.description ? <p className="skill__desc">{skill.description}</p> : <p className="skill__desc skill__desc--empty">Aucune description.</p>}
      <p className="skill__meta">
        Détenue par {ownerLabel(skill.owner, room.agents)}
        {date ? ` · ajoutée le ${date}` : ""}
      </p>

      {mode === "transfer" && (
        <div className="skill__transfer">
          {targets.length === 0 ? (
            <p className="limit">Aucun autre propriétaire disponible dans ce salon.</p>
          ) : (
            <label className="skill__field" htmlFor={`${baseId}-cible`}>
              Transférer à
              <select id={`${baseId}-cible`} value={target || targets[0].id} onChange={(e) => setTarget(e.target.value)}>
                {targets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="fact__actions">
            {targets.length > 0 && (
              <button
                onClick={() => {
                  onTransferSkill(skill.id, target || targets[0].id);
                  setMode("view");
                }}
              >
                Confirmer le transfert
              </button>
            )}
            <button onClick={() => setMode("view")}>Annuler</button>
          </div>
        </div>
      )}

      {mode === "view" && (
        <div className="fact__actions">
          <button
            onClick={() => {
              setName(skill.name);
              setDescription(skill.description);
              setMode("edit");
            }}
          >
            Modifier
          </button>
          <button
            onClick={() => {
              setTarget("");
              setMode("transfer");
            }}
          >
            Transférer à un bot
          </button>
          <button onClick={() => setMode("confirm-delete")}>Supprimer</button>
        </div>
      )}

      {mode === "confirm-delete" && (
        <div className="fact__actions">
          <button className="fact__danger" onClick={() => onRemoveSkill(skill.id)}>
            Supprimer définitivement
          </button>
          <button onClick={() => setMode("view")}>Annuler</button>
        </div>
      )}
    </li>
  );
}

/** Bibliothèque de skills du salon : recherche, filtres, ajout et gestion, uniquement via le store (props). */
export function SkillsLibrary({ room, onAddSkill, onUpdateSkill, onRemoveSkill, onTransferSkill }: { room: RoomState } & SkillActions) {
  const [adding, setAdding] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [refused, setRefused] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [owner, setOwner] = useState(HUMAN_OWNER);
  const [query, setQuery] = useState("");
  const [ownerFilter, setOwnerFilter] = useState(ALL_OWNERS);
  const [sort, setSort] = useState<SkillSort>("recent");
  const baseId = useId();

  const owners = ownerOptions(room.agents);
  const counts = countByOwner(room.skills);
  const addErrors = validateSkillDraft({ name, description, owner }, room.agents, room.skills);
  const visible = useMemo(
    () => sortSkills(filterSkills(room.skills, room.agents, { query, owner: ownerFilter }), room.agents, sort),
    [room.skills, room.agents, query, ownerFilter, sort],
  );
  const filtering = query.trim() !== "" || ownerFilter !== ALL_OWNERS;

  const resetForm = () => {
    setName("");
    setDescription("");
    setOwner(HUMAN_OWNER);
    setAttempted(false);
    setRefused(false);
    setAdding(false);
  };

  const add = () => {
    setAttempted(true);
    setRefused(false);
    if (hasErrors(addErrors)) return;
    const ok = onAddSkill({ name: name.trim(), description: description.trim(), owner });
    if (ok) resetForm();
    else setRefused(true);
  };

  return (
    <section aria-label="Bibliothèque de skills">
      <h2 className="eyebrow">SKILLS DU SALON{room.skills.length > 0 ? ` · ${room.skills.length}` : ""}</h2>

      {adding ? (
        <div className="skill__new">
          <label className="skill__field" htmlFor={`${baseId}-nom`}>
            Nom de la skill
            <input id={`${baseId}-nom`} value={name} maxLength={MAX_SKILL_NAME} autoFocus placeholder="Ex. : Rédiger une offre" onChange={(e) => setName(e.target.value)} />
          </label>
          {attempted && addErrors.name && <p className="skill__error" role="alert">{addErrors.name}</p>}
          <label className="skill__field" htmlFor={`${baseId}-desc`}>
            Description (facultative)
            <textarea id={`${baseId}-desc`} value={description} maxLength={MAX_SKILL_DESCRIPTION} rows={3} placeholder="Ce que cette skill permet de faire…" onChange={(e) => setDescription(e.target.value)} />
          </label>
          <p className="skill__meta">{description.trim().length} / {MAX_SKILL_DESCRIPTION} caractères</p>
          {attempted && addErrors.description && <p className="skill__error" role="alert">{addErrors.description}</p>}
          <label className="skill__field" htmlFor={`${baseId}-proprio`}>
            Propriétaire
            <select id={`${baseId}-proprio`} value={owner} onChange={(e) => setOwner(e.target.value)}>
              {owners.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          {attempted && addErrors.owner && <p className="skill__error" role="alert">{addErrors.owner}</p>}
          {refused && <p className="skill__error" role="alert">L'ajout a été refusé. Vérifie le nom, puis réessaie.</p>}
          <div className="fact__actions">
            <button disabled={!name.trim()} onClick={add}>Ajouter la skill</button>
            <button onClick={resetForm}>Annuler</button>
          </div>
        </div>
      ) : (
        <button className="fact__add" onClick={() => setAdding(true)}>
          + Ajouter une skill
        </button>
      )}

      {room.skills.length > 0 && (
        <div className="skills__filters">
          <label className="skill__field" htmlFor={`${baseId}-recherche`}>
            Rechercher
            <input id={`${baseId}-recherche`} type="search" value={query} placeholder="Nom, description, propriétaire…" onChange={(e) => setQuery(e.target.value)} />
          </label>
          <label className="skill__field" htmlFor={`${baseId}-filtre`}>
            Propriétaire
            <select id={`${baseId}-filtre`} value={ownerFilter} onChange={(e) => setOwnerFilter(e.target.value)}>
              <option value={ALL_OWNERS}>Tous les propriétaires ({room.skills.length})</option>
              {owners.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label} ({counts[o.id] ?? 0})
                </option>
              ))}
            </select>
          </label>
          <label className="skill__field" htmlFor={`${baseId}-tri`}>
            Tri
            <select id={`${baseId}-tri`} value={sort} onChange={(e) => setSort(e.target.value as SkillSort)}>
              <option value="recent">Récentes d'abord</option>
              <option value="alpha">De A à Z</option>
              <option value="owner">Par propriétaire</option>
            </select>
          </label>
        </div>
      )}

      {room.skills.length === 0 && <p className="limit">Aucune skill pour l'instant.</p>}
      {room.skills.length > 0 && visible.length === 0 && (
        <div>
          <p className="limit">Aucune skill ne correspond à ta recherche.</p>
          <div className="fact__actions">
            <button
              onClick={() => {
                setQuery("");
                setOwnerFilter(ALL_OWNERS);
              }}
            >
              Réinitialiser les filtres
            </button>
          </div>
        </div>
      )}
      {filtering && visible.length > 0 && (
        <p className="skill__meta" aria-live="polite">
          {visible.length} skill{visible.length > 1 ? "s" : ""} sur {room.skills.length}
        </p>
      )}
      <ul className="skills">
        {visible.map((skill) => (
          <SkillCard key={skill.id} skill={skill} room={room} onUpdateSkill={onUpdateSkill} onRemoveSkill={onRemoveSkill} onTransferSkill={onTransferSkill} />
        ))}
      </ul>
    </section>
  );
}
