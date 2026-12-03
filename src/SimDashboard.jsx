import { useId, useRef, useState } from 'react';
import { ResponsiveContainer, Area, AreaChart, Tooltip } from 'recharts';
import { Icon } from './Icon.jsx';
import AgentOrb from './AgentOrb.jsx';
import SimulationMap from './SimulationMap.jsx';
import { getDialogue } from './simulationTranscript.js';

const MOODS = ['calm', 'anxious', 'excited', 'fearful', 'determined', 'frustrated'];
/* === LEFT PANEL: Agent Status Cards === */
function LeftPanel({ agents, agentStates, thinkingAgents, paused }) {
  return (
    <div className="left-panel">
      <div className="left-panel-title">Active agents</div>
      {agents.map((agent, index) => {
        const state = agentStates[agent.id];
        const dialogue = state?.history?.at(-1);
        const isThinking = thinkingAgents.has(agent.id);

        return (
          <article className="sim-agent-card surface-card" key={agent.id}>
            <div className="sim-agent-header">
              <AgentOrb index={index} color={agent.color} dialogue={dialogue} paused={paused} />
              <div className="sim-agent-info">
                <span className="sim-agent-name">{agent.name}</span>
                <span className="sim-agent-role">{agent.role}</span>
              </div>
            </div>
            <div className="sim-agent-emotion">
              {isThinking ? 'Thinking…' : state?.emotionalState || agent.emotionalState}
            </div>
            {state?.thought && (
              <div className="sim-agent-thought">{state.thought}</div>
            )}
            {state?.action && (
              <div className="sim-agent-action">{state.action}</div>
            )}
            {state?.message && (
              <div className="sim-agent-message">
                {state.targetAgent ? <span style={{ color: 'var(--primary)', fontWeight: 600 }}>→ {state.targetAgent}: </span> : ''}{state.message}
              </div>
            )}
            {state?.history?.length > 0 && (
              <details className="sim-agent-expanded">
                <summary>Agent history</summary>
                {state.history.slice().reverse().map((h, i) => (
                  <div className="history-entry" key={i}>
                    <strong style={{ color: 'var(--primary)' }}>T{h.tick}:</strong> {h.action}
                    {h.message && <div style={{ color: 'var(--text-secondary)', fontSize: '0.72rem', marginTop: 2 }}>“{h.message}”</div>}
                  </div>
                ))}
              </details>
            )}
          </article>
        );
      })}
    </div>
  );
}

