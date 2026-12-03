import { lazy, Suspense, useState, useRef, useCallback, useEffect } from 'react';
import { KeySetup, WelcomeScreen, WorkspaceHeader } from './Workspace.jsx';
import { Icon } from './Icon.jsx';
import GradientASCII from './GradientASCII.jsx';
import InputScreen from './InputScreen.jsx';
import ReviewPanel from './ReviewPanel.jsx';
import {
  createSimulation,
  startSimulation,
  pauseSimulation as apiPause,
  resumeSimulation as apiResume,
  stopSimulation as apiStop,
  getPrediction,
  getSimulation,
  checkHealth,
  verifyNvidiaKey,
} from './client.js';
import useSimulation from './useSimulation.js';
// Keep the old api.js as fallback when backend is offline
import { generateAgents, getAgentAction, generatePrediction } from './api.js';

const SimDashboard = lazy(() => import('./SimDashboard.jsx'));

const MAX_TICKS = 50;
const PREDICTION_TICK = 10;

function mapBackendAgent(agent) {
  return {
    ...agent,
    emotionalState: agent.emotionalState ?? agent.emotional_state ?? 'calm',
    riskTolerance: agent.riskTolerance ?? agent.risk_tolerance ?? 0.5,
    createdBy: agent.createdBy ?? agent.created_by ?? 'auto',
  };
}

function isStockSimulation(situation) {
  const keywords = ['stock', 'market', 'trading', 'wall street', 'nyse', 'nasdaq', 'shares', 'portfolio', 'investor', 'hedge fund', 'bull market', 'bear market', 'earnings', 'ipo', 'dow jones', 'forex', 'commodity', 'bitcoin', 'crypto'];
  const lower = (situation || '').toLowerCase();
  return keywords.some(k => lower.includes(k));
}

function buildWorldSummary(worldState, agents, agentStates, isStockSim) {
  const items = agents.map(a => {
    const s = agentStates[a.id];
    return s ? `${a.name} (${a.role}, feeling ${s.emotionalState}): last did "${s.action}"` : `${a.name} (${a.role})`;
  });
  const marketStr = isStockSim ? ` Market index: ${worldState.marketIndex.toFixed(1)}.` : '';
  return `Tick ${worldState.tick}.${marketStr} Agents: ${items.join('; ')}`;
}

function buildRecentEvents(events, count = 5) {
  const recent = events.slice(-count);
  if (recent.length === 0) return 'No events yet.';
  return recent.map(e => `[T${e.tick}] ${e.agentName || 'SYSTEM'}: ${e.message}`).join(' | ');
}

