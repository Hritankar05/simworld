import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';
import AgentOrb from './AgentOrb.jsx';

const EMOTIONS = ['calm', 'anxious', 'excited', 'fearful', 'determined', 'frustrated'];

const DEFAULT_AGENT = {
  id: '', name: '', role: '', goal: '',
  personality: { assertiveness: 0.5, empathy: 0.5, rationality: 0.5, creativity: 0.5 },
  emotionalState: 'calm', riskTolerance: 0.5, color: '#a7ca8e',
};

function AgentCard({ agent, index, onUpdate, onDelete, canDelete, isLaunching }) {
  const formId = useId();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ ...agent, personality: { ...agent.personality } });

  const editButton = useRef(null);
  const cardColor = /^#[0-9a-f]{6}$/i.test(agent.color) ? agent.color : DEFAULT_AGENT.color;

  function closeEditor() {
    setEditing(false);
    requestAnimationFrame(() => editButton.current?.focus());
  }

  function save() {
    onUpdate(draft);
    closeEditor();
  }

  function cancel() {
    setDraft({ ...agent, personality: { ...agent.personality } });
    closeEditor();
  }

  const setTrait = (key, val) => setDraft(d => ({ ...d, personality: { ...d.personality, [key]: val } }));

  return (
    <article className="agent-card" style={{ '--agent-color': cardColor, '--card-hue': (index * 139 + 32) % 360, '--card-drift-delay': `${-index * 1.8}s` }} aria-labelledby={formId + '-title'}>
      <header className="agent-card-header">
        <div className="agent-card-identity">
          <AgentOrb index={index} color={cardColor} />
          <span className="emotion-badge">{agent.emotionalState}</span>
        </div>
        <h2 className="agent-name" id={formId + '-title'}>{agent.name}</h2>
        <p className="agent-role">{agent.role}</p>
      </header>

      {!editing ? (
        <div className="agent-card-body">
          <div className="agent-goal">
            <h3>Goal</h3>
            <p>{agent.goal || 'No goal set.'}</p>
          </div>
          <ul className="agent-traits" aria-label="Personality traits" role="list">
            {Object.entries(agent.personality).map(([key, val]) => (
              <li className="trait-bar-wrap" key={key}>
                <div className="trait-label">
                  <span>{key}</span>
                  <span className="trait-value">{(val * 100).toFixed(0)}%</span>
                </div>
                <div className="trait-bar" aria-hidden="true">
                  <div className="trait-bar-fill" style={{ '--fill': val }} />
                </div>
              </li>
            ))}
          </ul>
          <div className="agent-card-actions">
            <button ref={editButton} className="btn btn-sm" onClick={() => setEditing(true)} disabled={isLaunching}>Edit</button>
            <button className="btn btn-sm btn-danger" onClick={onDelete} disabled={!canDelete || isLaunching}>Remove</button>
          </div>
        </div>
      ) : (
        <div className="agent-card-body">
          <div className="agent-edit-form">
            <label htmlFor={formId + "-name"}>Name</label>
            <input autoFocus id={formId + "-name"} value={draft.name} onChange={e => setDraft(d => ({ ...d, name: e.target.value }))} />
            <label htmlFor={formId + "-role"}>Role</label>
            <input id={formId + "-role"} value={draft.role} onChange={e => setDraft(d => ({ ...d, role: e.target.value }))} />
            <label htmlFor={formId + "-goal"}>Goal</label>
            <textarea id={formId + "-goal"} value={draft.goal} onChange={e => setDraft(d => ({ ...d, goal: e.target.value }))} rows={2} />
            <label htmlFor={formId + "-emotionalState"}>Emotional State</label>
            <select
              id={formId + "-emotionalState"}
              value={draft.emotionalState}
              onChange={e => setDraft(d => ({ ...d, emotionalState: e.target.value }))}
            >
              {EMOTIONS.map(e => <option key={e} value={e}>{e}</option>)}
            </select>
            {Object.entries(draft.personality).map(([key, val]) => (
              <div key={key}>
                <label htmlFor={formId + key}>{key}</label>
                <div className="slider-row">
                  <input id={formId + key} type="range" min="0" max="1" step="0.01" value={val} onChange={e => setTrait(key, parseFloat(e.target.value))} />
                  <span>{(val * 100).toFixed(0)}%</span>
                </div>
              </div>
            ))}
            <label htmlFor={formId + "-riskTolerance"}>Risk Tolerance</label>
            <div className="slider-row">
              <input id={formId + "-riskTolerance"} type="range" min="0" max="1" step="0.01" value={draft.riskTolerance} onChange={e => setDraft(d => ({ ...d, riskTolerance: parseFloat(e.target.value) }))} />
              <span>{(draft.riskTolerance * 100).toFixed(0)}%</span>
            </div>
            <label htmlFor={formId + "-color"}>Color</label>
            <input id={formId + "-color"} type="color" value={draft.color} onChange={e => setDraft(d => ({ ...d, color: e.target.value }))} style={{ width: 60, height: 36, padding: 2 }} />
            <div className="agent-card-actions">
              <button className="btn btn-sm btn-success" onClick={save} disabled={!draft.name.trim() || !draft.role.trim() || isLaunching}>Save</button>
              <button className="btn btn-sm" onClick={cancel}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

function AddAgentForm({ onAdd, onCancel }) {
  const formId = useId();
  const [agent, setAgent] = useState(DEFAULT_AGENT);
  const setTrait = (k, v) => setAgent(a => ({ ...a, personality: { ...a.personality, [k]: v } }));

  const submit = () => {
    if (!agent.name.trim() || !agent.role.trim()) return;
    onAdd({ ...agent, id: `custom_${crypto.randomUUID()}` });
  };

  return (
    <div className="agent-add-form surface-card">
      <h2 className="agent-name">New agent</h2>
      <div className="agent-edit-form">
        <label htmlFor={formId + "-name"}>Name *</label>
        <input id={formId + "-name"} value={agent.name} onChange={e => setAgent(a => ({ ...a, name: e.target.value }))} placeholder="Agent name" />
        <label htmlFor={formId + "-role"}>Role *</label>
        <input id={formId + "-role"} value={agent.role} onChange={e => setAgent(a => ({ ...a, role: e.target.value }))} placeholder="Their role" />
        <label htmlFor={formId + "-goal"}>Goal</label>
        <textarea id={formId + "-goal"} value={agent.goal} onChange={e => setAgent(a => ({ ...a, goal: e.target.value }))} placeholder="What they want to achieve" rows={2} />
        {Object.entries(agent.personality).map(([key, val]) => (
          <div key={key}>
            <label htmlFor={formId + key}>{key}</label>
            <div className="slider-row">
              <input id={formId + key} type="range" min="0" max="1" step="0.01" value={val} onChange={e => setTrait(key, parseFloat(e.target.value))} />
              <span>{(val * 100).toFixed(0)}%</span>
            </div>
          </div>
        ))}
        <label htmlFor={formId + "-riskTolerance"}>Risk Tolerance</label>
        <div className="slider-row">
          <input id={formId + "-riskTolerance"} type="range" min="0" max="1" step="0.01" value={agent.riskTolerance} onChange={e => setAgent(a => ({ ...a, riskTolerance: parseFloat(e.target.value) }))} />
          <span>{(agent.riskTolerance * 100).toFixed(0)}%</span>
        </div>
        <label htmlFor={formId + "-color"}>Color</label>
        <input id={formId + "-color"} type="color" value={agent.color} onChange={e => setAgent(a => ({ ...a, color: e.target.value }))} style={{ width: 60, height: 36, padding: 2 }} />
        <div className="agent-card-actions">
          <button className="btn btn-sm btn-success" onClick={submit} disabled={!agent.name.trim() || !agent.role.trim()}>Add agent</button>
          <button className="btn btn-sm" onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

export default function ReviewPanel({ agents, setAgents, onLaunch, onBack, isLaunching }) {
  const [adding, setAdding] = useState(false);
  const grid = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) entry.target.toggleAttribute('data-gradient-visible', entry.isIntersecting);
    });
    grid.current.querySelectorAll('.agent-card').forEach(card => observer.observe(card));
    return () => observer.disconnect();
  }, [agents]);

  const updateAgent = (idx, updated) => {
    const copy = [...agents];
    copy[idx] = updated;
    setAgents(copy);
  };

  const deleteAgent = (idx) => {
    if (agents.length <= 2) return; // keep at least 2
    setAgents(agents.filter((_, i) => i !== idx));
  };

  const addAgent = (agent) => {
    setAgents([...agents, agent]);
    setAdding(false);
  };

  return (
    <main className="review-screen">
      <div className="review-header">
        <div>
          <h1>Review agents</h1>
          <p className="screen-description">Edit the roster before launching the simulation.</p>
        </div>
        <div className="review-actions">
          <button className="btn" onClick={onBack} disabled={isLaunching}>Back to scenario</button>
          <button className="btn btn-primary btn-glow" data-fluid="plan" aria-busy={isLaunching} onClick={onLaunch} disabled={agents.length < 2 || isLaunching}>
            {isLaunching ? 'Launching…' : 'Launch simulation'}
            {isLaunching ? <span className="loading-spinner" aria-hidden="true" /> : <Icon name="arrow" />}
          </button>
        </div>
      </div>

      <div className="agents-grid" ref={grid}>
        {agents.map((agent, idx) => (
          <AgentCard
            key={agent.id}
            agent={agent}
            index={idx}
            canDelete={agents.length > 2}
            isLaunching={isLaunching}
            onUpdate={(updated) => updateAgent(idx, updated)}
            onDelete={() => deleteAgent(idx)}
          />
        ))}
        {adding ? (
          <AddAgentForm onAdd={addAgent} onCancel={() => setAdding(false)} />
        ) : (
          <button className="add-agent-card" onClick={() => setAdding(true)} disabled={isLaunching}>
            <Icon name="plus" size={18} /> Add custom agent
          </button>
        )}
      </div>
    </main>
  );
}
