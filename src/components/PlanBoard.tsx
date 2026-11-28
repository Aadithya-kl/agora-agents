import { AGENT_NAME } from "../config";
import { useState } from "react";
import { useEscapeClose } from "./modalHooks";
import { groupByStatus, MAX_TASK_TITLE, ownerName, STATUS_LABEL, TASK_STATUSES, taskOwners } from "../data/plan";
import type { TaskInput } from "../data/plan";
import type { Agent, Task, TaskStatus } from "../types";

interface PlanActions {
  onAdd: (input: TaskInput) => boolean;
  onUpdate: (id: string, patch: Partial<Pick<Task, "title" | "owner" | "status" | "branch">>) => void;
  onRemove: (id: string) => void;
}

function TaskCard({ task, agents, onUpdate, onRemove }: { task: Task; agents: Agent[] } & Pick<PlanActions, "onUpdate" | "onRemove">) {
  const [confirming, setConfirming] = useState(false);
  return (
    <li className="task">
      <strong>{task.title}</strong>
      <div className="task__meta">
        <span className="pill">{ownerName(task.owner, agents)}</span>
        {task.branch && <code>{task.branch}</code>}
      </div>
      <div className="task__actions">
        <select aria-label="État de la tâche" value={task.status} onChange={(e) => onUpdate(task.id, { status: e.target.value as TaskStatus })}>
          {TASK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
        {confirming ? (
          <>
            <button className="fact__danger" onClick={() => onRemove(task.id)}>
              Supprimer définitivement
            </button>
            <button onClick={() => setConfirming(false)}>Annuler</button>
          </>
        ) : (
          <button onClick={() => setConfirming(true)}>Supprimer</button>
        )}
      </div>
    </li>
  );
}

/** Plan du projet : les tâches par état. Maestro le tient à jour d'après ce que disent les bots ; Admin peut tout corriger. */
export function PlanBoard({ tasks, agents, roomName, onClose, ...actions }: { tasks: Task[]; agents: Agent[]; roomName: string; onClose: () => void } & PlanActions) {
  useEscapeClose(onClose);
  const owners = taskOwners(agents);
  const groups = groupByStatus(tasks);
  const [title, setTitle] = useState("");
  const [owner, setOwner] = useState("human");

  const add = () => {
    if (actions.onAdd({ title, owner })) setTitle("");
  };

  return (
    <div className="modal" onClick={onClose}>
      <div className="modal__card plan" role="dialog" aria-label={`Plan du projet de #${roomName}`} onClick={(e) => e.stopPropagation()}>
        <h2>Plan du projet · #{roomName}</h2>
        <p className="modal__muted">
          {AGENT_NAME} tient ce plan à jour d'après ce que les bots annoncent (branche poussée, tests verts…). Demande « où on en est ? » dans le chat pour un résumé. Tu peux tout corriger ici.
        </p>

        <form
          className="copyline"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <input placeholder="Nouvelle tâche" value={title} maxLength={MAX_TASK_TITLE} onChange={(e) => setTitle(e.target.value)} />
          <select aria-label="Responsable" value={owner} onChange={(e) => setOwner(e.target.value)}>
            {owners.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
          <button type="submit" disabled={!title.trim()}>
            Ajouter
          </button>
        </form>

        {tasks.length === 0 ? (
          <p className="modal__muted">Aucune tâche pour l'instant. Donne un objectif dans le chat : {AGENT_NAME} le découpera à la prochaine synthèse.</p>
        ) : (
          <div className="plan__cols">
            {TASK_STATUSES.map((s) => (
              <section key={s} className="plan__col">
                <h3>
                  {STATUS_LABEL[s]} <span>{groups[s].length}</span>
                </h3>
                <ul>
                  {groups[s].map((t) => (
                    <TaskCard key={t.id} task={t} agents={agents} onUpdate={actions.onUpdate} onRemove={actions.onRemove} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        <button className="modal__close" onClick={onClose}>
          Fermer
        </button>
      </div>
    </div>
  );
}