export default function App() {
  // ── Backend mode detection ──────────────────────────────────────
  const [backendOnline, setBackendOnline] = useState(null);
  const [apiKey, setApiKey] = useState('');
  const [showSetup, setShowSetup] = useState(false);
  const [simulationId, setSimulationId] = useState(null);

  // Check backend on mount
  useEffect(() => {
    checkHealth().then(health => setBackendOnline(health.online));
  }, []);

  // ── WebSocket hook (only active when backend online + simulation running)
  const ws = useSimulation(backendOnline ? simulationId : null);

  // ── Core state ──────────────────────────────────────────────────
  const [phase, setPhase] = useState('input');
  const [situation, setSituation] = useState('');
  const [agents, setAgents] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');
  const [error, setError] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  // ── Fallback (offline) state ────────────────────────────────────
  const [tick, setTick] = useState(0);
  const [events, setEvents] = useState([]);
  const [agentStates, setAgentStates] = useState({});
  const [marketIndex, setMarketIndex] = useState(1000);
  const [marketHistory, setMarketHistory] = useState([1000]);
  const [totalInteractions, setTotalInteractions] = useState(0);
  const [prediction, setPrediction] = useState(null);
  const [tickSpeed, setTickSpeed] = useState(800);
  const [thinkingAgents, setThinkingAgents] = useState(new Set());

  const tickRef = useRef(null);
  const runVersion = useRef(0);
  const stateRef = useRef({});
  const isRunningRef = useRef(false);
  const injectedEventsRef = useRef([]);

  // Keep ref in sync (fallback mode)
  useEffect(() => {
    stateRef.current = { tick, events, agentStates, marketIndex, totalInteractions, agents, situation };
  });

  // ── Resolve which state to use (WS vs fallback) ─────────────────
  const activeAgents = backendOnline && simulationId ? (ws.agents.length > 0 ? ws.agents : agents) : agents;
  const activeAgentStates = backendOnline && simulationId ? ws.agentStates : agentStates;
  const activeTick = backendOnline && simulationId ? ws.tick : tick;
  const activeEvents = backendOnline && simulationId ? ws.events : events;
  const activeMarketHistory = backendOnline && simulationId ? ws.marketHistory : marketHistory;
  const activeTotalInteractions = backendOnline && simulationId ? ws.totalInteractions : totalInteractions;
  const activeThinkingAgents = backendOnline && simulationId ? ws.thinkingAgents : thinkingAgents;

  // ── Fetch prediction from backend when tick hits intervals ──────
  useEffect(() => {
    if (backendOnline && simulationId && activeTick > 0 && activeTick % PREDICTION_TICK === 0) {
      const version = runVersion.current;
      getPrediction(simulationId, apiKey)
        .then(pred => {
          if (runVersion.current === version) {
            setPrediction(current => current?.generatedAtTick > activeTick ? current : { ...pred, generatedAtTick: activeTick });
          }
        })
        .catch(e => console.warn('Prediction fetch failed:', e));
    }
  }, [backendOnline, simulationId, activeTick, apiKey]);

  // ══════════════════════════════════════════════════════════════════
  // GENERATE AGENTS
  // ══════════════════════════════════════════════════════════════════
  const handleGenerate = useCallback(async () => {
    if (!apiKey || situation.trim().length < 10 || isLoading) return;
    setError('');
    setIsLoading(true);
    setLoadingMsg('Preparing the agent roster…');

    try {
      if (backendOnline) {
        // ── Backend mode: create simulation (agents generated server-side)
        const sim = await createSimulation(situation.trim(), apiKey);
        // Backend returns simulation_id (not id)
        const simId = sim.simulation_id || sim.id;
        setSimulationId(simId);
        // Remap snake_case agent fields from API to camelCase used by frontend
        const mappedAgents = (sim.agents || []).map(mapBackendAgent);
        setAgents(mappedAgents);
        // Also push agents into WS hook
        ws.setAgents(mappedAgents);
      } else {
        // ── Fallback: use old API
        const generated = await generateAgents(apiKey, situation.trim());
        setAgents(generated);
      }
      setPhase('review');
    } catch (err) {
      setError(`Failed to generate agents: ${err.message}`);
    } finally {
      setIsLoading(false);
      setLoadingMsg('');
    }
  }, [situation, backendOnline, ws, apiKey, isLoading]);

  // ══════════════════════════════════════════════════════════════════
  // BUILD AGENT CONTEXT (fallback mode)
  // ══════════════════════════════════════════════════════════════════
  const buildAgentContext = useCallback((agent, agents, agentStates) => {
    const others = agents.filter(a => a.id !== agent.id);
    if (others.length === 0) return '';
    return others.map(a => {
      const st = agentStates[a.id];
      if (st) {
        const msg = st.message ? ` Last said: "${st.message}"` : '';
        return `- ${a.name} (${a.role}, feeling ${st.emotionalState}): Last action: "${st.action}".${msg}`;
      }
      return `- ${a.name} (${a.role}, feeling ${a.emotionalState}): No actions yet.`;
    }).join('\n');
  }, []);

  // ══════════════════════════════════════════════════════════════════
  // TICK LOOP (fallback mode only — when backend is offline)
  // ══════════════════════════════════════════════════════════════════
  const runTick = useCallback(async () => {
    if (!isRunningRef.current) return;
    const version = runVersion.current;
    const s = stateRef.current;
    const currentTick = s.tick + 1;

    if (currentTick > MAX_TICKS) {
      isRunningRef.current = false;
      setPhase('completed');
      return;
    }

    const isStockSim = isStockSimulation(s.situation);
    const worldSummary = buildWorldSummary(
      { tick: currentTick, marketIndex: s.marketIndex }, s.agents, s.agentStates, isStockSim
    );

    const pendingInjected = [...injectedEventsRef.current];
    injectedEventsRef.current = [];

    let recentStr = buildRecentEvents(s.events);
    if (pendingInjected.length > 0) {
      recentStr += ' | ⚡ BREAKING WORLD EVENT: ' + pendingInjected.join('; ') + ' — All agents must react.';
    }

    setThinkingAgents(new Set(s.agents.map(a => a.id)));

    const agentTargets = s.agents.map((agent, idx) => {
      const others = s.agents.filter(a => a.id !== agent.id);
      const targetIdx = (currentTick + idx) % others.length;
      return others[targetIdx]?.name || others[0]?.name || '';
    });

    const results = await Promise.allSettled(
      s.agents.map((agent, idx) => {
        const otherAgentsContext = buildAgentContext(agent, s.agents, s.agentStates);
        return getAgentAction(apiKey, agent, currentTick, worldSummary, recentStr, otherAgentsContext, agentTargets[idx]);
      })
    );

    if (!isRunningRef.current || runVersion.current !== version) return;

    const receivedAt = Date.now();
    const newEvents = [];
    const newAgentStates = { ...s.agentStates };
    let newMarket = s.marketIndex;
    let newInteractions = s.totalInteractions;

    pendingInjected.forEach(ie => {
      newEvents.push({ tick: currentTick, type: 'injected', message: ie, agentName: '⚡ INJECTED EVENT', color: '#FFB800' });
    });

    s.agents.forEach((agent, i) => {
      const result = results[i];
      if (result.status === 'fulfilled') {
        const data = result.value;
        const prevHistory = newAgentStates[agent.id]?.history || [];

        let message = (data.message && data.message.trim()) ? data.message.trim() : '';
        let targetAgent = (data.targetAgent && data.targetAgent.trim()) ? data.targetAgent.trim() : agentTargets[i];

        if (!message) {
          const action = data.action || 'observing the situation';
          message = `${targetAgent}, I'm ${action.toLowerCase().replace(/^(he |she |they |i )/, '')}. What's your take on this?`;
        }

        newAgentStates[agent.id] = {
          thought: data.thought || '',
          action: data.action || '',
          emotionalState: data.emotionalState || agent.emotionalState,
          message, targetAgent,
          history: [...prevHistory, { tick: currentTick, receivedAt, thought: data.thought, action: data.action, message }],
        };

        const impact = typeof data.marketImpact === 'number' ? data.marketImpact : 0;
        newMarket += impact;

        newEvents.push({ tick: currentTick, agentName: agent.name, message: data.action || '', color: agent.color, type: 'action' });
        newEvents.push({ tick: currentTick, agentName: agent.name, message, targetAgent, color: agent.color, type: 'communication' });
        newInteractions++;
      } else {
        newEvents.push({ tick: currentTick, agentName: agent.name, message: '[Communication lost this tick]', color: '#555', type: 'error' });
      }
    });

    newMarket = Math.max(0, newMarket);

    setTick(currentTick);
    setEvents(prev => [...prev, ...newEvents]);
    setAgentStates(newAgentStates);
    setMarketIndex(newMarket);
    setMarketHistory(prev => [...prev, newMarket]);
    setTotalInteractions(newInteractions);
    setThinkingAgents(new Set());

    setAgents(prev => prev.map(a => {
      const st = newAgentStates[a.id];
      return st ? { ...a, emotionalState: st.emotionalState } : a;
    }));

    if (currentTick > 0 && currentTick % PREDICTION_TICK === 0) {
      const allEvents = [...s.events, ...newEvents];
      const logSummary = allEvents.map(e => `[T${e.tick}] ${e.agentName}: ${e.message}`).join('\n');
      generatePrediction(apiKey, logSummary, currentTick)
        .then(pred => {
          if (runVersion.current === version) {
            setPrediction(current => current?.generatedAtTick > currentTick ? current : { ...pred, generatedAtTick: currentTick });
          }
        })
        .catch(e => console.error('Prediction failed:', e));
    }

    if (currentTick >= MAX_TICKS) {
      isRunningRef.current = false;
      setPhase('completed');
    }
  }, [buildAgentContext, apiKey]);

  // Fallback tick loop effect
  useEffect(() => {
    let disposed = false;
    if (!backendOnline && phase === 'simulation' && isRunningRef.current) {
      const loop = async () => {
        if (!isRunningRef.current) return;
        await runTick();
        if (!disposed && isRunningRef.current) {
          tickRef.current = setTimeout(loop, stateRef.current.tick >= MAX_TICKS ? 0 : Math.max(tickSpeed, 100));
        }
      };
      tickRef.current = setTimeout(loop, 200);
    }
    return () => {
      disposed = true;
      if (tickRef.current) clearTimeout(tickRef.current);
    };
  }, [phase, tickSpeed, runTick, backendOnline]);

  // ══════════════════════════════════════════════════════════════════
  // LAUNCH
  // ══════════════════════════════════════════════════════════════════
  const handleLaunch = useCallback(async () => {
    if (!apiKey || isLoading) return;
    setError('');
    setIsLoading(true);
    try {
      if (backendOnline && simulationId) {
        await startSimulation(simulationId, apiKey, agents);
        try {
          const live = await getSimulation(simulationId);
          ws.setAgents(live.agents.map(mapBackendAgent));
        } catch (err) {
          console.warn('Unable to refresh the agent roster:', err);
        }
      } else {
        isRunningRef.current = true;
      }
      setPhase('simulation');
    } catch (err) {
      setError(`Failed to start simulation: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  }, [backendOnline, simulationId, apiKey, isLoading, agents, ws]);

  // ══════════════════════════════════════════════════════════════════
  // PAUSE / RESUME
  // ══════════════════════════════════════════════════════════════════
  const handlePause = useCallback(async () => {
    if (backendOnline && simulationId) {
      try {
        await apiPause(simulationId);
        ws.pause();
      } catch (err) {
        console.error('Pause failed:', err);
      }
    } else {
      isRunningRef.current = false;
      if (tickRef.current) clearTimeout(tickRef.current);
    }
    setPhase('paused');
  }, [backendOnline, simulationId, ws]);

  const handleResume = useCallback(async () => {
    const currentTick = backendOnline && simulationId ? activeTick : tick;
    if (!backendOnline && currentTick >= MAX_TICKS) return;

    if (backendOnline && simulationId) {
      try {
        await apiResume(simulationId);
        ws.resume();
      } catch (err) {
        console.error('Resume failed:', err);
      }
    } else {
      isRunningRef.current = true;
    }
    setPhase('simulation');
  }, [backendOnline, simulationId, ws, tick, activeTick]);

  // ══════════════════════════════════════════════════════════════════
  // STOP
  // ══════════════════════════════════════════════════════════════════
  const handleStop = useCallback(async () => {
    if (backendOnline && simulationId) {
      try {
        await apiStop(simulationId);
      } catch (err) {
        setError(`Could not stop the simulation: ${err.message}`);
        return;
      }
    }
    isRunningRef.current = false;
    if (tickRef.current) clearTimeout(tickRef.current);
    setThinkingAgents(new Set());
    setPhase('completed');
  }, [backendOnline, simulationId]);

  const handleReset = useCallback(async () => {
    if (isLeaving) return;
    setIsLeaving(true);
    setError('');

    try {
      if (backendOnline && simulationId && phase !== 'completed') {
        await apiStop(simulationId);
      }
      runVersion.current += 1;
      isRunningRef.current = false;
      if (tickRef.current) clearTimeout(tickRef.current);
      injectedEventsRef.current = [];
      ws.reset();

      setPhase('input');
      setSituation('');
      setAgents([]);
      setSimulationId(null);
      setTick(0);
      setEvents([]);
      setAgentStates({});
      setMarketIndex(1000);
      setMarketHistory([1000]);
      setTotalInteractions(0);
      setPrediction(null);
      setThinkingAgents(new Set());
    } catch (err) {
      setError(`Could not close the simulation: ${err.message}`);
    } finally {
      setIsLeaving(false);
    }
  }, [backendOnline, isLeaving, phase, simulationId, ws]);

  // ══════════════════════════════════════════════════════════════════
  // INJECT EVENT
  // ══════════════════════════════════════════════════════════════════
  const handleInject = useCallback((eventText) => {
    if (backendOnline && simulationId) {
      ws.injectEvent(eventText);
    } else {
      injectedEventsRef.current = [...injectedEventsRef.current, eventText];
    }
  }, [backendOnline, simulationId, ws]);

  // ══════════════════════════════════════════════════════════════════
  // SPEED CHANGE
  // ══════════════════════════════════════════════════════════════════
  const handleSpeedChange = useCallback((speed) => {
    setTickSpeed(speed);
    if (backendOnline && simulationId) {
      const speedMap = { 2000: 'slow', 800: 'normal', 200: 'fast', 100: 'fast' };
      ws.changeSpeed(speedMap[speed] || 'normal');
    }
  }, [backendOnline, simulationId, ws]);

  // ══════════════════════════════════════════════════════════════════
  // EXPORT
  // ══════════════════════════════════════════════════════════════════
  const handleExport = useCallback(async () => {
    if (isExporting) return;
    setIsExporting(true);
    setError('');
    try {
      const { exportSimulationPdf } = await import('./exportSimulationPdf.js');
      await exportSimulationPdf({
        situation,
        agents: activeAgents,
        events: activeEvents,
        tick: activeTick,
        prediction,
      });
    } catch (err) {
      setError(`Could not export the conversation: ${err.message}`);
    } finally {
      setIsExporting(false);
    }
  }, [activeAgents, activeEvents, activeTick, isExporting, prediction, situation]);

  // ══════════════════════════════════════════════════════════════════
  // RENDER
  // ══════════════════════════════════════════════════════════════════
  if (!apiKey) {
    return (
      <>
        <WorkspaceHeader phase={showSetup ? 'connect' : 'welcome'} backendOnline={backendOnline} />
        {showSetup ? (
          <KeySetup
            checkingServices={backendOnline === null}
            onBack={() => setShowSetup(false)}
            onVerify={async key => {
              await verifyNvidiaKey(key, backendOnline);
              setApiKey(key);
            }}
          />
        ) : (
          <WelcomeScreen onBegin={() => setShowSetup(true)} />
        )}
      </>
    );
  }

  return (
    <div className="simulation-shell">
      <div className="simulation-atmosphere" aria-hidden="true">
        <GradientASCII colors={['#a855f7', '#d5a5ff', '#f1c8ff']} cellSize={14} speed={0.35} dpr={1} mouseInteraction={false} clickEffect="none" />
      </div>
      <WorkspaceHeader
        phase={phase}
        backendOnline={backendOnline}
        onChangeKey={phase === 'input' && !isLoading ? () => { setError(''); setApiKey(''); } : undefined}
      />
      {error && (
        <div className="app-error" role="alert">
          <span>{error}</span>
          <button type="button" aria-label="Dismiss error" onClick={() => setError('')}><Icon name="close" /></button>
        </div>
      )}

      {phase === 'input' && (
        <InputScreen
          situation={situation}
          setSituation={setSituation}
          onGenerate={handleGenerate}
          isLoading={isLoading}
          loadingMsg={loadingMsg}
        />
      )}

      {phase === 'review' && (
        <ReviewPanel
          agents={agents}
          setAgents={setAgents}
          onLaunch={handleLaunch}
          onBack={() => { setError(''); setSimulationId(null); ws.reset(); setPhase('input'); }}
          isLaunching={isLoading}
        />
      )}

      {(phase === 'simulation' || phase === 'paused' || phase === 'completed') && (
        <Suspense fallback={<p className="dashboard-loading" role="status">Opening simulation…</p>}>
          <SimDashboard
            situation={situation}
            agents={activeAgents}
            events={activeEvents}
            agentStates={activeAgentStates}
            thinkingAgents={activeThinkingAgents}
            tick={activeTick}
            tickLimit={backendOnline ? null : MAX_TICKS}
            marketHistory={activeMarketHistory}
            totalInteractions={activeTotalInteractions}
            prediction={prediction}
            phase={phase}
            tickSpeed={tickSpeed}
            setTickSpeed={handleSpeedChange}
            onPause={handlePause}
            onResume={handleResume}
            onStop={handleStop}
            onReset={handleReset}
            onExport={handleExport}
            isExporting={isExporting}
            isLeaving={isLeaving}
            onInject={handleInject}
            isStockSim={isStockSimulation(situation)}
          />
        </Suspense>
      )}
    </div>
  );
}