function ConversationFeed({ events, dialogue }) {
  const [filter, setFilter] = useState('messages');
  const shown = filter === 'messages' ? dialogue : events;

  return (
    <section className="conversation-panel" aria-labelledby="transcript-heading">
      <header className="conversation-heading">
        <div>
          <h2 id="transcript-heading">Full conversation</h2>
          <p>{dialogue.length} {dialogue.length === 1 ? 'message' : 'messages'}</p>
        </div>
        <div className="view-switch feed-switch" role="group" aria-label="Transcript filter">
          <button type="button" aria-pressed={filter === 'messages'} onClick={() => setFilter('messages')}>Messages</button>
          <button type="button" aria-pressed={filter === 'activity'} onClick={() => setFilter('activity')}>Activity</button>
        </div>
      </header>
      <div className="event-feed" tabIndex={0} role="region" aria-label={filter === 'messages' ? 'Conversation messages, newest first' : 'Simulation activity, newest first'}>
        {shown.length > 0 ? (
          <ol className="transcript-list">
            {shown.map((_, i) => {
              const index = shown.length - i - 1;
              const event = shown[index];
              return (
                <li className={`event-entry ${event.type === 'injected' ? 'event-injected' : ''}`} key={index}>
                  <div className="event-meta">
                    <strong className="event-agent">{event.agentName || 'System'}</strong>
                    <span className="event-tick">Tick {event.tick}</span>
                  </div>
                  {event.targetAgent && <p className="event-recipient">To {event.targetAgent}</p>}
                  <p className="event-message">{event.message}</p>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="event-empty">{filter === 'messages' ? 'Agent messages will appear here as they come in.' : 'World events and agent actions will appear here.'}</p>
        )}
      </div>
    </section>
  );
}

function InjectEvent({ onInject, disabled }) {
  const dialogRef = useRef(null);
  const [injectText, setInjectText] = useState('');
  const heading = useId();

  return (
    <>
      <button className="btn btn-sm" onClick={() => dialogRef.current.showModal()} disabled={disabled}>
        <Icon name="plus" size={17} /> Inject event
      </button>
      <dialog ref={dialogRef} className="inject-modal surface-card" aria-labelledby={heading}>
        <h2 id={heading}>Inject a world event</h2>
        <form onSubmit={event => {
          event.preventDefault();
          if (!injectText.trim()) return;
          onInject(injectText.trim());
          setInjectText('');
          dialogRef.current.close();
        }}>
          <textarea
            aria-label="World event"
            value={injectText}
            onChange={event => setInjectText(event.target.value)}
            placeholder="Describe an event that all agents will react to…"
          />
          <div className="inject-modal-actions">
            <button type="button" className="btn" onClick={() => dialogRef.current.close()}>Cancel</button>
            <button className="btn btn-primary" disabled={!injectText.trim()}>Inject event</button>
          </div>
        </form>
      </dialog>
    </>
  );
}

/* === RIGHT PANEL: World Stats === */
function SimulationDetails({ tick, tickLimit, marketHistory, agents, agentStates, totalInteractions, prediction, isStockSim, finished }) {
  const chartData = marketHistory.map((val, i) => ({ tick: i, value: val }));

  // Mood distribution
  const moodCounts = {};
  MOODS.forEach(m => { moodCounts[m] = 0; });
  agents.forEach(a => {
    const state = agentStates[a.id];
    const mood = state?.emotionalState || a.emotionalState;
    if (moodCounts[mood] !== undefined) moodCounts[mood]++;
  });
  const total = agents.length || 1;

  const marketCurrent = marketHistory[marketHistory.length - 1] || 1000;
  const marketPrev = marketHistory.length > 1 ? marketHistory[marketHistory.length - 2] : marketCurrent;
  const marketDelta = marketCurrent - marketPrev;
  const marketColor = marketDelta >= 0 ? 'var(--success)' : 'var(--danger)';

  return (
    <section className="simulation-details" aria-labelledby="simulation-details-heading">
      <div className="details-header">
        <h2 id="simulation-details-heading">Prediction and details</h2>
      </div>
      <PredictionCard prediction={prediction} finished={finished} />
      <div className="simulation-stats">
        <div className="stat-card surface-card">
          <div className="stat-label">Simulation tick</div>
          <div className="tick-display">
            <span className="tick-number">{tick}</span>
            {tickLimit && <span className="tick-max">/ {tickLimit}</span>}
          </div>
        </div>

        {isStockSim && (
          <div className="stat-card surface-card">
            <div className="stat-label">Market index</div>
            <div className="stat-value" style={{ color: marketColor, fontSize: '1.4rem' }}>
              {marketCurrent.toFixed(1)}
              <span style={{ fontSize: '0.75rem', marginLeft: 8 }}>
                {marketDelta >= 0 ? '▲' : '▼'} {Math.abs(marketDelta).toFixed(1)}
              </span>
            </div>
            <div className="market-chart-wrap">
              <ResponsiveContainer width="100%" height={100}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="marketGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="value" stroke="var(--primary)" strokeWidth={2} fill="url(#marketGradient)" isAnimationActive={false} />
                  <Tooltip
                    contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-active)', borderRadius: 8, color: 'var(--text-primary)' }}
                    labelFormatter={v => `Tick ${v}`}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        <div className="stat-card surface-card">
          <div className="stat-label">Mood distribution</div>
          <div className="mood-distribution">
            {MOODS.map(mood => (
              <div className="mood-row" key={mood}>
                <span className="mood-label">{mood}</span>
                <div className="mood-bar">
                  <div
                    className="mood-bar-fill"
                    style={{ "--fill": moodCounts[mood] / total }}
                  />
                </div>
                <span className="mood-count">{moodCounts[mood]}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="stat-card surface-card">
          <div className="stat-label">Total interactions</div>
          <div className="stat-value primary">{totalInteractions}</div>
        </div>
      </div>
    </section>
  );
}

function PredictionCard({ prediction, finished }) {
  if (!prediction) {
    return (
      <section className="prediction-card surface-card">
        <h3 className="prediction-title">24-hour prediction</h3>
        <p className="prediction-text">{finished ? 'No prediction was generated for this run.' : 'The first forecast is requested after tick 10.'}</p>
      </section>
    );
  }

  const factors = prediction.keyRisks || prediction.key_factors || [];

  return (
    <div className="prediction-card surface-card">
      <h3 className="prediction-title">24-hour prediction</h3>
      <p className="prediction-text">{prediction.prediction}</p>
      <div className="prediction-meta">
        {prediction.marketDirection && <span className="prediction-badge">Market: {prediction.marketDirection}</span>}
        <span className="prediction-badge">{(prediction.confidence * 100).toFixed(0)}% confidence</span>
        {prediction.generatedAtTick && <span className="prediction-badge">Tick {prediction.generatedAtTick}</span>}
      </div>
      {prediction.likelyOutcome && <p className="prediction-text">{prediction.likelyOutcome}</p>}
      {factors.length > 0 && <ul className="prediction-risks">{factors.map((factor, i) => <li key={i}>{factor}</li>)}</ul>}
    </div>
  );
}

export default function SimDashboard({
  situation, agents, events, agentStates, thinkingAgents,
  tick, tickLimit, marketHistory, totalInteractions, prediction,
  phase, tickSpeed, setTickSpeed, onPause, onResume, onStop, onReset, onExport, onInject,
  isExporting, isLeaving, isStockSim,
}) {
  const [view, setView] = useState('map');
  const leaveDialog = useRef(null);
  const isFinished = phase === 'completed' || (tickLimit !== null && tick >= tickLimit);
  const isPaused = phase === 'paused';
  const dialogue = getDialogue(events);

  return (
    <main className="sim-dashboard">
      {/* Top Bar */}
      <header className="sim-topbar">
        <div className="sim-topbar-left">
          <h1 className="sim-topbar-title">Live simulation</h1>
          <p className="sim-topbar-situation">{situation}</p>
        </div>
        <div className="sim-topbar-right">
          <button className="btn" onClick={() => leaveDialog.current.showModal()} disabled={isLeaving}>New scenario</button>
          <button className="btn btn-primary btn-glow" data-fluid="search" aria-busy={isExporting} onClick={onExport} disabled={isExporting}>
            <Icon name="download" size={17} /> {isExporting ? 'Preparing PDF…' : 'Export PDF'}
          </button>
        </div>
      </header>
      <div className="simulation-toolbar">
        <div className="view-switch" role="group" aria-label="Simulation view">
          <button type="button" onClick={() => setView('map')} aria-pressed={view === 'map'}><Icon name="network" size={17} /> Live map</button>
          <button type="button" onClick={() => setView('conversation')} aria-pressed={view === 'conversation'}><Icon name="message" size={17} /> Conversation</button>
        </div>
        <div className="sim-topbar-right">
          <span className="simulation-status" data-status={isFinished ? 'finished' : isPaused ? 'paused' : 'running'}>
            <i aria-hidden="true" />{isFinished ? 'Finished' : isPaused ? 'Paused' : 'Running'}
          </span>
          <select className="speed-select" aria-label="Simulation speed" value={tickSpeed} onChange={event => setTickSpeed(Number(event.target.value))} disabled={isFinished || isLeaving}>
            <option value={2000}>Slow (2s)</option>
            <option value={800}>Normal (0.8s)</option>
            <option value={200}>Fast (0.2s)</option>
            <option value={100}>Instant</option>
          </select>
          {isPaused && !isFinished ? (
            <button className="btn btn-sm" onClick={onResume} disabled={isLeaving}>Resume</button>
          ) : (
            <button className="btn btn-sm" onClick={onPause} disabled={isFinished || isLeaving}>Pause</button>
          )}
          <button className="btn btn-sm btn-danger" onClick={onStop} disabled={isFinished || isLeaving}>Stop</button>
          <InjectEvent onInject={onInject} disabled={isFinished || isLeaving} />
        </div>
      </div>
      <div className={`simulation-workspace simulation-workspace-${view}`}>
        {view === 'map' ? (
          <SimulationMap agents={agents} agentStates={agentStates} thinkingAgents={thinkingAgents} tick={tick} events={events} paused={isPaused || isFinished} />
        ) : (
          <LeftPanel agents={agents} agentStates={agentStates} thinkingAgents={thinkingAgents} paused={isPaused || isFinished} />
        )}
        <ConversationFeed events={events} dialogue={dialogue} />
      </div>
      <SimulationDetails
        tick={tick}
        tickLimit={tickLimit}
        marketHistory={marketHistory}
        agents={agents}
        agentStates={agentStates}
        totalInteractions={totalInteractions}
        prediction={prediction}
        isStockSim={isStockSim}
        finished={isFinished}
      />

      <dialog ref={leaveDialog} className="inject-modal surface-card" aria-labelledby="new-scenario-title">
        <h2 id="new-scenario-title">Start a new scenario?</h2>
        <p className="leave-description">This closes the current run. Export a PDF if you want to keep the conversation.</p>
        <div className="inject-modal-actions">
          <button className="btn" onClick={() => leaveDialog.current.close()} disabled={isLeaving}>Cancel</button>
          <button className="btn" onClick={onExport} disabled={isExporting || isLeaving}>{isExporting ? 'Preparing PDF…' : 'Export PDF'}</button>
          <button className="btn btn-primary" disabled={isLeaving} onClick={async () => {
            leaveDialog.current.close();
            await onReset();
          }}>{isLeaving ? 'Closing run…' : 'New scenario'}</button>
        </div>
      </dialog>
    </main>
  );
}
