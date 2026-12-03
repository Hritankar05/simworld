import AgentOrb from './AgentOrb.jsx';

function AgentNode({ agent, index, state, thinking, tick, paused }) {
  const latest = state?.history?.at(-1);
  const dialogue = latest?.tick === tick ? latest : null;
  return (
    <li className="map-agent">
      <article className="map-agent-content">
        <div className="sim-agent-header">
          <AgentOrb index={index} color={agent.color} dialogue={dialogue} paused={paused} />
          <div className="sim-agent-info">
            <h3 className="sim-agent-name">{agent.name}</h3>
            <p className="sim-agent-role">{agent.role}</p>
          </div>
        </div>
        {dialogue?.message ? (
          <p className="map-quote" title={dialogue.message}><span>{dialogue.message}</span></p>
        ) : (
          <p className="map-quiet">{thinking ? 'Thinking…' : 'Waiting for dialogue'}</p>
        )}
      </article>
    </li>
  );
}

export default function SimulationMap({ agents, agentStates, thinkingAgents, tick, events, paused }) {
  const latestActions = agents.flatMap(agent => {
    const entry = agentStates[agent.id]?.history?.at(-1);
    return entry?.tick === tick && entry.action?.trim() ? [{ id: agent.id, name: agent.name, text: entry.action }] : [];
  });
  const worldEvent = events.findLast(event => event.type === 'injected' && event.tick === tick);
  const split = Math.ceil(agents.length / 2);
  const nodes = agents.map((agent, index) => (
    <AgentNode
      key={agent.id}
      agent={agent}
      index={index}
      state={agentStates[agent.id]}
      thinking={thinkingAgents.has(agent.id)}
      tick={tick}
      paused={paused}
    />
  ));

  return (
    <section className="live-map" aria-labelledby="live-map-heading">
      <header className="live-map-header">
        <h2 id="live-map-heading">Simulation map</h2>
        <span>Tick {tick}</span>
      </header>
      <div className="live-map-layout">
        <div className="map-summary">
          <span className="map-summary-dot" aria-hidden="true" />
          <h3>What’s happening</h3>
          {worldEvent && <p className="map-world-event">{worldEvent.message}</p>}
          {latestActions.length ? (
            <ul className="map-summary-actions">
              {latestActions.slice(0, 2).map(action => (
                <li key={action.id}><strong>{action.name}</strong><span>{action.text}</span></li>
              ))}
            </ul>
          ) : (
            <p className="map-summary-empty">{tick ? 'No agent actions were recorded this tick.' : 'Agent actions will appear once the first tick completes.'}</p>
          )}
          {latestActions.length > 2 && <p className="map-more-actions">+{latestActions.length - 2} more in Activity</p>}
        </div>
        <ul className="map-agents map-agents-left" aria-label="Agents">{nodes.slice(0, split)}</ul>
        <ul className="map-agents map-agents-right" aria-label="More agents">{nodes.slice(split)}</ul>
      </div>
    </section>
  );
}
